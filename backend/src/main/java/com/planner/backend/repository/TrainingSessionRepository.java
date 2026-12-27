package com.planner.backend.repository;

import com.planner.backend.model.TrainingSession;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TrainingSessionRepository extends JpaRepository<TrainingSession, Long> {

    List<TrainingSession> findByTypeAndTitle(String type, String title);
}
