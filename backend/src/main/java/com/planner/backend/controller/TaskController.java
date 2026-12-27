package com.planner.backend.controller;

import com.planner.backend.model.Task;
import com.planner.backend.repository.TaskRepository;
import java.time.LocalDateTime;
import java.util.Objects;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/tasks")
public class TaskController extends CrudController<Task> {

    public TaskController(TaskRepository repository) {
        super(repository);
    }

    @Override
    protected void beforeSave(Task existing, Task task) {
        boolean wasDone = existing != null && "DONE".equals(existing.getStatus());
        if (!"DONE".equals(task.getStatus())) {
            task.setCompletedAt(null);
            return;
        }
        task.setCompletedAt(wasDone ? existing.getCompletedAt() : changes.time());
        if (!wasDone && repeats(task)) {
            repository.save(nextOccurrence(task));
            // The finished copy stops repeating, so reopening and closing it does not create duplicates.
            task.setRepeat("NONE");
        }
    }

    /** Leaves out one occurrence of a repeating task: it moves on to the next date. */
    @PostMapping("/{id}/skip")
    public Task skip(@PathVariable Long id) {
        Task task = find(id);
        if (!changes.takes(thing(task))) {
            return task;
        }
        if (!repeats(task)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        task.setDueDate(nextDate(task));
        task.setRepeatFrom(null);
        Task saved = repository.save(task);
        changes.note(thing(saved));
        return saved;
    }

    private static boolean repeats(Task task) {
        return task.getRepeat() != null && !"NONE".equals(task.getRepeat());
    }

    private static Task nextOccurrence(Task task) {
        Task next = new Task();
        next.setTitle(task.getTitle());
        next.setDescription(task.getDescription());
        next.setCategory(task.getCategory());
        next.setPriority(task.getPriority());
        next.setRepeat(task.getRepeat());
        next.setDurationMin(task.getDurationMin());
        next.setDueDate(nextDate(task));
        return next;
    }

    private static LocalDateTime nextDate(Task task) {
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime due = Stream.of(task.getRepeatFrom(), task.getDueDate(), now).filter(Objects::nonNull).findFirst().get();
        do {
            due = switch (task.getRepeat()) {
                case "DAILY" -> due.plusDays(1);
                case "WEEKLY" -> due.plusWeeks(1);
                default -> due.plusMonths(1);
            };
        } while (due.toLocalDate().isBefore(now.toLocalDate()));
        return due;
    }
}
