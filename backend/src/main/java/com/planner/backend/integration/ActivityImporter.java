package com.planner.backend.integration;

import com.planner.backend.model.Activity;
import com.planner.backend.repository.ActivityRepository;
import java.util.function.BiConsumer;
import java.util.function.Function;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Stores activities from Strava. A run that was already typed in by hand (same start, similar duration) is completed
 * with Strava's numbers instead of being added a second time.
 */
@Component
public class ActivityImporter {

    private static final int START_TOLERANCE_MIN = 3;
    private static final double DURATION_TOLERANCE = 0.2;

    private final ActivityRepository repository;

    public ActivityImporter(ActivityRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public void save(Activity incoming) {
        Activity known = repository.findByStravaId(incoming.getStravaId())
                .or(() -> repository.findByStartTimeBetween(
                                incoming.getStartTime().minusMinutes(START_TOLERANCE_MIN),
                                incoming.getStartTime().plusMinutes(START_TOLERANCE_MIN))
                        .stream()
                        .filter(a -> a.getStravaId() == null && isSame(a, incoming))
                        .findFirst())
                .orElse(null);

        if (known == null) {
            repository.save(incoming);
            return;
        }
        known.setStravaId(incoming.getStravaId());
        copy(known, incoming, Activity::getDistanceM, Activity::setDistanceM);
        copy(known, incoming, Activity::getDurationS, Activity::setDurationS);
        copy(known, incoming, Activity::getAvgHr, Activity::setAvgHr);
        copy(known, incoming, Activity::getMaxHr, Activity::setMaxHr);
        copy(known, incoming, Activity::getElevationM, Activity::setElevationM);
        copy(known, incoming, Activity::getCadence, Activity::setCadence);
        // The name and notes may have been edited here, so an import never replaces them.
        if (known.getName() == null) {
            known.setName(incoming.getName());
        }
        repository.save(known);
    }

    private static boolean isSame(Activity a, Activity b) {
        boolean sameType = a.getType().equals(b.getType()) || a.getType().equals("OTHER") || b.getType().equals("OTHER");
        int longer = Math.max(a.getDurationS(), b.getDurationS());
        return sameType && Math.abs(a.getDurationS() - b.getDurationS()) <= longer * DURATION_TOLERANCE;
    }

    private static <V> void copy(Activity to, Activity from, Function<Activity, V> get, BiConsumer<Activity, V> set) {
        V value = get.apply(from);
        if (value != null) {
            set.accept(to, value);
        }
    }

    /** Maps Strava sport types (TrailRun, WeightTraining) to the planner's own types. */
    static String type(String external) {
        String t = external.toLowerCase();
        if (t.contains("run")) return "RUN";
        if (t.contains("ride")) return "BIKE";
        if (t.contains("walk") || t.contains("hik")) return "WALK";
        if (t.contains("swim")) return "SWIM";
        if (t.contains("weight") || t.contains("crossfit")) return "STRENGTH";
        return "OTHER";
    }
}
