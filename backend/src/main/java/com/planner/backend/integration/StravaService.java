package com.planner.backend.integration;

import com.planner.backend.model.Activity;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;

/** Imports activities through the official Strava API (OAuth 2, read-only access to the user's own activities). */
@Service
public class StravaService {

    private static final Logger log = LoggerFactory.getLogger(StravaService.class);
    private static final int FIRST_SYNC_DAYS = 90;
    private static final int PAGE = 100;
    /** What the watch wrote down every second or so. */
    private static final String TRACK = "time,distance,latlng,altitude,heartrate,moving";

    private final Http http;
    private final IntegrationStore store;
    private final ActivityImporter importer;
    private final String baseUrl;
    private final String oauthUrl;

    private String state;
    private String error;
    private SyncReport report;

    public StravaService(Http http, IntegrationStore store, ActivityImporter importer,
                         @Value("${strava.base-url}") String baseUrl, @Value("${strava.oauth-url}") String oauthUrl) {
        this.http = http;
        this.store = store;
        this.importer = importer;
        this.baseUrl = baseUrl;
        this.oauthUrl = oauthUrl;
    }

    public SyncStatus status() {
        return new SyncStatus(configured(), store.get("strava.refreshToken") != null,
                store.get("strava.lastSync"), error, report);
    }

    private boolean configured() {
        return store.get("strava.clientId") != null && store.get("strava.clientSecret") != null;
    }

    public void configure(String clientId, String clientSecret) {
        store.put(Map.of("strava.clientId", clientId.strip(), "strava.clientSecret", clientSecret.strip()));
    }

    public synchronized void disconnect() {
        store.removeAll("strava.");
        error = null;
        report = null;
    }

    public synchronized String authorizeUrl(String redirectUri) {
        if (!configured()) {
            throw new IntegrationException("unauthorized", "Strava client id or secret is missing");
        }
        state = UUID.randomUUID().toString();
        return oauthUrl + "/authorize?response_type=code&approval_prompt=auto&scope=activity:read_all"
                + "&client_id=" + URLEncoder.encode(store.get("strava.clientId"), StandardCharsets.UTF_8)
                + "&redirect_uri=" + URLEncoder.encode(redirectUri, StandardCharsets.UTF_8)
                + "&state=" + state;
    }

    /** Finishes the sign-in that {@link #authorizeUrl} started. */
    public synchronized void finishAuthorization(String code, String returnedState) {
        if (state == null || !state.equals(returnedState)) {
            throw new IntegrationException("unauthorized", "Strava sign-in was not started here");
        }
        state = null;
        requestToken(Map.of("grant_type", "authorization_code", "code", code));
        error = null;
    }

    @Scheduled(initialDelay = 25_000, fixedDelay = 3_600_000)
    void autoSync() {
        if (!status().connected()) {
            return;
        }
        try {
            sync(null);
        } catch (IntegrationException e) {
            log.warn("Strava sync failed: {}", e.getMessage());
        }
    }

    /** @param days how far back to go; null means "since the last sync" (or 90 days the first time) */
    public synchronized SyncReport sync(Integer days) {
        String last = store.get("strava.lastSync");
        Instant after = days != null ? Instant.now().minus(days, ChronoUnit.DAYS)
                : last != null ? LocalDateTime.parse(last).minusDays(3).atZone(ZoneId.systemDefault()).toInstant()
                : Instant.now().minus(FIRST_SYNC_DAYS, ChronoUnit.DAYS);
        report = null;
        error = null;
        try {
            int count = 0;
            for (int page = 1; ; page++) {
                JsonNode rows = http.get(baseUrl + "/athlete/activities?after=%d&per_page=%d&page=%d"
                        .formatted(after.getEpochSecond(), PAGE, page), accessToken());
                for (JsonNode row : rows) {
                    importer.save(readActivity(row));
                    count++;
                }
                if (rows.size() < PAGE) {
                    break;
                }
            }
            report = new SyncReport(count);
            store.put(Map.of("strava.lastSync", LocalDateTime.now().truncatedTo(ChronoUnit.SECONDS).toString()));
        } catch (IntegrationException e) {
            error = e.getCode();
            throw e;
        }
        return report;
    }

