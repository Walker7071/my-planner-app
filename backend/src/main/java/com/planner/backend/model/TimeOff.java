package com.planner.backend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

/** Days without training. The sessions planned for them count neither as missed nor as still to be done. */
@Entity
@Table(name = "time_off")
@Getter
@Setter
public class TimeOff extends BaseEntity {

    @NotNull
    @Pattern(regexp = "HOLIDAY|ILLNESS|EXAMS|OTHER")
    private String kind;

    @NotNull
    private LocalDate startsOn;
    /** The last day, which still belongs to it. */
    @NotNull
    private LocalDate endsOn;

    @JsonIgnore
    @AssertTrue
    public boolean isEndAfterStart() {
        return startsOn == null || endsOn == null || !endsOn.isBefore(startsOn);
    }
}
