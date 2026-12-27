package com.planner.backend.backup;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Stream;
import java.util.zip.ZipInputStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** On a real database file, because one in memory cannot be copied. */
@SpringBootTest
@DirtiesContext
class BackupsTests {

    private static final Path DATA = newFolder();

    @Autowired
    Backups backups;
    @Autowired
    JdbcTemplate jdbc;

    private static Path newFolder() {
        try {
            return Files.createTempDirectory("my-planner-backups-test");
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("planner.data-dir", DATA::toString);
        registry.add("spring.datasource.url", () -> "jdbc:h2:file:" + DATA.resolve("planner"));
    }

    private static List<String> filesIn(Path folder) throws IOException {
        try (Stream<Path> files = Files.list(folder)) {
            return files.map(f -> f.getFileName().toString()).sorted().toList();
        }
    }

    @Test
    void copyHoldsTheDataAndGoesToBothFolders(@TempDir Path other) throws Exception {
        jdbc.update("insert into \"settings\" (\"name\", \"value\") values ('weightGoal', '78')");
        String today = Backups.nameOf(LocalDate.now());
        Path second = other.resolve("Planner");

        Backups.Status status = backups.useSecondFolder(second.toString());
        assertThat(status.error()).isNull();
        assertThat(status.newest()).isEqualTo(LocalDate.now());
        assertThat(status.secondFolder()).isEqualTo(second.toString());
        assertThat(filesIn(DATA.resolve("backups"))).containsExactly(today);
        assertThat(filesIn(second)).containsExactly(today);

        // The way the README describes: the file from the zip takes the place of the database.
        Path restored = Files.createDirectory(other.resolve("restored"));
        try (ZipInputStream zip = new ZipInputStream(Files.newInputStream(second.resolve(today)))) {
            assertThat(zip.getNextEntry().getName()).isEqualTo("planner.mv.db");
            Files.copy(zip, restored.resolve("planner.mv.db"));
        }
        try (var db = DriverManager.getConnection("jdbc:h2:file:" + restored.resolve("planner"), "sa", "password");
                var rows = db.createStatement().executeQuery("select \"value\" from \"settings\" where \"name\" = 'weightGoal'")) {
            assertThat(rows.next()).isTrue();
            assertThat(rows.getString(1)).isEqualTo("78");
        }

        // A disk that is not there is reported, and the copy in the data folder is made all the same.
        Files.delete(second.resolve(today));
        Files.delete(second);
        assertThat(backups.makeNow().error()).isEqualTo("folder");
        assertThat(backups.status().newest()).isEqualTo(LocalDate.now());
        assertThat(backups.useSecondFolder(" ").error()).isNull();
        assertThat(backups.status().secondFolder()).isNull();
    }

    @Test
    void foldersThatCannotBeUsedAreRefused(@TempDir Path other) {
        for (String path : List.of("relative", other.resolve("missing").resolve("deeper").toString(), DATA.resolve("backups").toString())) {
            assertThatThrownBy(() -> backups.useSecondFolder(path)).isInstanceOf(Backups.UnusableFolderException.class);
        }
    }

    @Test
    void oldCopiesGoAndTheFirstOfEveryMonthStays(@TempDir Path folder) throws Exception {
        LocalDate today = LocalDate.now();
        for (int i = 0; i < 500; i++) {
            Files.createFile(folder.resolve(Backups.nameOf(today.minusDays(i))));
        }
        Files.createFile(folder.resolve("holiday-photos.zip"));
        Backups.removeOld(folder);
        List<String> left = filesIn(folder);
        assertThat(left).contains("holiday-photos.zip", Backups.nameOf(today), Backups.nameOf(today.minusDays(13)), Backups.nameOf(today.minusMonths(2).withDayOfMonth(1)));
        assertThat(left).doesNotContain(Backups.nameOf(today.minusDays(499)), Backups.nameOf(today.minusMonths(13).withDayOfMonth(1)));
        assertThat(left).hasSizeBetween(1 + 14 + 11, 1 + 14 + 12);
    }
}
