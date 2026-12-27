package com.planner.backend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;

/** A university subject with its classes, weekly or on single dates, and partial grades (Polish scale, 2.0 to 5.0). */
@Entity
@Table(name = "courses")
@Getter
@Setter
public class Course extends BaseEntity {

    @NotBlank
    private String name;

    private String lecturer;

    @PositiveOrZero
    private Integer ects;

    @DecimalMin("2.0")
    @DecimalMax("5.5")
    private Double finalGrade;

    @PositiveOrZero
    private int absences;
    @PositiveOrZero
    private Integer absenceLimit;

    /** Subjects from past semesters keep their grades but leave the timetable. */
    private boolean archived;

    @NotNull
    @ElementCollection(fetch = FetchType.EAGER)
    @Fetch(FetchMode.SUBSELECT)
    @CollectionTable(name = "course_classes")
    @OrderColumn(name = "position")
    private List<@Valid ClassSlot> classes = new ArrayList<>();

    /** Single classes that do not take place; the other weeks stay as they are. */
    @NotNull
    @ElementCollection(fetch = FetchType.EAGER)
    @Fetch(FetchMode.SUBSELECT)
    @CollectionTable(name = "course_cancellations")
    @OrderColumn(name = "position")
    private List<@Valid Cancellation> cancelled = new ArrayList<>();

    @NotNull
    @ElementCollection(fetch = FetchType.EAGER)
    @Fetch(FetchMode.SUBSELECT)
    @CollectionTable(name = "course_grades")
    @OrderColumn(name = "position")
    private List<@Valid Grade> grades = new ArrayList<>();

    @Embeddable
    @Getter
    @Setter
    public static class ClassSlot {
        /** 1 = Monday. */
        @Min(1)
        @Max(7)
        private int weekday;
        @NotNull
        private LocalTime startsAt;
        @NotNull
        private LocalTime endsAt;
        @NotNull
        @Pattern(regexp = "LECTURE|EXERCISE|LAB|PROJECT|LANGUAGE|SEMINAR|OTHER")
        private String kind;
        private String room;
        @NotNull
        /** ONCE = only on {@code date}, as in timetables imported from a file. */
        @Pattern(regexp = "ALL|ODD|EVEN|ONCE")
        private String weeks = "ALL";
        private LocalDate date;

        @JsonIgnore
        @AssertTrue
        public boolean isDateGiven() {
            return !"ONCE".equals(weeks) || date != null;
        }
    }

    @Embeddable
    @Getter
    @Setter
    public static class Cancellation {
        @NotNull
        private LocalDate date;
        @NotNull
        private LocalTime startsAt;
    }

    @Embeddable
    @Getter
    @Setter
    public static class Grade {
        @NotBlank
        private String title;
        @DecimalMin("2.0")
        @DecimalMax("5.5")
        private double grade;
        @Positive
        private double weight = 1;
    }
}
