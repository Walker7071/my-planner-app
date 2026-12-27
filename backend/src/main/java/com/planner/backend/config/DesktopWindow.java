package com.planner.backend.config;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Stream;
import org.slf4j.LoggerFactory;

/**
 * Opens the planner in its own window (Chrome or Edge "app" mode), without browser tabs or an address bar.
 * The window has its own browser profile: that keeps it in English and apart from everyday browsing.
 */
public final class DesktopWindow {

    private DesktopWindow() {
    }

    /** {@code page} is the path of the page to show, with its parameters. */
    public static void open(int port, String page) {
        // The version in the address keeps the browser from showing a stored page of an earlier version.
        String url = "http://127.0.0.1:" + port + page + (page.contains("?") ? "&v=" : "?v=") + RunningPlanner.ownVersion();
        List<String> command = findBrowser()
                .map(browser -> List.of(browser, "--app=" + url, "--user-data-dir=" + RunningPlanner.dataDir().resolve("window"), "--lang=en-GB",
                        "--no-first-run", "--no-default-browser-check", "--start-maximized"))
                .orElse(List.of("rundll32", "url.dll,FileProtocolHandler", url));
        try {
            new ProcessBuilder(command).start();
        } catch (IOException e) {
            LoggerFactory.getLogger(DesktopWindow.class).warn("Could not open a window, go to {}", url, e);
        }
    }

    private static Optional<String> findBrowser() {
        return Stream.of("ProgramFiles", "ProgramFiles(x86)", "LocalAppData")
                .map(System::getenv)
                .filter(Objects::nonNull)
                .flatMap(dir -> Stream.of(
                        Path.of(dir, "Google", "Chrome", "Application", "chrome.exe"),
                        Path.of(dir, "Microsoft", "Edge", "Application", "msedge.exe")))
                .filter(Files::exists)
                .map(Path::toString)
                .findFirst();
    }
}
