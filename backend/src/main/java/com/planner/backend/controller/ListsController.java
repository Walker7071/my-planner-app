package com.planner.backend.controller;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Everything at once, for the phone, which keeps a copy. */
@RestController
public class ListsController {

    private final List<CrudController<?>> controllers;
    private final DayController days;
    private final AppController app;

    public ListsController(List<CrudController<?>> controllers, DayController days, AppController app) {
        this.controllers = controllers;
        this.days = days;
        this.app = app;
    }

    @GetMapping("/api/lists")
    public Map<String, Object> lists() {
        Map<String, Object> all = new LinkedHashMap<>();
        controllers.forEach(c -> all.put(c.name(), c.list()));
        all.put("days", days.days());
        all.put("settings", app.settings());
        return all;
    }
}
