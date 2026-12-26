package com.planner.backend.model;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;
import java.util.Set;
import java.util.TreeSet;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.SortNatural;

@Entity
@Table(name = "habits")
@Getter
@Setter
public class Habit extends BaseEntity {

    @NotBlank
    private String name;

    /** How many days a week the habit should be done. */
    @Min(1)
    @Max(7)
    private int weeklyTarget = 7;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "habit_days")
    @Column(name = "done_on")
    @SortNatural
    private Set<LocalDate> days = new TreeSet<>();
}
