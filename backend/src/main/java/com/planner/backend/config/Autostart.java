package com.planner.backend.config;

import java.io.IOException;
import java.util.List;
import java.util.stream.Stream;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Starts the program together with Windows, without a window: an entry in the list of programs that Windows keeps for the user. */
@Component
public class Autostart {

    /** Tells a start by Windows from one by the user, who wants to see a window. */
    public static final String BACKGROUND = "--background";

    private static final String USUAL_KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run";
    private static final String NAME = "My Planner";

    private final String key;
    private final String program;

    @Autowired
    public Autostart(@Value("${planner.autostart-key:" + USUAL_KEY + "}") String key) {
        // Windows would start the program without the variable that names another data folder, so it is not offered there.
        this(key, System.getenv("PLANNER_DATA_DIR") != null && key.equals(USUAL_KEY) ? null : System.getProperty("jpackage.app-path"));
    }

    Autostart(String key, String program) {
        this.key = key;
        this.program = program;
    }

    /** Null where Windows could not start it, for example during development. */
    public Boolean isOn() {
        return program == null ? null : reg("query", key, "/v", NAME);
    }

    public Boolean turn(boolean on) {
        if (program != null) {
            if (on) {
                // The quotes belong to the value. The backslashes keep them from being read as the end of the argument.
                reg("add", key, "/v", NAME, "/t", "REG_SZ", "/f", "/d", "\\\"" + program + "\\\" " + BACKGROUND);
            } else {
                reg("delete", key, "/v", NAME, "/f");
            }
        }
        return isOn();
    }

    /** A newer version lies in another folder, so the entry follows the program that was started last. */
    @EventListener(ApplicationReadyEvent.class)
    void follow() {
        if (Boolean.TRUE.equals(isOn())) {
            turn(true);
        }
    }

    private static Boolean reg(String... arguments) {
        try {
            List<String> command = Stream.concat(Stream.of("reg"), Stream.of(arguments)).toList();
            Process process = new ProcessBuilder(command).redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD).start();
            return process.waitFor() == 0;
        } catch (IOException e) {
            LoggerFactory.getLogger(Autostart.class).warn("The start with Windows cannot be changed", e);
            return null;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return null;
        }
    }
}