    /** Everything about one activity, straight from Strava. */
    public RunDetails details(long id) {
        if (!status().connected()) {
            throw new IntegrationException("unauthorized", "Strava is not connected");
        }
        String url = baseUrl + "/activities/" + id;
        JsonNode row = http.get(url, accessToken());
        Map<String, JsonNode> track = new HashMap<>();
        try {
            http.get(url + "/streams?keys=" + TRACK + "&key_by_type=true", accessToken())
                    .forEachEntry((name, column) -> track.put(name, column.path("data")));
        } catch (IntegrationException e) {
            if (!e.getCode().equals("missing")) { // typed in on Strava, so nothing was recorded
                throw e;
            }
        }
        return new RunDetails(rounded(positive(row, "elapsed_time")), rounded(positive(row, "calories")),
                row.path("device_name").asString(null), parts(row.path("splits_metric"), "elevation_difference"),
                parts(row.path("laps"), "total_elevation_gain"), track);
    }

    private static List<RunDetails.Part> parts(JsonNode rows, String climb) {
        List<RunDetails.Part> parts = new ArrayList<>();
        for (JsonNode row : rows) {
            JsonNode height = row.path(climb);
            parts.add(new RunDetails.Part(row.path("distance").asDouble(0), row.path("moving_time").asInt(0),
                    height.isNumber() ? rounded(height.asDouble()) : null));
        }
        return parts;
    }

    private static Activity readActivity(JsonNode row) {
        Activity a = new Activity();
        a.setStravaId(row.path("id").asString());
        // Local wall-clock time, although Strava writes it with a "Z" at the end.
        a.setStartTime(LocalDateTime.parse(row.path("start_date_local").asString().substring(0, 19)));
        a.setType(ActivityImporter.type(row.path("sport_type").asString(row.path("type").asString(""))));
        a.setName(row.path("name").asString(null));
        a.setDurationS(row.path("moving_time").asInt(0));
        a.setDistanceM(positive(row, "distance"));
        a.setAvgHr(rounded(positive(row, "average_heartrate")));
        a.setMaxHr(rounded(positive(row, "max_heartrate")));
        a.setElevationM(rounded(positive(row, "total_elevation_gain")));
        Double cadence = positive(row, "average_cadence");
        if (cadence != null && a.getType().equals("RUN")) {
            a.setCadence(rounded(cadence * 2)); // Strava counts one leg
        }
        return a;
    }

    private static Double positive(JsonNode row, String field) {
        JsonNode value = row.path(field);
        return value.isNumber() && value.asDouble() > 0 ? value.asDouble() : null;
    }

    private static Integer rounded(Double value) {
        return value == null ? null : (int) Math.round(value);
    }

    private synchronized String accessToken() {
        String expires = store.get("strava.expiresAt");
        if (expires == null || Long.parseLong(expires) < Instant.now().getEpochSecond() + 300) {
            requestToken(Map.of("grant_type", "refresh_token", "refresh_token", store.get("strava.refreshToken")));
        }
        return store.get("strava.accessToken");
    }

    /** Strava replaces the refresh token on every use, so the whole answer is stored each time. */
    private void requestToken(Map<String, String> grant) {
        Map<String, String> form = new HashMap<>(grant);
        form.put("client_id", store.get("strava.clientId"));
        form.put("client_secret", store.get("strava.clientSecret"));
        JsonNode answer = http.postForm(oauthUrl + "/token", form);
        store.put(Map.of(
                "strava.accessToken", answer.path("access_token").asString(),
                "strava.refreshToken", answer.path("refresh_token").asString(),
                "strava.expiresAt", answer.path("expires_at").asString()));
    }
}
