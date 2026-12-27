package com.planner.backend.controller;

import com.planner.backend.model.TrainingSession;
import com.planner.backend.model.WorkoutPlan;
import com.planner.backend.repository.TrainingSessionRepository;
import com.planner.backend.repository.WorkoutPlanRepository;
import java.util.List;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/workout-plans")
public class WorkoutPlanController extends CrudController<WorkoutPlan> {

    private final TrainingSessionRepository sessions;

    public WorkoutPlanController(WorkoutPlanRepository repository, TrainingSessionRepository sessions) {
        super(repository);
        this.sessions = sessions;
    }

    /** The week refers to a plan by its name, so a renamed plan keeps its days. */
    @Override
    protected void beforeSave(WorkoutPlan existing, WorkoutPlan plan) {
        if (existing == null || existing.getName().equals(plan.getName())) {
            return;
        }
        List<TrainingSession> days = sessions.findByTypeAndTitle("STRENGTH", existing.getName());
        days.forEach(s -> s.setTitle(plan.getName()));
        sessions.saveAll(days);
    }
}
