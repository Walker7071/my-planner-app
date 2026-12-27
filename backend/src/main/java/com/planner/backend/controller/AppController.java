package com.planner.backend.controller;

import com.planner.backend.config.Quit;
import com.planner.backend.config.RunningPlanner;
import com.planner.backend.model.Setting;
import com.planner.backend.phone.Changes;
import com.planner.backend.repository.SettingRepository;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Goals and the lifecycle of the program itself. */
@RestController
public class AppController {

    private final SettingRepository settings;
    private final Changes changes;
    private final Quit quit;

    public AppController(SettingRepository settings, Changes changes, Quit quit) {
        this.settings = settings;
        this.changes = changes;
        this.quit = quit;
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
    public Map<String, String> saveSettings(@RequestBody Map<String, String> sent) {
        List<String> taken = sent.keySet().stream().filter(k -> changes.takes("settings/" + k)).toList();
        settings.deleteAllById(taken.stream().filter(k -> isBlank(sent.get(k)) && settings.existsById(k)).toList());
        settings.saveAll(taken.stream().filter(k -> !isBlank(sent.get(k))).map(k -> new Setting(k, sent.get(k))).toList());
        taken.forEach(k -> changes.note("settings/" + k));
        return settings();
    }

    @PostMapping("/api/shutdown")
    public void shutdown() {
        quit.soon();
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
