package com.planner.backend.controller;

import com.planner.backend.model.FocusSession;
import com.planner.backend.repository.FocusSessionRepository;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/focus")
public class FocusSessionController extends CrudController<FocusSession> {

    public FocusSessionController(FocusSessionRepository repository) {
        super(repository);
    }
}
