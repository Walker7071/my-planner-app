package com.planner.backend.controller;

import com.planner.backend.model.TimeOff;
import com.planner.backend.repository.TimeOffRepository;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/time-off")
public class TimeOffController extends CrudController<TimeOff> {

    public TimeOffController(TimeOffRepository repository) {
        super(repository);
    }
}
