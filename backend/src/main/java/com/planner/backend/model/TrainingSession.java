package com.planner.backend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;

/** Training planned for the same day of every week. A gym session named like a {@link WorkoutPlan} follows that plan. */
@Entity
@Table(name = "training_sessions")
@Getter
@Setter
public class TrainingSession extends BaseEntity {

    /** 1 = Monday. */
    @Min(1)
    @Max(7)
    private int weekday;

    /** The types of {@link Activity}; STRENGTH is the gym. */
    @NotNull
    @Pattern(regexp = "RUN|BIKE|WALK|SWIM|STRENGTH|OTHER")
    private String type;

    @NotBlank
    private String title;

    /** Roughly when; {@code startsAt} is the exact hour. Both may be empty. */
    @Pattern(regexp = "MORNING|AFTERNOON|EVENING")
    private String part;
    private LocalTime startsAt;
    @Positive
    private Integer durationMin;

    @Positive
    private Double distanceKm;

    @Column(length = 4000)
    private String note;

    /** The weeks before the first day are left alone, so a new plan does not look like missed training. */
    @NotNull
    private LocalDate startsOn;
    private LocalDate endsOn;

    /** Single weeks in which the session is on another day, at another hour, or left out. */
    @NotNull
    @ElementCollection(fetch = FetchType.EAGER)
    @Fetch(FetchMode.SUBSELECT)
    @CollectionTable(name = "training_session_moves")
    @OrderColumn(name = "position")
    private List<@Valid Move> moves = new ArrayList<>();

    @JsonIgnore
    @AssertTrue
    public boolean isEndAfterStart() {
        return startsOn == null || endsOn == null || !endsOn.isBefore(startsOn);
    }

    @Embeddable
    @Getter
    @Setter
    public static class Move {
        /** The day it was planned for. */
        @NotNull
        private LocalDate date;
        @NotNull
        private LocalDate toDate;
        private LocalTime startsAt;
        @Positive
        private Integer durationMin;
        /** Left out in this week. Empty in moves saved by version 2.5. */
        private Boolean skipped;
    }
}
