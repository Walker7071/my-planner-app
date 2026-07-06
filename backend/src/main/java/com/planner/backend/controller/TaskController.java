package com.planner.backend.controller;

import com.planner.backend.model.Task;
import com.planner.backend.model.User;
import com.planner.backend.repository.TaskRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tasks")
@CrossOrigin(origins = "http://localhost:5173")
public class TaskController {

    private final TaskRepository taskRepository;

    public TaskController(TaskRepository taskRepository) {
        this.taskRepository = taskRepository;
    }

    // --- FUNKCJA POMOCNICZA: Pobiera aktualnie zalogowanego użytkownika ---
    private User getCurrentUser() {
        return (User) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
    }

    @GetMapping
    public List<Task> getAllTasks() {
        // Pobieramy tylko zadania aktualnie zalogowanego użytkownika!
        // Uwaga: W TaskRepository musimy dodać odpowiednią metodę (krok 3 poniżej)
        return taskRepository.findByUser(getCurrentUser());
    }

    @PostMapping
    public Task createTask(@RequestBody Task task) {
        // Przed zapisaniem zadania, przypisujemy je do twórcy
        task.setUser(getCurrentUser());
        return taskRepository.save(task);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Task> updateTask(@PathVariable Long id, @RequestBody Task updatedTask) {
        return taskRepository.findById(id).map(task -> {
            // Upewniamy się, że użytkownik edytuje SWOJE zadanie
            if (!task.getUser().getId().equals(getCurrentUser().getId())) {
                throw new RuntimeException("Brak dostępu do tego zadania!");
            }
            task.setTitle(updatedTask.getTitle());
            task.setDescription(updatedTask.getDescription());
            task.setStatus(updatedTask.getStatus());
            task.setDueDate(updatedTask.getDueDate());
            task.setCategory(updatedTask.getCategory());
            task.setPriority(updatedTask.getPriority());
            return ResponseEntity.ok(taskRepository.save(task));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Object> deleteTask(@PathVariable Long id) {
        return taskRepository.findById(id).map(task -> {
            // Upewniamy się, że użytkownik usuwa SWOJE zadanie
            if (!task.getUser().getId().equals(getCurrentUser().getId())) {
                throw new RuntimeException("Brak dostępu do tego zadania!");
            }
            taskRepository.delete(task);
            return ResponseEntity.noContent().build();
        }).orElse(ResponseEntity.notFound().build());
    }
}