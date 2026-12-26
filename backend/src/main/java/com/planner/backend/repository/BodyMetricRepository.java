package com.planner.backend.repository;

import com.planner.backend.model.BodyMetric;
import java.time.LocalDate;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BodyMetricRepository extends JpaRepository<BodyMetric, Long> {
    Optional<BodyMetric> findByDate(LocalDate date);
}
