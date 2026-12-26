package com.planner.backend.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** A single goal or preference, e.g. weightGoal = 78. */
@Entity
@Table(name = "settings")
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class Setting {

    @Id
    private String name;
    private String value;
}
