package com.planner.backend.controller;

import com.planner.backend.model.Habit;
import com.planner.backend.repository.HabitRepository;
import java.time.LocalDate;
import java.util.TreeSet;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/habits")
public class HabitController extends CrudController<Habit> {

    public HabitController(HabitRepository repository) {
        super(repository);
    }

    /** Editing a habit never touches its history; days change only through {@link #toggle}. */
    @Override
    protected void beforeSave(Habit existing, Habit habit) {
        habit.setDays(existing == null ? new TreeSet<>() : new TreeSet<>(existing.getDays()));
    }

    @PostMapping("/{id}/days/{date}")
    public Habit toggle(@PathVariable Long id, @PathVariable LocalDate date) {
        Habit habit = find(id);
        if (!habit.getDays().remove(date)) {
            habit.getDays().add(date);
        }
        return repository.save(habit);
    }
}
