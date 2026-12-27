package com.planner.backend.repository;

import com.planner.backend.model.TimeOff;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TimeOffRepository extends JpaRepository<TimeOff, Long> {
}
