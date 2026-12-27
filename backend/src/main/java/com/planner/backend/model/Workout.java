package com.planner.backend.model;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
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
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;

/** A gym session: an ordered list of sets. */
@Entity
@Table(name = "workouts")
@Getter
@Setter
public class Workout extends BaseEntity {

    @NotNull
    private LocalDate date;

    @NotBlank
    private String name;

    @PositiveOrZero
    private Integer durationMin;

    @Column(length = 4000)
    private String notes;

    @NotNull
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "workout_sets")
    @OrderColumn(name = "position")
    private List<@Valid ExerciseSet> sets = new ArrayList<>();

    @Embeddable
    @Getter
    @Setter
    public static class ExerciseSet {
        @NotBlank
        private String exercise;
        /** Kilograms; 0 for bodyweight. */
        @PositiveOrZero
        private double weight;
        @PositiveOrZero
        private int reps;
        /** For what is held and not counted, such as a plank; the reps are 0 then. */
        @Positive
        private Integer seconds;
    }
}
