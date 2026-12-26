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

@Entity
@Table(name = "tasks")
@Getter
@Setter
public class Task extends BaseEntity {

    @NotBlank
    private String title;

    @Column(length = 4000)
    private String description;

    @NotNull
    @Pattern(regexp = "TODO|IN_PROGRESS|DONE")
    private String status = "TODO";

    private LocalDateTime dueDate;

    private String category;

    @Pattern(regexp = "HIGH|MEDIUM|LOW")
    private String priority = "MEDIUM";

    /** Recurrence: completing the task creates its next occurrence. */
    @Pattern(regexp = "NONE|DAILY|WEEKLY|MONTHLY")
    private String repeat = "NONE";

    /** Set by the server when the task becomes DONE. */
    private LocalDateTime completedAt;
}
