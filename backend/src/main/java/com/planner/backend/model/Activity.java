package com.planner.backend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.Setter;

/** A run, ride, walk etc. - typed in by hand or imported from Strava. */
@Entity
@Table(name = "activities")
@Getter
@Setter
public class Activity extends BaseEntity {

    @NotNull
    private LocalDateTime startTime;

    @NotNull
    @Pattern(regexp = "RUN|BIKE|WALK|SWIM|STRENGTH|OTHER")
    private String type = "RUN";

    private String name;

    @PositiveOrZero
    private Double distanceM;

    @NotNull
    @PositiveOrZero
    private Integer durationS;

    @PositiveOrZero
    private Integer avgHr;
    @PositiveOrZero
    private Integer maxHr;
    @PositiveOrZero
    private Integer calories;
    @PositiveOrZero
    private Integer elevationM;
    /** Steps per minute. */
    @PositiveOrZero
    private Integer cadence;

    @Column(length = 4000)
    private String notes;

    @Column(unique = true)
    private String stravaId;

    /** Imported activities deleted by the user stay hidden, so the next sync does not bring them back. */
    @JsonIgnore
    private boolean hidden;
}
