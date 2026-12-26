package com.planner.backend.controller;

import com.planner.backend.model.Activity;
import com.planner.backend.repository.ActivityRepository;
import java.util.List;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/activities")
public class ActivityController extends CrudController<Activity> {

    private final ActivityRepository activities;

    public ActivityController(ActivityRepository repository) {
        super(repository);
        this.activities = repository;
    }

    @Override
    public List<Activity> list() {
        return activities.findByHiddenFalse();
    }

    /** The Strava id is owned by the sync, not by the edit form. */
    @Override
    protected void beforeSave(Activity existing, Activity activity) {
        activity.setStravaId(existing == null ? null : existing.getStravaId());
    }

    @Override
    public void delete(Long id) {
        Activity activity = find(id);
        if (activity.getStravaId() == null) {
            repository.delete(activity);
        } else {
            activity.setHidden(true);
            repository.save(activity);
        }
    }
}
