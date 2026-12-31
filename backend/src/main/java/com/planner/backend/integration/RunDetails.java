package com.planner.backend.integration;

import java.util.List;
import java.util.Map;
import tools.jackson.databind.JsonNode;

/**
 * What Strava knows about one activity beyond the figures of the list. It is asked for when the activity is opened and never
 * stored, because Strava lets others keep its data for a few days only.
 *
 * @param elapsedS   from the start to the end, breaks included
 * @param kilometres one part for every kilometre
 * @param laps       as they were pressed on the watch, or made by it
 * @param track      columns of equal length: time, distance, latlng, altitude, heartrate, moving; without a sensor its column
 *                   is missing, and for an activity typed into Strava all of them are
 */
public record RunDetails(Integer elapsedS, Integer calories, String device, List<Part> kilometres, List<Part> laps,
                         Map<String, JsonNode> track) {

    public record Part(double distanceM, int durationS, Integer climbM) {
    }
}
