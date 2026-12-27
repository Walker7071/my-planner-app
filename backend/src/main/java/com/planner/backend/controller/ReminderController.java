package com.planner.backend.controller;

import com.planner.backend.model.Reminder;
import com.planner.backend.reminder.Notifier;
import com.planner.backend.reminder.Reminders;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reminders")
public class ReminderController {

    private final Reminders reminders;
    private final ObjectProvider<Notifier> notifier;

    public ReminderController(Reminders reminders, ObjectProvider<Notifier> notifier) {
        this.reminders = reminders;
        this.notifier = notifier;
    }

    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void replace(@RequestBody List<@Valid Reminder> ahead) {
        reminders.replace(ahead);
    }

    /** Shows one now, to see whether Windows lets them through. */
    @PostMapping("/test")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void test() {
        notifier.ifAvailable(n -> n.tell("My Planner", "This is what a reminder looks like.", "/settings"));
    }
}
