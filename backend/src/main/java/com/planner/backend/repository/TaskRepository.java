package com.planner.backend.repository;

import com.planner.backend.model.Task;
import com.planner.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TaskRepository extends JpaRepository<Task, Long> {
    // Spring Boot sam wygeneruje kod SQL pobierający zadania dla danego usera!
    List<Task> findByUser(User user);
}