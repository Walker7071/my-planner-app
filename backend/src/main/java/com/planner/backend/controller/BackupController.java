package com.planner.backend.controller;

import com.planner.backend.backup.Backups;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.Map;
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

    private final Backups backups;

    public BackupController(Backups backups) {
        this.backups = backups;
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

    @ExceptionHandler
    ResponseEntity<Map<String, String>> unusable(Backups.UnusableFolderException e) {
        return ResponseEntity.badRequest().body(Map.of("code", "folder"));
    }
}
