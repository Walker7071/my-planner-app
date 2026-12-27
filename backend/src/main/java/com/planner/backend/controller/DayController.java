package com.planner.backend.controller;

import com.planner.backend.model.DayLog;
import com.planner.backend.phone.Changes;
import com.planner.backend.repository.DayLogRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/days")
public class DayController {

    /** Only the fields that are sent change. Mood 0 and an empty note clear the value. */
    public record DayChanges(@Min(0) @Max(5) Integer mood, @Size(max = 4000) String note) {
    }

    private final DayLogRepository logs;
    private final Changes changes;

    public DayController(DayLogRepository logs, Changes changes) {
        this.logs = logs;
        this.changes = changes;
    }

    @GetMapping
    public List<DayLog> days() {
        return logs.findAll();
    }

    @PutMapping("/{date}")
    public synchronized DayLog saveDay(@PathVariable LocalDate date, @Valid @RequestBody DayChanges sent) {
        DayLog log = logs.findById(date).orElseGet(DayLog::new);
        log.setDate(date);
        // The mood and the note are two things: one may have been written on the phone and the other on the computer.
        String mood = "days/" + date + "/mood";
        String note = "days/" + date + "/note";
        boolean newMood = sent.mood() != null && changes.takes(mood);
        boolean newNote = sent.note() != null && changes.takes(note);
        if (newMood) {
            log.setMood(sent.mood() == 0 ? null : sent.mood());
        }
        if (newNote) {
            log.setNote(sent.note().isBlank() ? null : sent.note());
        }
        DayLog saved = logs.save(log);
        if (newMood) {
            changes.note(mood);
        }
        if (newNote) {
            changes.note(note);
        }
        return saved;
    }
}
