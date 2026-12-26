package com.planner.backend.repository;

import com.planner.backend.model.DayLog;
import java.time.LocalDate;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DayLogRepository extends JpaRepository<DayLog, LocalDate> {
}
