package com.planner.backend.reminder;

import com.planner.backend.model.Reminder;
import com.planner.backend.repository.ReminderRepository;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Keeps what the pages want to be reminded of, and tells it in time, also while no window is open. */
@Component
public class Reminders {

    private final ReminderRepository repository;
    private final ObjectProvider<Notifier> notifier;

    public Reminders(ReminderRepository repository, ObjectProvider<Notifier> notifier) {
        this.repository = repository;
        this.notifier = notifier;
    }

    /** The new list takes the place of the old one. What was already shown is not shown again. */
    @Transactional
    public synchronized void replace(List<Reminder> ahead) {
        Set<String> shown = repository.findAll().stream().filter(Reminder::isShown).map(Reminders::nameOf).collect(Collectors.toSet());
        repository.deleteAllInBatch();
        ahead.forEach(r -> {
            r.setId(null);
            r.setShown(shown.contains(nameOf(r)));
        });
        repository.saveAll(ahead);
    }

    @Scheduled(initialDelay = 8_000, fixedDelay = 15_000)
    public void look() {
        notifier.ifAvailable(n -> tell(LocalDateTime.now(), n));
    }

    /** Tells everything that is due in one message, so that after a long sleep of the computer they do not queue up. */
    synchronized void tell(LocalDateTime now, Notifier to) {
        List<Reminder> due = repository.findAll().stream()
                .filter(r -> !r.isShown() && !r.getAt().isAfter(now) && r.getUntil().isAfter(now))
                .sorted(Comparator.comparing(Reminder::getUntil)).toList();
        if (due.isEmpty()) {
            return;
        }
        due.forEach(r -> r.setShown(true));
        repository.saveAll(due);
        if (due.size() == 1) {
            Reminder only = due.getFirst();
            to.tell(only.getTitle(), only.getText(), only.getPath());
        } else {
            to.tell(due.size() + " things ahead", due.stream().map(r -> r.getTitle() + ": " + r.getText()).collect(Collectors.joining("\n")), "/");
        }
    }

    private static String nameOf(Reminder r) {
        return r.getAt() + " " + r.getTitle();
    }
}
