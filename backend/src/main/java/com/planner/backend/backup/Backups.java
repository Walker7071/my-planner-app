package com.planner.backend.backup;

import com.planner.backend.model.Setting;
import com.planner.backend.repository.SettingRepository;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Copies of the database, made once a day without asking, while the program runs. They lie in the data folder and, if one
 * is chosen, also in a second folder, such as one on another disk. The Strava keys live in another file and are not copied.
 */
@Component
public class Backups {

    /** The newest copy, how many there are, and what went wrong the last time: "backup", "folder" or null. */
    public record Status(String folder, LocalDate newest, int count, String secondFolder, String error) {
    }

    /** One copy, the daily one of its day or the one made right before a restore. */
    public record Copy(String file, LocalDateTime madeAt, boolean beforeRestore) {
    }

    /** The chosen folder does not exist or cannot be written to. */
    public static class UnusableFolderException extends Exception {
    }

    static final int DAYS_KEPT = 14;
    static final int MONTHS_KEPT = 12;
    static final int RESTORES_KEPT = 5;

    private static final String SECOND_FOLDER = "backupFolder";
    private static final Pattern NAME = Pattern.compile("my-planner-(\\d{4}-\\d\\d-\\d\\d)\\.zip");
    private static final Pattern BEFORE_RESTORE = Pattern.compile("before-restore-\\d{4}-\\d\\d-\\d\\d-\\d{6}\\.zip");
    private static final Logger LOG = LoggerFactory.getLogger(Backups.class);

    private final Path folder;
    private final JdbcTemplate jdbc;
    private final SettingRepository settings;
    private String error;

    public Backups(@Value("${planner.data-dir}") Path dataDir, JdbcTemplate jdbc, SettingRepository settings) {
        this.folder = dataDir.toAbsolutePath().resolve("backups");
        this.jdbc = jdbc;
        this.settings = settings;
    }

    /** Asks every half an hour, because the program may run for days and the computer may sleep at any hour. */
    @Scheduled(initialDelay = 10_000, fixedDelay = 1_800_000)
    public synchronized void daily() {
        if (Files.exists(folder.resolve(nameOf(LocalDate.now()))) && error == null) {
            return;
        }
        makeNow();
    }

    /** Replaces the copy of today, if there is one. */
    public synchronized Status makeNow() {
        error = null;
        Path copy = folder.resolve(nameOf(LocalDate.now()));
        try {
            Files.createDirectories(folder);
            Path unfinished = folder.resolve("unfinished.zip");
            Files.deleteIfExists(unfinished);
            write(unfinished);
            Files.move(unfinished, copy, StandardCopyOption.REPLACE_EXISTING);
            removeOld(folder);
        } catch (IOException | RuntimeException e) {
            LOG.warn("The backup failed", e);
            error = "backup";
            return status();
        }
        String second = secondFolder();
        if (second != null) {
            try {
                Files.copy(copy, Path.of(second).resolve(copy.getFileName()), StandardCopyOption.REPLACE_EXISTING);
                removeOld(Path.of(second));
            } catch (IOException | RuntimeException e) {
                LOG.warn("The backup could not be copied to the second folder", e);
                error = "folder";
            }
        }
        return status();
    }

    /** All copies in the data folder, newest first. */
    public synchronized List<Copy> copies() throws IOException {
        List<Copy> copies = new ArrayList<>();
        for (Path file : filesIn(folder)) {
            String name = file.getFileName().toString();
            boolean beforeRestore = BEFORE_RESTORE.matcher(name).matches();
            if (beforeRestore || NAME.matcher(name).matches()) {
                copies.add(new Copy(name, LocalDateTime.ofInstant(Files.getLastModifiedTime(file).toInstant(), ZoneId.systemDefault()), beforeRestore));
            }
        }
        copies.sort(Comparator.comparing(Copy::madeAt).reversed());
        return copies;
    }

    /** Null when there is no such copy; the name comes from the page, so it must be one of the list. */
    public Path find(String name) throws IOException {
        return copies().stream().anyMatch(c -> c.file().equals(name)) ? folder.resolve(name) : null;
    }

    /** Copies the present data, so that a restore can be taken back. */
    public synchronized void beforeRestore() throws IOException {
        Files.createDirectories(folder);
        write(folder.resolve("before-restore-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd-HHmmss")) + ".zip"));
        List<Path> old = filesIn(folder).stream().filter(f -> BEFORE_RESTORE.matcher(f.getFileName().toString()).matches())
                .sorted(Comparator.reverseOrder()).skip(RESTORES_KEPT).toList();
        for (Path file : old) {
            Files.delete(file);
        }
    }

    private static List<Path> filesIn(Path folder) throws IOException {
        if (!Files.isDirectory(folder)) {
            return List.of();
        }
        try (Stream<Path> files = Files.list(folder)) {
            return files.toList();
        }
    }

    /** A zip with the database file, written while the program works. */
    public void write(Path zip) {
        jdbc.update("BACKUP TO ?", zip.toString());
    }

    public synchronized Status status() {
        try {
            List<LocalDate> days = daysIn(folder);
            return new Status(folder.toString(), days.isEmpty() ? null : days.getFirst(), days.size(), secondFolder(), error);
        } catch (IOException e) {
            return new Status(folder.toString(), null, 0, secondFolder(), "backup");
        }
    }

    /** Empty means no second folder. A new folder is made only inside one that exists, so that a typing error makes none. */
    public synchronized Status useSecondFolder(String path) throws UnusableFolderException {
        if (path == null || path.isBlank()) {
            if (settings.existsById(SECOND_FOLDER)) {
                settings.deleteById(SECOND_FOLDER);
            }
            error = null;
            return status();
        }
        try {
            Path chosen = Path.of(path.strip());
            if (!chosen.isAbsolute() || chosen.toString().length() > 255 || chosen.normalize().equals(folder)) {
                throw new UnusableFolderException();
            }
            if (!Files.isDirectory(chosen)) {
                Files.createDirectory(chosen);
            }
            settings.save(new Setting(SECOND_FOLDER, chosen.toString()));
        } catch (IOException | InvalidPathException e) {
            throw new UnusableFolderException();
        }
        return makeNow();
    }

    private String secondFolder() {
        return settings.findById(SECOND_FOLDER).map(Setting::getValue).orElse(null);
    }

    static String nameOf(LocalDate day) {
        return "my-planner-" + day + ".zip";
    }

    /** The days that have a copy, newest first. Files with other names are not ours. */
    private static List<LocalDate> daysIn(Path folder) throws IOException {
        return filesIn(folder).stream().map(f -> NAME.matcher(f.getFileName().toString())).filter(Matcher::matches)
                .map(m -> LocalDate.parse(m.group(1))).sorted(Comparator.reverseOrder()).toList();
    }

    /** Keeps the newest copies and, for a year, the first one of every month. */
    static void removeOld(Path folder) throws IOException {
        List<LocalDate> days = daysIn(folder);
        Set<LocalDate> kept = new HashSet<>(days.subList(0, Math.min(DAYS_KEPT, days.size())));
        YearMonth oldest = YearMonth.now().minusMonths(MONTHS_KEPT);
        days.stream().filter(d -> YearMonth.from(d).isAfter(oldest))
                .filter(d -> days.stream().noneMatch(other -> other.isBefore(d) && YearMonth.from(other).equals(YearMonth.from(d))))
                .forEach(kept::add);
        for (LocalDate day : days) {
            if (!kept.contains(day)) {
                Files.deleteIfExists(folder.resolve(nameOf(day)));
            }
        }
    }
}
