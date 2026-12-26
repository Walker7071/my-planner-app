package com.planner.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

/** Body weight in kilograms, one measurement a day. */
@Entity
@Table(name = "body_metrics")
@Getter
@Setter
public class BodyMetric extends BaseEntity {

    @NotNull
    @Column(unique = true)
    private LocalDate date;

    @NotNull
    @Positive
    @DecimalMax("500")
    private Double weight;
}
