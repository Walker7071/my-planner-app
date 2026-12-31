package com.planner.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.planner.backend.controller.ActivityController;
import com.planner.backend.controller.RunController;
import com.planner.backend.integration.IntegrationException;
import com.planner.backend.integration.RunDetails;
import com.planner.backend.integration.StravaService;
import com.planner.backend.model.Activity;
import com.planner.backend.repository.ActivityRepository;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Comparator;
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
    @Autowired
    RunController runs;

    private static HttpServer startServer() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/", exchange -> {
                String path = exchange.getRequestURI().getPath();
                String auth = String.valueOf(exchange.getRequestHeaders().getFirst("Authorization"));
                int status = 200;
                String answer;
                if (path.startsWith("/map/")) {
                    boolean known = "\"v1\"".equals(exchange.getRequestHeaders().getFirst("If-None-Match"));
                    exchange.getResponseHeaders().add("ETag", "\"v1\"");
                    exchange.getResponseHeaders().add("Cache-Control", "max-age=600");
                    status = known ? 304 : 200;
                    answer = known ? "" : path + " for " + exchange.getRequestHeaders().getFirst("User-Agent");
                } else if (path.equals("/oauth/token")) {
                    String form = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                    status = form.contains("client_secret=secret") ? 200 : 401;
                    answer = "{\"access_token\":\"strava-token\",\"refresh_token\":\"r2\",\"expires_at\":4102444800}";
                } else if (!auth.equals("Bearer strava-token")) {
                    status = 401;
                    answer = "";
                } else {
                    answer = ANSWERS.entrySet().stream().filter(e -> path.startsWith(e.getKey()))
                            .max(Comparator.comparingInt(e -> e.getKey().length())).map(Map.Entry::getValue).orElse("404");
                    status = answer.matches("404|429") ? Integer.parseInt(answer) : 200;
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
        registry.add("map.tiles-url", () -> url + "/map/{z}/{x}/{y}.png");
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
    void aRunIsReadFromStravaWhenItIsOpened() {
        ANSWERS.put("/strava/activities/900", """
                {"id":900,"elapsed_time":3100,"calories":612.4,"device_name":"Watch",
                 "splits_metric":[{"distance":1001.2,"moving_time":300,"elapsed_time":320,"elevation_difference":-3.6,"split":1},
                                  {"distance":420.0,"moving_time":130,"elapsed_time":130,"split":2}],
                 "laps":[{"distance":1421.2,"moving_time":430,"total_elevation_gain":12.0}]}""");
        assertThatThrownBy(() -> runs.run(900)).isInstanceOf(IntegrationException.class).extracting("code").isEqualTo("unauthorized");

        connectStrava();
        // Typed in on Strava: there are no streams.
        ANSWERS.put("/strava/activities/900/streams", "404");
        RunDetails typed = runs.run(900);
        assertThat(typed.track()).isEmpty();
        assertThat(typed.calories()).isEqualTo(612);
        assertThat(typed.elapsedS()).isEqualTo(3100);
        assertThat(typed.kilometres()).containsExactly(new RunDetails.Part(1001.2, 300, -4), new RunDetails.Part(420, 130, null));
        assertThat(typed.laps()).containsExactly(new RunDetails.Part(1421.2, 430, 12));

        ANSWERS.put("/strava/activities/900/streams", """
                {"latlng":{"data":[[51.5,-0.1],[51.6,-0.2]],"series_type":"distance"},"time":{"data":[0,5]}}""");
        RunDetails recorded = runs.run(900);
        assertThat(recorded.track()).containsOnlyKeys("latlng", "time");
        assertThat(recorded.track().get("latlng").get(1).get(0).asDouble()).isEqualTo(51.6);

        ANSWERS.put("/strava/activities/900/streams", "429");
        assertThatThrownBy(() -> runs.run(900)).extracting("code").isEqualTo("rateLimit");
        assertThatThrownBy(() -> runs.run(7)).extracting("code").isEqualTo("missing");
        assertThat(activities.list()).isEmpty(); // nothing of it is kept
    }

    @Test
    void theMapComesThroughTheProgramAndIsKeptByTheBrowser() {
        var picture = runs.tile(3, 7, 0, null);
        assertThat(new String(picture.getBody(), StandardCharsets.UTF_8)).startsWith("/map/3/7/0.png for MyPlanner/");
        assertThat(picture.getHeaders().getETag()).isEqualTo("\"v1\"");
        assertThat(picture.getHeaders().getCacheControl()).isEqualTo("max-age=600");
        assertThat(runs.tile(3, 7, 0, "\"v1\"").getStatusCode().value()).isEqualTo(304);
        assertThat(runs.tile(3, 8, 0, null).getStatusCode().value()).isEqualTo(404);
        assertThat(runs.tile(40, 0, 0, null).getStatusCode().value()).isEqualTo(404);
    }

    @Test
    void stravaSignInNeedsTheStateItIssued() {
        strava.configure("1", "secret");
        strava.authorizeUrl("http://127.0.0.1/cb");
        assertThatThrownBy(() -> strava.finishAuthorization("code", "forged")).isInstanceOf(IntegrationException.class);
        assertThat(strava.status().connected()).isFalse();
    }
}
