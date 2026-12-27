package com.planner.backend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.Setter;

/** A notification to show at a set moment. The pages work out the whole list, because they know the timetable and the plan. */
@Entity
@Table(name = "reminders")
@Getter
@Setter
public class Reminder extends BaseEntity {

    @NotNull
    private LocalDateTime at;

    /** Usually the start of the thing itself: from then on the reminder is of no use, for example after the computer slept. */
    @NotNull
    private LocalDateTime until;

    @NotBlank
    @Size(max = 255)
    private String title;

    @NotNull
    @Size(max = 255)
    private String text;

    /** The page that a press on the notification opens. */
    @NotNull
    @Pattern(regexp = "/[\\w/?=&-]*")
    private String path;

    @JsonIgnore
    private boolean shown;
}
