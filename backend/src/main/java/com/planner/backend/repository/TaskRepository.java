package com.planner.backend.repository;

import com.planner.backend.model.Task;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface TaskRepository extends JpaRepository<Task, Long> {
    // Spring sam generuje tu metody takie jak save(), findAll(), deleteById()
}