package com.planner.backend.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledOnOs;
import org.junit.jupiter.api.condition.OS;

/** In a key of its own, so that nothing really starts with Windows. */
class AutostartTests {

    private static final String KEY = "HKCU\\Software\\my-planner-test";

    private static String entry() throws IOException {
        return new String(new ProcessBuilder("reg", "query", KEY, "/v", "My Planner").start().getInputStream().readAllBytes());
    }

    @AfterEach
    void clean() throws Exception {
        if (OS.WINDOWS.isCurrentOs()) {
            new ProcessBuilder("reg", "delete", KEY, "/f").start().waitFor();
        }
    }

    @Test
    @EnabledOnOs(OS.WINDOWS)
    void theEntryIsWrittenFollowsTheProgramAndGoes() throws Exception {
        Autostart old = new Autostart(KEY, "C:\\Some folder\\My Planner 1\\My Planner.exe");
        assertThat(old.isOn()).isFalse();
        assertThat(old.turn(true)).isTrue();
        assertThat(entry()).contains("REG_SZ    \"C:\\Some folder\\My Planner 1\\My Planner.exe\" --background");

        new Autostart(KEY, "C:\\Some folder\\My Planner 2\\My Planner.exe").follow();
        assertThat(entry()).contains("My Planner 2").doesNotContain("My Planner 1");
        assertThat(old.turn(false)).isFalse();

        // Without the entry nothing is added by itself.
        old.follow();
        assertThat(old.isOn()).isFalse();
    }

    @Test
    void notOfferedWithoutAProgramToStart() {
        assertThat(new Autostart(KEY, null).turn(true)).isNull();
    }
}
