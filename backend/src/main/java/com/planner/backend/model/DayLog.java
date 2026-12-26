package com.planner.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

/** Small things written down once a day: mood and a short journal note. */
@Entity
@Table(name = "day_logs")
@Getter
@Setter
public class DayLog {

    @Id
    private LocalDate date;

    private Integer mood;

    @Column(length = 4000)
    private String note;
}
