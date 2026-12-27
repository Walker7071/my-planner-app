package com.planner.backend.phone;

import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

interface ChangeRepository extends JpaRepository<Change, String> {

    @Transactional
    void deleteByChangedAtBefore(Instant moment);
}
