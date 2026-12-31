package com.planner.backend.phone;

import com.planner.backend.phone.Tailscale.Me;
import com.planner.backend.phone.Tailscale.ProblemException;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.Properties;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * Lets the phone of the user in, and nobody else. Requests from outside this computer can come only through {@link Tailscale},
 * which writes the account of the sender into each of them; a sender cannot forge it. They reach the data, not the program:
 * turning it off, backups and the Strava key stay at the computer.
 */
@Component
public class PhoneAccess {

    /** {@code problem} is a code of {@link ProblemException} or "taken"; {@code ready} is false while the certificate is being made. */
    public record Status(boolean on, boolean ready, String address, Instant lastSeen, String problem) {
    }

    private static final String LOGIN = "Tailscale-User-Login";
    private static final Set<String> PROXY_HEADERS = Set.of("X-Forwarded-For", "X-Forwarded-Host", LOGIN);
    private static final Set<String> DATA = Set.of("lists", "tasks", "habits", "workouts", "workout-plans", "training-sessions",
            "time-off", "activities", "body", "focus", "days", "courses", "exams", "settings", "runs", "map");
    private static final Set<String> MORE = Set.of("GET /api/ping", "GET /api/version", "PUT /api/reminders",
            "GET /api/integrations", "POST /api/integrations/strava/sync");
    private static final Logger LOG = LoggerFactory.getLogger(PhoneAccess.class);

    private final Path file;
    private final Tailscale tailscale;
    private final Environment environment;
    private volatile Me allowed; // null = nobody from outside
    private volatile boolean ready = true;
    private volatile Instant lastSeen;

    public PhoneAccess(@Value("${planner.data-dir}") Path dataDir, Tailscale tailscale, Environment environment) throws IOException {
        this.file = dataDir.resolve("phone.properties");
        this.tailscale = tailscale;
        this.environment = environment;
        if (Files.exists(file)) {
            Properties saved = new Properties();
            try (var in = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
                saved.load(in);
            }
            if (saved.getProperty("host") != null && saved.getProperty("login") != null) {
                allowed = new Me(saved.getProperty("host"), saved.getProperty("login"));
            }
        }
    }

    /**
     * Whether a request came through the network. The name of the computer it asks for proves nothing: a sender may write
     * "localhost" there.
     */
    public static boolean isFromOutside(HttpServletRequest request) {
        return PROXY_HEADERS.stream().anyMatch(h -> request.getHeader(h) != null);
    }

    public boolean lets(HttpServletRequest request) {
        Me me = allowed;
        if (me == null || !me.host().equalsIgnoreCase(request.getServerName()) || !me.login().equalsIgnoreCase(request.getHeader(LOGIN))
                || !isOwnPage(request.getHeader("Origin"), me.host()) || !isForPhones(request)) {
            return false;
        }
        lastSeen = Instant.now();
        return true;
    }

    /** Other websites open on the phone must not use the planner either. */
    private static boolean isOwnPage(String origin, String host) {
        try {
            return origin == null || host.equalsIgnoreCase(URI.create(origin).getHost());
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private static boolean isForPhones(HttpServletRequest request) {
        // The servlet path is decoded and has no "..", so it is the one that decides which method answers.
        String path = request.getServletPath() + (request.getPathInfo() == null ? "" : request.getPathInfo());
        if (!path.startsWith("/api")) {
            return "GET".equals(request.getMethod()) || "HEAD".equals(request.getMethod());
        }
        String[] parts = path.split("/");
        return MORE.contains(request.getMethod() + " " + path) || parts.length > 2 && DATA.contains(parts[2]);
    }

    /** Also repairs what no longer fits, for example after the computer got another name in the network. */
    public synchronized Status status() {
        try {
            Me me = tailscale.me();
            if (allowed != null && (!allowed.equals(me) || !target().equals(tailscale.target(me.host())))) {
                return turnOn();
            }
            return status(null);
        } catch (ProblemException e) {
            return status(e.getCode());
        }
    }

    public synchronized Status turnOn() {
        try {
            Me me = tailscale.me();
            String there = tailscale.target(me.host());
            if (there != null && !there.equals(target())) {
                return status("taken");
            }
            if (there == null) {
                tailscale.serve(target());
            }
            allowed = me;
            save(me);
            prepare(me.host());
            return status(null);
        } catch (ProblemException e) {
            return status(e.getCode());
        }
    }

    public synchronized Status turnOff() {
        Me me = allowed;
        allowed = null; // from now on nobody gets in, whatever Tailscale does
        save(null);
        if (me == null) {
            return status(null);
        }
        try {
            if (target().equals(tailscale.target(me.host()))) {
                tailscale.stopServing();
            }
            return status(null);
        } catch (ProblemException e) {
            return status(e.getCode());
        }
    }

    private Status status(String problem) {
        Me me = allowed;
        return new Status(me != null, ready, me == null ? null : "https://" + me.host(), lastSeen, problem);
    }

    private String target() {
        return "http://127.0.0.1:" + environment.getProperty("local.server.port", environment.getProperty("server.port"));
    }

    /** The certificate is made on the first visit, which takes up to a minute. So the first visitor is the program itself. */
    private void prepare(String host) {
        ready = false;
        Thread.ofVirtual().start(() -> {
            try (HttpClient client = HttpClient.newHttpClient()) {
                client.send(HttpRequest.newBuilder(URI.create("https://" + host + "/api/ping")).timeout(Duration.ofSeconds(90)).build(),
                        HttpResponse.BodyHandlers.discarding());
            } catch (IOException e) {
                LOG.warn("The address for the phone does not answer yet", e);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            } finally {
                ready = true;
            }
        });
    }

    private void save(Me me) {
        try {
            if (me == null) {
                Files.deleteIfExists(file);
                return;
            }
            Properties values = new Properties();
            values.setProperty("host", me.host());
            values.setProperty("login", me.login());
            Files.createDirectories(file.getParent());
            try (var out = Files.newBufferedWriter(file, StandardCharsets.UTF_8)) {
                values.store(out, "My Planner - whom to let in from the phone");
            }
        } catch (IOException e) {
            LOG.warn("The access for the phone could not be saved", e);
        }
    }
}
