package com.planner.backend.controller;

import com.planner.backend.model.TrainingSession;
import com.planner.backend.repository.TrainingSessionRepository;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/training-sessions")
public class TrainingSessionController extends CrudController<TrainingSession> {

    public TrainingSessionController(TrainingSessionRepository repository) {
        super(repository);
    }
}
