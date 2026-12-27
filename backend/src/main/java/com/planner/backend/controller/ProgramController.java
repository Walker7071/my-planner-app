package com.planner.backend.controller;

import com.planner.backend.config.Autostart;
import com.planner.backend.reminder.Tray;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** How the program lives in Windows. */
@RestController
@RequestMapping("/api/program")
public class ProgramController {

    /** {@code autostart} is null where it cannot be offered; {@code notifications} tells whether reminders can be shown. */
    public record Program(Boolean autostart, boolean notifications) {
    }

    public record Change(boolean autostart) {
    }

    private final Autostart autostart;
    private final ObjectProvider<Tray> tray;

    public ProgramController(Autostart autostart, ObjectProvider<Tray> tray) {
        this.autostart = autostart;
        this.tray = tray;
    }

    @GetMapping
    public Program program() {
        return new Program(autostart.isOn(), canNotify());
    }

    @PutMapping
    public Program change(@RequestBody Change change) {
        return new Program(autostart.turn(change.autostart()), canNotify());
    }

    private boolean canNotify() {
        Tray icon = tray.getIfAvailable();
        return icon != null && icon.isShown();
    }
}
