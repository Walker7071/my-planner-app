package com.planner.backend.repository;

import com.planner.backend.model.Activity;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ActivityRepository extends JpaRepository<Activity, Long> {
    List<Activity> findByHiddenFalse();

    Optional<Activity> findByStravaId(String stravaId);

    List<Activity> findByStartTimeBetween(LocalDateTime from, LocalDateTime to);
}
