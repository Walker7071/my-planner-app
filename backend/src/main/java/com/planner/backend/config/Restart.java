package com.planner.backend.config;

import com.planner.backend.backup.Restore;
import java.io.IOException;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/** Starts the server again inside the running program, with the data of a backup that was laid ready. */
@Component
public class Restart {

    /** What {@code main} does after its own preparations; set there, so that this class need not know the application. */
    public interface Start {
        void run() throws IOException;
    }

    private static final Logger LOG = LoggerFactory.getLogger(Restart.class);
    private static Start start;
    private static volatile boolean wentBack;

    private final ConfigurableApplicationContext context;

    public Restart(ConfigurableApplicationContext context) {
        this.context = context;
    }

    public static void prepare(Start again) {
        start = again;
    }

    /** Whether the last restored data could not be used, so that the program runs with what it had before. */
    public boolean wentBack() {
        return wentBack;
    }

    /** False when the program was not started by its {@code main}, as in tests: then the data waits for the next start. */
    public boolean soon() {
        if (start == null) {
            return false;
        }
        Thread thread = new Thread(this::now, "restart");
        // For a moment it is the only thread that keeps the program alive. The thread of the request, which starts it, is a daemon.
        thread.setDaemon(false);
        thread.start();
        return true;
    }

    private void now() {
        wentBack = false;
        Environment environment = context.getEnvironment();
        Path dataDir = Path.of(environment.getRequiredProperty("planner.data-dir")).toAbsolutePath();
        try {
            Thread.sleep(500); // the answer still has to reach the window
            context.close();
            closeDatabase(environment);
            Restore.takeOver(dataDir);
            start.run();
            Restore.finish(dataDir);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (IOException | RuntimeException e) {
            LOG.error("The program did not start with the restored data, so it goes back to the previous data", e);
            wentBack = true;
            try {
                closeDatabase(environment);
                Restore.undo(dataDir);
                start.run();
            } catch (IOException | RuntimeException again) {
                LOG.error("It did not start with the previous data either", again);
                System.exit(1);
            }
        }
    }

    /** It stays open without connections (DB_CLOSE_DELAY), and Windows does not let go of an open file. */
    private static void closeDatabase(Environment environment) {
        String url = environment.getRequiredProperty("spring.datasource.url");
        try (Connection connection = DriverManager.getConnection(url, environment.getProperty("spring.datasource.username"), environment.getProperty("spring.datasource.password"));
                Statement statement = connection.createStatement()) {
            statement.execute("SHUTDOWN");
        } catch (SQLException e) {
            LOG.warn("The database could not be closed", e);
        }
    }
}
