package com.planner.backend.controller;

import com.planner.backend.model.Workout;
import com.planner.backend.repository.WorkoutRepository;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/workouts")
public class WorkoutController extends CrudController<Workout> {

    public WorkoutController(WorkoutRepository repository) {
        super(repository);
    }
}
