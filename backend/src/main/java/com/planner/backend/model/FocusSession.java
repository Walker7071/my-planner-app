package com.planner.backend.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "focus_sessions")
@Getter
@Setter
public class FocusSession extends BaseEntity {

    @NotNull
    private LocalDateTime finishedAt;

    @Positive
    private int minutes;

    private String taskTitle;
}
