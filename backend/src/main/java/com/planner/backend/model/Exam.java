package com.planner.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.Setter;

/** An exam, a test or a project deadline. */
@Entity
@Table(name = "exams")
@Getter
@Setter
public class Exam extends BaseEntity {

    @NotBlank
    private String title;

    @NotNull
    @Pattern(regexp = "EXAM|TEST|PROJECT")
    private String kind;

    @NotNull
    private LocalDateTime startsAt;

    private Long courseId;

    private String room;

    @Column(length = 4000)
    private String notes;
}
