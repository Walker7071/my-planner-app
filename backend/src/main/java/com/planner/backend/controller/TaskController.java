package com.planner.backend.controller;

import com.planner.backend.model.Task;
import com.planner.backend.repository.TaskRepository;
import java.time.LocalDateTime;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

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
        task.setCompletedAt(wasDone ? existing.getCompletedAt() : LocalDateTime.now());
        if (!wasDone && task.getRepeat() != null && !"NONE".equals(task.getRepeat())) {
            repository.save(nextOccurrence(task));
            // The finished copy stops repeating, so reopening and closing it does not create duplicates.
            task.setRepeat("NONE");
        }
    }

    private static Task nextOccurrence(Task task) {
        Task next = new Task();
        next.setTitle(task.getTitle());
        next.setDescription(task.getDescription());
        next.setCategory(task.getCategory());
        next.setPriority(task.getPriority());
        next.setRepeat(task.getRepeat());

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime due = task.getDueDate() != null ? task.getDueDate() : now;
        do {
            due = switch (task.getRepeat()) {
                case "DAILY" -> due.plusDays(1);
                case "WEEKLY" -> due.plusWeeks(1);
                default -> due.plusMonths(1);
            };
        } while (due.toLocalDate().isBefore(now.toLocalDate()));
        next.setDueDate(due);
        return next;
    }
}
