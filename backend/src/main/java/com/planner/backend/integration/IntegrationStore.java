package com.planner.backend.integration;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Properties;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Strava credentials, kept in a file in the user's data folder. They are outside the repository and the
 * database, so neither a commit nor a backup can leak them, and the API never returns them.
 */
@Component
public class IntegrationStore {

    private final Path file;
    private final Properties values = new Properties();

    public IntegrationStore(@Value("${planner.data-dir}") Path dataDir) throws IOException {
        this.file = dataDir.resolve("integrations.properties");
        if (Files.exists(file)) {
            try (var in = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
                values.load(in);
            }
        }
    }

    /** Null when the value is missing or was left empty in the file. */
    public synchronized String get(String key) {
        String value = values.getProperty(key);
        return value == null || value.isBlank() ? null : value.strip();
    }

    public synchronized void put(Map<String, String> changes) {
        changes.forEach(values::setProperty);
        save();
    }

    public synchronized void removeAll(String prefix) {
        values.stringPropertyNames().stream().filter(k -> k.startsWith(prefix)).forEach(values::remove);
        save();
    }

    private void save() {
        try {
            Files.createDirectories(file.getParent());
            try (var out = Files.newBufferedWriter(file, StandardCharsets.UTF_8)) {
                values.store(out, "My Planner - private keys, do not share");
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
