package com.planner.backend.phone;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** When a thing was changed last, or what a change from the phone has created. */
@Entity
@Table(name = "changes")
@Getter
@NoArgsConstructor
@AllArgsConstructor
class Change {

    /** For example "tasks/5", or "made/" and the id of the change. */
    @Id
    private String thing;
    private Instant changedAt;
    /** Given by the phone; empty for changes made on the computer. */
    private String changeId;
    private Long itemId;
}
