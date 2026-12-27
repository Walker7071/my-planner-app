package com.planner.backend.reminder;

import static org.assertj.core.api.Assertions.assertThat;

import com.planner.backend.model.Reminder;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.annotation.DirtiesContext;

@SpringBootTest
@DirtiesContext
class RemindersTests {

    private static final LocalDateTime TEN = LocalDateTime.of(2027, 1, 4, 10, 0);

    @Autowired
    Reminders reminders;

    private final List<String> told = new ArrayList<>();
    private final Notifier notifier = (title, text, path) -> told.add(title + " | " + text + " | " + path);

    private static Reminder reminder(String title, LocalDateTime at, LocalDateTime until) {
        Reminder r = new Reminder();
        r.setTitle(title);
        r.setText("Starts at " + until.toLocalTime());
        r.setAt(at);
        r.setUntil(until);
        r.setPath("/calendar?day=2027-01-04");
        return r;
    }

    private static Reminder lecture() {
        return reminder("Lecture", TEN.minusMinutes(30), TEN);
    }

    @Test
    void eachIsToldOnceAndOnlyWhileItIsOfUse() {
        reminders.replace(List.of(lecture()));
        reminders.tell(TEN.minusMinutes(31), notifier);
        assertThat(told).isEmpty();
        reminders.tell(TEN.minusMinutes(30), notifier);
        reminders.tell(TEN.minusMinutes(29), notifier);
        assertThat(told).containsExactly("Lecture | Starts at 10:00 | /calendar?day=2027-01-04");

        // The same list sent again, as after every change on the pages, does not repeat it. A changed hour does.
        reminders.replace(List.of(lecture()));
        reminders.tell(TEN.minusMinutes(20), notifier);
        assertThat(told).hasSize(1);
        reminders.replace(List.of(reminder("Lecture", TEN.minusMinutes(15), TEN.plusMinutes(15))));
        reminders.tell(TEN.minusMinutes(15), notifier);
        assertThat(told).hasSize(2);
    }

    @Test
    void whatPiledUpComesAsOneMessageWithoutWhatHasStarted() {
        reminders.replace(List.of(lecture(), reminder("Gym", TEN.minusMinutes(10), TEN.plusHours(1)), reminder("Exam", TEN, TEN.plusHours(3))));
        reminders.tell(TEN.plusMinutes(5), notifier);
        assertThat(told).containsExactly("2 things ahead | Gym: Starts at 11:00\nExam: Starts at 13:00 | /");
        reminders.tell(TEN.plusMinutes(6), notifier);
        assertThat(told).hasSize(1);
    }
}
