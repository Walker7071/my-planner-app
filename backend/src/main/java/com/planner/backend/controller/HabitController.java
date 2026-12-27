package com.planner.backend.controller;

import com.planner.backend.model.Habit;
import com.planner.backend.repository.HabitRepository;
import java.time.LocalDate;
import java.util.TreeSet;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/habits")
public class HabitController extends CrudController<Habit> {

    public HabitController(HabitRepository repository) {
        super(repository);
    }

    /** Editing a habit never touches its history; days change only through {@link #tick} and {@link #untick}. */
    @Override
    protected void beforeSave(Habit existing, Habit habit) {
        habit.setDays(existing == null ? new TreeSet<>() : new TreeSet<>(existing.getDays()));
    }

    @PutMapping("/{id}/days/{date}")
    public Habit tick(@PathVariable Long id, @PathVariable LocalDate date) {
        return change(id, date, true);
    }

    @DeleteMapping("/{id}/days/{date}")
    public Habit untick(@PathVariable Long id, @PathVariable LocalDate date) {
        return change(id, date, false);
    }

    private Habit change(Long id, LocalDate date, boolean done) {
        Habit habit = find(id);
        String thing = thing(habit) + "/" + date;
        if (!changes.takes(thing)) {
            return habit;
        }
        if (done) {
            habit.getDays().add(date);
        } else {
            habit.getDays().remove(date);
        }
        Habit saved = repository.save(habit);
        changes.note(thing);
        return saved;
    }
}
