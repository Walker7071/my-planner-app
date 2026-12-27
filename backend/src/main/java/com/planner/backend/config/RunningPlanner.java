package com.planner.backend.config;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.Duration;
import java.time.Instant;
import java.util.function.BooleanSupplier;

/** A planner started earlier that still works in the background. It may be another version than this program. */
public final class RunningPlanner {

    private static final Duration PATIENCE = Duration.ofSeconds(15);

    private RunningPlanner() {
    }

    /** The version of this program. */
    public static String ownVersion() {
        String version = RunningPlanner.class.getPackage().getImplementationVersion();
        return version == null ? "dev" : version;
    }

    public static boolean answers(int port) {
        return "my-planner".equals(call(port, "GET", "/api/ping"));
    }

    /** False also for versions before 2.1, which cannot tell their number. */
    public static boolean isSameVersion(int port) {
        return ownVersion().equals(call(port, "GET", "/api/version"));
    }

    /** Asks it to turn itself off and waits until it has let go of the port and the database. */
    public static boolean stop(int port) {
        call(port, "POST", "/api/shutdown");
        return waitFor(() -> !answers(port)) && waitFor(RunningPlanner::databaseIsFree);
    }

    public static Path dataDir() {
        String dir = System.getenv("PLANNER_DATA_DIR");
        return (dir != null ? Path.of(dir) : Path.of(System.getProperty("user.home"), ".my-planner")).toAbsolutePath();
    }

    private static boolean databaseIsFree() {
        Path database = dataDir().resolve("planner.mv.db");
        if (!Files.exists(database)) {
            return true;
        }
        try (FileChannel file = FileChannel.open(database, StandardOpenOption.WRITE); FileLock lock = file.tryLock()) {
            return lock != null;
        } catch (IOException e) {
            return false;
        }
    }

    private static boolean waitFor(BooleanSupplier condition) {
        Instant end = Instant.now().plus(PATIENCE);
        while (!condition.getAsBoolean()) {
            if (Instant.now().isAfter(end)) {
                return false;
            }
            try {
                Thread.sleep(200);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
        return true;
    }

    /** The answer, or null when there is none or it is an error. */
    private static String call(int port, String method, String path) {
        try {
            HttpURLConnection c = (HttpURLConnection) URI.create("http://127.0.0.1:" + port + path).toURL().openConnection();
            c.setRequestMethod(method);
            c.setConnectTimeout(500);
            c.setReadTimeout(1500);
            return c.getResponseCode() == 200 ? new String(c.getInputStream().readAllBytes()) : null;
        } catch (IOException e) {
            return null;
        }
    }
}
