package com.planner.backend.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity
@Table(name = "tasks")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Task {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    private String description;

    @Column(nullable = false)
    private String status;

    private LocalDateTime dueDate;

    private String category;
    private String priority;

    @ManyToOne
    @JoinColumn(name = "user_id", nullable = false) // Kolumna w bazie, która połączy zadanie z użytkownikiem
    private User user;

}