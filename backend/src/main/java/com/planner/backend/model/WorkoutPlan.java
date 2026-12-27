package com.planner.backend.model;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;

/** A reusable gym template, e.g. "Push" with five exercises. */
@Entity
@Table(name = "workout_plans")
@Getter
@Setter
public class WorkoutPlan extends BaseEntity {

    @NotBlank
    private String name;

    @NotNull
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "workout_plan_items")
    @OrderColumn(name = "position")
    private List<@Valid PlanItem> items = new ArrayList<>();

    @Embeddable
    @Getter
    @Setter
    public static class PlanItem {
        @NotBlank
        private String exercise;
        @Positive
        private int sets;
        /** As written in a training plan: "8", "6-8", "max" or "20-30 s per side". */
        @NotBlank
        private String reps;
        /** Seconds down, at the bottom, up and at the top: "2010". */
        private String tempo;
        /** Repetitions left in reserve at the end of a set. */
        private String rir;
        /** Minutes between sets. */
        @PositiveOrZero
        private Double restMin;
    }
}
