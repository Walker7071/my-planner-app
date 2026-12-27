package com.planner.backend.phone;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The switch in the settings on the computer. The phone itself cannot reach it. */
@RestController
@RequestMapping("/api/phone")
public class PhoneController {

    public record Change(boolean on) {
    }

    private final PhoneAccess access;

    public PhoneController(PhoneAccess access) {
        this.access = access;
    }

    @GetMapping
    public PhoneAccess.Status status() {
        return access.status();
    }

    @PutMapping
    public PhoneAccess.Status change(@RequestBody Change change) {
        return change.on() ? access.turnOn() : access.turnOff();
    }
}
