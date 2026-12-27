package com.planner.backend.backup;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.DirectoryNotEmptyException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipException;
import java.util.zip.ZipInputStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Puts the data of a backup back. The database cannot be changed for another one while it is open, so a copy is first checked and
 * laid ready here, and the program takes it over the next time it starts, right after this one or, if that goes wrong, later.
 */
@Component
public class Restore {

    /** The file is not a zip with a database of this program. */
    public static class NotABackupException extends Exception {
    }

    private static final String DATABASE = "planner.mv.db";
    private static final String PREVIOUS = "previous.mv.db";

    private final Path folder;
    private final String user;
    private final String password;

    public Restore(@Value("${planner.data-dir}") Path dataDir, @Value("${spring.datasource.username}") String user, @Value("${spring.datasource.password}") String password) {
        this.folder = folderIn(dataDir.toAbsolutePath());
        this.user = user;
        this.password = password;
    }

    public synchronized void prepare(InputStream backup) throws IOException, NotABackupException {
        Path checked = folder.resolve("checked");
        Path database = checked.resolve(DATABASE);
        Files.createDirectories(checked);
        try {
            unpack(backup, database);
            check(checked.resolve("planner"));
            Files.move(database, folder.resolve(DATABASE), StandardCopyOption.REPLACE_EXISTING);
        } finally {
            Files.deleteIfExists(database);
            Files.deleteIfExists(checked);
        }
    }

    private static void unpack(InputStream backup, Path to) throws IOException, NotABackupException {
        try (ZipInputStream zip = new ZipInputStream(backup)) {
            for (ZipEntry entry = zip.getNextEntry(); entry != null; entry = zip.getNextEntry()) {
                if (entry.getName().equals(DATABASE)) {
                    Files.copy(zip, to, StandardCopyOption.REPLACE_EXISTING);
                    return;
                }
            }
        } catch (ZipException e) {
            throw new NotABackupException();
        }
        throw new NotABackupException();
    }

    private void check(Path database) throws NotABackupException {
        String url = "jdbc:h2:file:" + database + ";IFEXISTS=TRUE;ACCESS_MODE_DATA=r;TRACE_LEVEL_FILE=0";
        try (Connection connection = DriverManager.getConnection(url, user, password); Statement statement = connection.createStatement()) {
            try {
                for (String table : List.of("tasks", "settings")) {
                    statement.executeQuery("select count(*) from \"" + table + "\"").close();
                }
            } finally {
                // A database of the program is told to stay open without connections, and the copy remembers that too.
                statement.execute("SHUTDOWN");
            }
        } catch (SQLException e) {
            throw new NotABackupException();
        }
    }

    /** Before the database is opened: a backup laid ready becomes the database, and the present one is kept until that has worked. */
    public static void takeOver(Path dataDir) throws IOException {
        Path ready = folderIn(dataDir).resolve(DATABASE);
        if (!Files.exists(ready)) {
            return;
        }
        Path present = dataDir.resolve(DATABASE);
        if (Files.exists(present)) {
            Files.move(present, folderIn(dataDir).resolve(PREVIOUS), StandardCopyOption.REPLACE_EXISTING);
        }
        Files.move(ready, present);
    }

    /** The program runs with the restored data. */
    public static void finish(Path dataDir) throws IOException {
        Files.deleteIfExists(folderIn(dataDir).resolve(PREVIOUS));
        try {
            Files.deleteIfExists(folderIn(dataDir));
        } catch (DirectoryNotEmptyException e) {
            // Another backup is being laid ready.
        }
    }

    /** The program did not start with the restored data, so the previous database returns. */
    public static void undo(Path dataDir) throws IOException {
        Path previous = folderIn(dataDir).resolve(PREVIOUS);
        if (Files.exists(previous)) {
            Files.move(previous, dataDir.resolve(DATABASE), StandardCopyOption.REPLACE_EXISTING);
        }
        finish(dataDir);
    }

    private static Path folderIn(Path dataDir) {
        return dataDir.resolve("restore");
    }
}
