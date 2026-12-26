package com.planner.backend.controller;

import com.planner.backend.model.DayLog;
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

    public DayController(DayLogRepository logs) {
        this.logs = logs;
    }

    @GetMapping
    public List<DayLog> days() {
        return logs.findAll();
    }

    @PutMapping("/{date}")
    public synchronized DayLog saveDay(@PathVariable LocalDate date, @Valid @RequestBody DayChanges changes) {
        DayLog log = logs.findById(date).orElseGet(DayLog::new);
        log.setDate(date);
        if (changes.mood() != null) {
            log.setMood(changes.mood() == 0 ? null : changes.mood());
        }
        if (changes.note() != null) {
            log.setNote(changes.note().isBlank() ? null : changes.note());
        }
        return logs.save(log);
    }
}
