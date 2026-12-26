package com.planner.backend.controller;

import com.planner.backend.config.RunningPlanner;
import com.planner.backend.model.Setting;
import com.planner.backend.repository.SettingRepository;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Goals, backup and the lifecycle of the program itself. */
@RestController
public class AppController {

    private final SettingRepository settings;
    private final JdbcTemplate jdbc;

    public AppController(SettingRepository settings, JdbcTemplate jdbc) {
        this.settings = settings;
        this.jdbc = jdbc;
    }

    @GetMapping("/api/ping")
    public String ping() {
        return "my-planner";
    }

    /** Lets a newly started program see whether the one already running is the same version. */
    @GetMapping("/api/version")
    public String version() {
        return RunningPlanner.ownVersion();
    }

    @GetMapping("/api/settings")
    public Map<String, String> settings() {
        return settings.findAll().stream().collect(Collectors.toMap(Setting::getName, Setting::getValue));
    }

    /** Stores the given settings; an empty value removes one, others stay as they are. */
    @PutMapping("/api/settings")
    public Map<String, String> saveSettings(@RequestBody Map<String, String> changes) {
        List<String> removed = changes.keySet().stream().filter(k -> isBlank(changes.get(k))).toList();
        settings.deleteAllById(removed.stream().filter(settings::existsById).toList());
        settings.saveAll(changes.entrySet().stream()
                .filter(e -> !isBlank(e.getValue()))
                .map(e -> new Setting(e.getKey(), e.getValue()))
                .toList());
        return settings();
    }

    /** A zip with the database file. The Strava keys live in another file and are not part of it. */
    @GetMapping("/api/backup")
    public ResponseEntity<byte[]> backup() throws IOException {
        Path dir = Files.createTempDirectory("my-planner-backup");
        Path zip = dir.resolve("planner.zip");
        try {
            jdbc.update("BACKUP TO ?", zip.toString());
            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType("application/zip"))
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"my-planner-" + LocalDate.now() + ".zip\"")
                    .body(Files.readAllBytes(zip));
        } finally {
            Files.deleteIfExists(zip);
            Files.delete(dir);
        }
    }

    @PostMapping("/api/shutdown")
    public void shutdown() {
        // Exit from another thread after a moment, so this response still reaches the browser.
        new Thread(() -> {
            try {
                Thread.sleep(500);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            System.exit(0);
        }).start();
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
