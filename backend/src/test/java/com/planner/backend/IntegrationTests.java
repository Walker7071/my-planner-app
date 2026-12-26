package com.planner.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.planner.backend.controller.ActivityController;
import com.planner.backend.integration.IntegrationException;
import com.planner.backend.integration.StravaService;
import com.planner.backend.model.Activity;
import com.planner.backend.repository.ActivityRepository;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** Runs the Strava import against a local stand-in for the service. */
@SpringBootTest
@DirtiesContext
class IntegrationTests {

    private static final LocalDate TODAY = LocalDate.now();

    /** Path prefix -> JSON answer. Paths that are missing answer 404. */
    private static final Map<String, String> ANSWERS = new ConcurrentHashMap<>();
    private static final HttpServer SERVER = startServer();

    @Autowired
    StravaService strava;
    @Autowired
    ActivityController activities;
    @Autowired
    ActivityRepository activityRepository;

    private static HttpServer startServer() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/", exchange -> {
                String path = exchange.getRequestURI().getPath();
                String auth = String.valueOf(exchange.getRequestHeaders().getFirst("Authorization"));
                int status = 200;
                String answer;
                if (path.equals("/oauth/token")) {
                    String form = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                    status = form.contains("client_secret=secret") ? 200 : 401;
                    answer = "{\"access_token\":\"strava-token\",\"refresh_token\":\"r2\",\"expires_at\":4102444800}";
                } else if (!auth.equals("Bearer strava-token")) {
                    status = 401;
                    answer = "";
                } else {
                    answer = ANSWERS.entrySet().stream().filter(e -> path.startsWith(e.getKey()))
                            .map(Map.Entry::getValue).findFirst().orElse(null);
                    status = answer == null ? 404 : answer.equals("429") ? 429 : 200;
                }
                byte[] bytes = (answer == null ? "" : answer).getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(status, bytes.length == 0 ? -1 : bytes.length);
                exchange.getResponseBody().write(bytes);
                exchange.close();
            });
            server.start();
            return server;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void useStandIn(DynamicPropertyRegistry registry) {
        String url = "http://127.0.0.1:" + SERVER.getAddress().getPort();
        registry.add("strava.base-url", () -> url + "/strava");
        registry.add("strava.oauth-url", () -> url + "/oauth");
    }

    @AfterAll
    static void stopServer() {
        SERVER.stop(0);
    }

    @BeforeEach
    void startClean() {
        strava.disconnect();
        activityRepository.deleteAll();

        ANSWERS.clear();
        ANSWERS.put("/strava/athlete/activities", """
                [{"id":900,"name":"Lunch","sport_type":"TrailRun","start_date_local":"%1$sT07:00:06Z","moving_time":2950,"distance":9990.0,"average_cadence":86.0},
                 {"id":901,"name":"Commute","sport_type":"Ride","start_date_local":"%1$sT16:00:00Z","moving_time":1200,"distance":7000.0}]""".formatted(TODAY));
    }

    private void connectStrava() {
        strava.configure("1", "secret");
        String url = strava.authorizeUrl("http://127.0.0.1/cb");
        strava.finishAuthorization("code", url.substring(url.indexOf("state=") + 6));
    }

    @Test
    void rateLimitIsReportedAndDoesNotCountAsASync() {
        connectStrava();
        ANSWERS.put("/strava/athlete/activities", "429");
        assertThatThrownBy(() -> strava.sync(1)).isInstanceOf(IntegrationException.class);
        assertThat(strava.status().error()).isEqualTo("rateLimit");
        assertThat(strava.status().lastSync()).isNull();
    }

    @Test
    void runTypedInByHandIsCompletedInsteadOfDoubled() {
        Activity manual = new Activity();
        manual.setStartTime(TODAY.atTime(7, 0));
        manual.setType("RUN");
        manual.setName("Before work");
        manual.setDurationS(3000);
        manual.setDistanceM(10000.0);
        activities.create(manual);
        connectStrava();

        assertThat(strava.sync(1).activities()).isEqualTo(2);
        strava.sync(1);

        List<Activity> all = activities.list();
        assertThat(all).hasSize(2);
        Activity run = all.stream().filter(a -> a.getType().equals("RUN")).findFirst().orElseThrow();
        assertThat(run.getStravaId()).isEqualTo("900");
        assertThat(run.getName()).isEqualTo("Before work");
        assertThat(run.getDistanceM()).isEqualTo(9990.0);
        assertThat(run.getDurationS()).isEqualTo(2950);
        assertThat(run.getCadence()).isEqualTo(172);
    }

    @Test
    void deletedImportStaysDeletedAndEditedNotesSurvive() {
        connectStrava();
        strava.sync(1);
        Activity ride = activities.list().stream().filter(a -> a.getType().equals("BIKE")).findFirst().orElseThrow();
        Activity run = activities.list().stream().filter(a -> a.getType().equals("RUN")).findFirst().orElseThrow();
        activities.delete(ride.getId());
        run.setNotes("Felt great");
        run.setName("Park loop");
        activities.update(run.getId(), run);

        strava.sync(1);

        assertThat(activities.list()).singleElement().satisfies(a -> {
            assertThat(a.getNotes()).isEqualTo("Felt great");
            assertThat(a.getName()).isEqualTo("Park loop");
        });
    }

    @Test
    void stravaSignInNeedsTheStateItIssued() {
        strava.configure("1", "secret");
        strava.authorizeUrl("http://127.0.0.1/cb");
        assertThatThrownBy(() -> strava.finishAuthorization("code", "forged")).isInstanceOf(IntegrationException.class);
        assertThat(strava.status().connected()).isFalse();
    }
}
