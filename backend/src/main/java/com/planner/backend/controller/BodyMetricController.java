package com.planner.backend.controller;

import com.planner.backend.model.BodyMetric;
import com.planner.backend.repository.BodyMetricRepository;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/body")
public class BodyMetricController extends CrudController<BodyMetric> {

    private final BodyMetricRepository metrics;

    public BodyMetricController(BodyMetricRepository repository) {
        super(repository);
        this.metrics = repository;
    }

    /** One row per day: saving a second measurement for the same date replaces the first. */
    @Override
    protected void beforeSave(BodyMetric existing, BodyMetric metric) {
        metrics.findByDate(metric.getDate())
                .filter(other -> !other.getId().equals(metric.getId()))
                .ifPresent(other -> {
                    metrics.delete(other);
                    metrics.flush();
                });
    }
}
