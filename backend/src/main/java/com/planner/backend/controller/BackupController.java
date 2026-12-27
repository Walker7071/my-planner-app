package com.planner.backend.controller;

import com.planner.backend.backup.Backups;
import com.planner.backend.backup.Restore;
import com.planner.backend.config.Restart;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class BackupController {

    public record SecondFolder(String folder) {
    }

    public record Chosen(String file) {
    }

    /** {@code wentBack}: the last copy to restore could not be opened, and the data is as it was. */
    public record Run(String run, boolean wentBack) {
    }

    /** {@code restarting}: the server is about to start again with the restored data. */
    public record Restored(boolean restarting) {
    }

    private final Backups backups;
    private final Restore restore;
    private final Restart restart;
    /** Changes with every start, so that the page can tell when the server is back with other data. */
    private final String run = UUID.randomUUID().toString();

    public BackupController(Backups backups, Restore restore, Restart restart) {
        this.backups = backups;
        this.restore = restore;
        this.restart = restart;
    }

    /** A copy to download. */
    @GetMapping("/api/backup")
    public ResponseEntity<byte[]> download() throws IOException {
        Path dir = Files.createTempDirectory("my-planner-backup");
        Path zip = dir.resolve("planner.zip");
        try {
            backups.write(zip);
            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType("application/zip"))
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"my-planner-" + LocalDate.now() + ".zip\"")
                    .body(Files.readAllBytes(zip));
        } finally {
            Files.deleteIfExists(zip);
            Files.delete(dir);
        }
    }

    @GetMapping("/api/backups")
    public Backups.Status status() {
        return backups.status();
    }

    @PostMapping("/api/backups")
    public Backups.Status makeNow() {
        return backups.makeNow();
    }

    /** Chooses where a second copy goes; an empty folder turns it off. */
    @PutMapping("/api/backups")
    public Backups.Status useSecondFolder(@RequestBody SecondFolder second) throws Backups.UnusableFolderException {
        return backups.useSecondFolder(second.folder());
    }

    @GetMapping("/api/backups/copies")
    public List<Backups.Copy> copies() throws IOException {
        return backups.copies();
    }

    @GetMapping("/api/run")
    public Run run() {
        return new Run(run, restart.wentBack());
    }

    @PostMapping(path = "/api/backups/restore", consumes = MediaType.APPLICATION_JSON_VALUE)
    public Restored restoreCopy(@RequestBody Chosen chosen) throws IOException, Restore.NotABackupException {
        Path copy = backups.find(chosen.file());
        if (copy == null) {
            throw new Restore.NotABackupException();
        }
        try (InputStream zip = Files.newInputStream(copy)) {
            return restore(zip);
        }
    }

    /** The same from a file that the user chose, for example one from another disk. */
    @PostMapping(path = "/api/backups/restore", consumes = "application/zip")
    public Restored restoreFile(InputStream zip) throws IOException, Restore.NotABackupException {
        return restore(zip);
    }

    private Restored restore(InputStream zip) throws IOException, Restore.NotABackupException {
        restore.prepare(zip);
        backups.beforeRestore();
        return new Restored(restart.soon());
    }

    @ExceptionHandler
    ResponseEntity<Map<String, String>> notABackup(Restore.NotABackupException e) {
        return ResponseEntity.badRequest().body(Map.of("code", "backupFile"));
    }

    @ExceptionHandler
    ResponseEntity<Map<String, String>> unusable(Backups.UnusableFolderException e) {
        return ResponseEntity.badRequest().body(Map.of("code", "folder"));
    }
}
