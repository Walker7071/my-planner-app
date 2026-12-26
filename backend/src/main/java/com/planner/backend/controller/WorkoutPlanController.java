package com.planner.backend.controller;

import com.planner.backend.model.WorkoutPlan;
import com.planner.backend.repository.WorkoutPlanRepository;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/workout-plans")
public class WorkoutPlanController extends CrudController<WorkoutPlan> {

    public WorkoutPlanController(WorkoutPlanRepository repository) {
        super(repository);
    }
}
