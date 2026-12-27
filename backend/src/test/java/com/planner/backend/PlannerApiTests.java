package com.planner.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.planner.backend.model.Activity;
import com.planner.backend.repository.ActivityRepository;
import java.time.LocalDate;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
class PlannerApiTests {

    @Autowired
    MockMvc mvc;
    @Autowired
    ActivityRepository activities;

    private ResultActions postJson(String url, String json) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private ResultActions putJson(String url, String json) throws Exception {
        return mvc.perform(put(url).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void completingRepeatingTaskCreatesExactlyOneNextOccurrence() throws Exception {
        LocalDate today = LocalDate.now();
        String task = """
                {"title":"Weekly review","status":"%s","repeat":"%s","dueDate":"%sT18:00:00"}""";
        postJson("/api/tasks", task.formatted("TODO", "WEEKLY", today)).andExpect(status().isCreated());

        putJson("/api/tasks/1", task.formatted("DONE", "WEEKLY", today))
                .andExpect(jsonPath("$.completedAt").isNotEmpty())
                .andExpect(jsonPath("$.repeat").value("NONE"));
        mvc.perform(get("/api/tasks"))
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[1].status").value("TODO"))
                .andExpect(jsonPath("$[1].repeat").value("WEEKLY"))
                .andExpect(jsonPath("$[1].dueDate").value(today.plusWeeks(1) + "T18:00:00"));

        // Reopening and closing the finished copy must not add another one.
        putJson("/api/tasks/1", task.formatted("TODO", "NONE", today)).andExpect(jsonPath("$.completedAt").isEmpty());
        putJson("/api/tasks/1", task.formatted("DONE", "NONE", today));
        mvc.perform(get("/api/tasks")).andExpect(jsonPath("$", hasSize(2)));
    }

    @Test
    void movingOneOccurrenceDoesNotMoveTheRest() throws Exception {
        LocalDate today = LocalDate.now();
        postJson("/api/tasks", """
                {"title":"Weekly review","status":"DONE","repeat":"WEEKLY","durationMin":90,"dueDate":"%sT18:00:00","repeatFrom":"%sT10:00:00"}""".formatted(today, today.minusDays(1)))
                .andExpect(status().isCreated());
        mvc.perform(get("/api/tasks"))
                .andExpect(jsonPath("$[?(@.status == 'TODO')].dueDate").value(today.minusDays(1).plusWeeks(1) + "T10:00:00"))
                .andExpect(jsonPath("$[?(@.status == 'TODO')].durationMin").value(90));

        String session = """
                {"weekday":3,"type":"RUN","title":"Intervals","part":"EVENING","startsOn":"2026-12-28","moves":[%s]}""";
        postJson("/api/training-sessions", session.formatted("{\"date\":\"2026-12-30\",\"toDate\":\"2026-12-31\",\"startsAt\":\"18:30\"}")).andExpect(status().isCreated());
        mvc.perform(get("/api/training-sessions"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].moves[0].toDate").value("2026-12-31"))
                .andExpect(jsonPath("$[0].moves[0].startsAt").value("18:30:00"));
        putJson("/api/training-sessions/1", session.formatted("")).andExpect(jsonPath("$.moves", hasSize(0)));
        postJson("/api/training-sessions", session.formatted("{\"date\":\"2026-12-30\"}")).andExpect(status().isBadRequest());
    }

    @Test
    void editingHabitKeepsItsHistory() throws Exception {
        postJson("/api/habits", "{\"name\":\"Stretching\",\"weeklyTarget\":5}").andExpect(status().isCreated());
        mvc.perform(put("/api/habits/1/days/2026-12-24")).andExpect(jsonPath("$.days", hasSize(1)));
        mvc.perform(put("/api/habits/1/days/2026-12-24")).andExpect(jsonPath("$.days", hasSize(1)));
        putJson("/api/habits/1", "{\"name\":\"Mobility\",\"weeklyTarget\":3,\"days\":[]}")
                .andExpect(jsonPath("$.name").value("Mobility"))
                .andExpect(jsonPath("$.days", hasSize(1)));
        mvc.perform(delete("/api/habits/1/days/2026-12-24")).andExpect(jsonPath("$.days", hasSize(0)));
    }

    @Test
    void savingOnePartOfADayKeepsTheRest() throws Exception {
        String day = "/api/days/2026-12-24";
        putJson(day, "{\"mood\":4}").andExpect(status().isOk());
        putJson(day, "{\"note\":\"Good run\"}").andExpect(jsonPath("$.mood").value(4));
        putJson(day, "{\"mood\":0}").andExpect(jsonPath("$.mood").isEmpty()).andExpect(jsonPath("$.note").value("Good run"));
        putJson(day, "{\"mood\":6}").andExpect(status().isBadRequest());
    }

    @Test
    void workoutKeepsSetOrderAfterEdit() throws Exception {
        String workout = """
                {"date":"2026-12-20","name":"Push","sets":[%s]}""";
        String bench = "{\"exercise\":\"Bench press\",\"weight\":80,\"reps\":5}";
        String dips = "{\"exercise\":\"Dips\",\"weight\":0,\"reps\":12}";
        String json = postJson("/api/workouts", workout.formatted(bench + "," + dips))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        int id = JsonPath.read(json, "$.id");
        putJson("/api/workouts/" + id, workout.formatted(dips + "," + bench + "," + bench)).andExpect(status().isOk());
        mvc.perform(get("/api/workouts"))
                .andExpect(jsonPath("$[0].sets", hasSize(3)))
                .andExpect(jsonPath("$[0].sets[0].exercise").value("Dips"))
                .andExpect(jsonPath("$[0].sets[2].weight").value(80.0));
        mvc.perform(delete("/api/workouts/" + id)).andExpect(status().isNoContent());
        mvc.perform(get("/api/workouts")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void deletingCourseRemovesItsExams() throws Exception {
        String course = """
                {"name":"Algorithms","ects":6,"classes":[{"weekday":1,"startsAt":"08:15","endsAt":"09:45","kind":"LECTURE","weeks":"ODD"}],
                 "grades":[{"title":"Test 1","grade":4.5,"weight":2},{"title":"Project","grade":5,"weight":1}]}""";
        String json = postJson("/api/courses", course).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        int id = JsonPath.read(json, "$.id");
        postJson("/api/exams", "{\"title\":\"Final\",\"kind\":\"EXAM\",\"startsAt\":\"2027-02-01T09:00:00\",\"courseId\":" + id + "}");
        postJson("/api/exams", "{\"title\":\"Other\",\"kind\":\"TEST\",\"startsAt\":\"2027-02-02T09:00:00\"}");
        mvc.perform(get("/api/courses"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].grades", hasSize(2)))
                .andExpect(jsonPath("$[0].classes[0].startsAt").value("08:15:00"));
        mvc.perform(delete("/api/courses/" + id)).andExpect(status().isNoContent());
        mvc.perform(get("/api/exams")).andExpect(jsonPath("$", hasSize(1))).andExpect(jsonPath("$[0].title").value("Other"));
    }

    @Test
    void classesCanHappenOnSingleDates() throws Exception {
        String course = """
                {"name":"Databases","classes":[{"weekday":2,"date":%s,"startsAt":"09:00","endsAt":"10:30","kind":"PROJECT","room":"A1 101","weeks":"ONCE"}],"grades":[]}""";
        postJson("/api/courses", course.formatted("\"2026-10-06\"")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.classes[0].date").value("2026-10-06"))
                .andExpect(jsonPath("$.classes[0].dateGiven").doesNotExist());
        postJson("/api/courses", course.formatted("null")).andExpect(status().isBadRequest());
    }

    @Test
    void plansKeepRangesAndPassTheirNewNameToTheWeek() throws Exception {
        String plan = """
                {"name":"%s","items":[{"exercise":"Romanian deadlift","sets":2,"reps":"8-10","tempo":"3010","rir":"0","restMin":3},{"exercise":"Dead hang","sets":1,"reps":"max"}]}""";
        String session = """
                {"weekday":%d,"type":"%s","title":"Training A","part":%s,"startsOn":"2026-12-28"%s}""";
        postJson("/api/workout-plans", plan.formatted("Training A")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.items[0].reps").value("8-10"))
                .andExpect(jsonPath("$.items[0].restMin").value(3.0))
                .andExpect(jsonPath("$.items[1].tempo").isEmpty());
        postJson("/api/training-sessions", session.formatted(1, "STRENGTH", "\"MORNING\"", "")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.endAfterStart").doesNotExist());
        postJson("/api/training-sessions", session.formatted(2, "RUN", "null", "")).andExpect(status().isCreated());

        putJson("/api/workout-plans/1", plan.formatted("Full body A")).andExpect(status().isOk());
        mvc.perform(get("/api/training-sessions"))
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].title").value("Full body A"))
                .andExpect(jsonPath("$[0].part").value("MORNING"))
                .andExpect(jsonPath("$[1].title").value("Training A"));

        postJson("/api/training-sessions", session.formatted(8, "RUN", "null", "")).andExpect(jsonPath("$.detail").value("weekday"));
        postJson("/api/training-sessions", session.formatted(1, "RUN", "null", ",\"endsOn\":\"2026-12-01\"")).andExpect(status().isBadRequest());
    }

    @Test
    void oneTimeIsLeftOutAndTheRestStays() throws Exception {
        // A daily task goes on to tomorrow, also when it was put on another hour today.
        LocalDate today = LocalDate.now();
        postJson("/api/tasks", """
                {"title":"Stretch","repeat":"DAILY","dueDate":"%sT18:00:00","repeatFrom":"%sT07:00:00"}""".formatted(today, today)).andExpect(status().isCreated());
        mvc.perform(post("/api/tasks/1/skip")).andExpect(status().isOk())
                .andExpect(jsonPath("$.dueDate").value(today.plusDays(1) + "T07:00:00"))
                .andExpect(jsonPath("$.repeatFrom").isEmpty());
        postJson("/api/tasks", "{\"title\":\"Once\"}");
        mvc.perform(post("/api/tasks/2/skip")).andExpect(status().isConflict());

        postJson("/api/training-sessions", """
                {"weekday":3,"type":"RUN","title":"Intervals","startsOn":"2026-12-28","moves":[
                {"date":"2026-12-30","toDate":"2026-12-30","skipped":true},{"date":"2027-01-06","toDate":"2027-01-07","startsAt":"18:30"}]}""")
                .andExpect(status().isCreated());
        mvc.perform(get("/api/training-sessions"))
                .andExpect(jsonPath("$[0].moves[0].skipped").value(true))
                .andExpect(jsonPath("$[0].moves[1].skipped").isEmpty());

        postJson("/api/courses", """
                {"name":"Databases","classes":[{"weekday":1,"startsAt":"08:15","endsAt":"09:45","kind":"LECTURE"}],
                "cancelled":[{"date":"2026-12-28","startsAt":"08:15"}]}""").andExpect(status().isCreated());
        mvc.perform(get("/api/courses")).andExpect(jsonPath("$[0].cancelled[0].date").value("2026-12-28")).andExpect(jsonPath("$[0].classes", hasSize(1)));
    }

    @Test
    void timeOffHasAFirstAndALastDay() throws Exception {
        String off = """
                {"kind":"%s","startsOn":"2027-02-01","endsOn":"%s"}""";
        postJson("/api/time-off", off.formatted("HOLIDAY", "2027-02-01")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.endAfterStart").doesNotExist());
        putJson("/api/time-off/1", off.formatted("ILLNESS", "2027-02-07")).andExpect(jsonPath("$.endsOn").value("2027-02-07"));
        postJson("/api/time-off", off.formatted("HOLIDAY", "2027-01-31")).andExpect(status().isBadRequest());
        postJson("/api/time-off", off.formatted("PARTY", "2027-02-02")).andExpect(jsonPath("$.detail").value("kind"));
        mvc.perform(delete("/api/time-off/1")).andExpect(status().isNoContent());
        mvc.perform(get("/api/time-off")).andExpect(jsonPath("$", hasSize(0)));
    }

    /** Deleting only hides it, so that the next sync does not bring it back; undoing the deletion shows it again. */
    @Test
    void deletedActivityFromStravaCanBeBroughtBack() throws Exception {
        Activity run = new Activity();
        run.setType("RUN");
        run.setStartTime(LocalDateTime.of(2026, 12, 27, 9, 0));
        run.setDurationS(1800);
        run.setStravaId("77");
        long id = activities.save(run).getId();
        String json = mvc.perform(get("/api/activities")).andReturn().getResponse().getContentAsString();
        mvc.perform(delete("/api/activities/" + id)).andExpect(status().isNoContent());
        mvc.perform(get("/api/activities")).andExpect(jsonPath("$", hasSize(0)));
        putJson("/api/activities/" + id, json.substring(1, json.length() - 1)).andExpect(status().isOk());
        mvc.perform(get("/api/activities")).andExpect(jsonPath("$", hasSize(1))).andExpect(jsonPath("$[0].stravaId").value("77"));
    }

    @Test
    void secondMeasurementOnTheSameDayReplacesTheFirst() throws Exception {
        postJson("/api/body", "{\"date\":\"2026-12-20\",\"weight\":81.2}");
        postJson("/api/body", "{\"date\":\"2026-12-20\",\"weight\":80.9}").andExpect(status().isCreated());
        mvc.perform(get("/api/body")).andExpect(jsonPath("$", hasSize(1))).andExpect(jsonPath("$[0].weight").value(80.9));
        postJson("/api/body", "{\"date\":\"2026-12-21\"}").andExpect(jsonPath("$.detail").value("weight"));
    }

    @Test
    void settingsAreMergedAndEmptyValuesRemoved() throws Exception {
        putJson("/api/settings", "{\"weightGoal\":\"78\",\"heightCm\":\"182\"}");
        putJson("/api/settings", "{\"weightGoal\":\"76.5\",\"heightCm\":\"\",\"unknown\":null}")
                .andExpect(jsonPath("$.weightGoal").value("76.5"))
                .andExpect(jsonPath("$.heightCm").doesNotExist());
    }

    @Test
    void heldExercisesAreStoredInSeconds() throws Exception {
        postJson("/api/workouts", """
                {"date":"2027-01-04","name":"Core","sets":[{"exercise":"Plank","weight":0,"reps":0,"seconds":45},{"exercise":"Squat","weight":60,"reps":8}]}""")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.sets[0].seconds").value(45))
                .andExpect(jsonPath("$.sets[1].seconds").isEmpty());
    }

    @Test
    void remindersAreReplacedAsAWholeAndChecked() throws Exception {
        String reminder = """
                [{"at":"2027-01-04T09:30:00","until":"2027-01-04T10:00:00","title":"Lecture","text":"Starts at 10:00","path":"%s"}]""";
        putJson("/api/reminders", reminder.formatted("/calendar?day=2027-01-04")).andExpect(status().isNoContent());
        putJson("/api/reminders", reminder.formatted("https://example.com")).andExpect(status().isBadRequest());
        // Without the icon beside the clock there is nothing to show, and nothing to start with Windows.
        postJson("/api/reminders/test", "").andExpect(status().isNoContent());
        mvc.perform(get("/api/program")).andExpect(jsonPath("$.notifications").value(false)).andExpect(jsonPath("$.autostart").isEmpty());
    }

    @Test
    void aFileThatIsNoBackupIsRefused() throws Exception {
        mvc.perform(post("/api/backups/restore").contentType("application/zip").content("a photo".getBytes()))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("backupFile"));
        postJson("/api/backups/restore", "{\"file\":\"../planner.mv.db\"}").andExpect(status().isBadRequest());
    }

    @Test
    void invalidDataIsRejectedWithTheFieldName() throws Exception {
        postJson("/api/tasks", "{\"title\":\" \"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("title"));
    }

    @Test
    void otherWebsitesCannotUseTheApi() throws Exception {
        mvc.perform(post("/api/shutdown").header("Origin", "https://example.com")).andExpect(status().isForbidden());
        mvc.perform(get("/api/tasks").with(r -> {
            r.setServerName("attacker.example");
            return r;
        })).andExpect(status().isForbidden());
        mvc.perform(get("/api/tasks").header("Origin", "http://localhost:5173")).andExpect(status().isOk());
    }

    /** Tailscale passes on what the sender wrote as the name of the computer, so "localhost" there opens nothing. */
    @Test
    void requestsFromTheNetworkAreNotTakenForLocalOnes() throws Exception {
        mvc.perform(get("/api/lists").header("X-Forwarded-For", "100.64.0.7")).andExpect(status().isForbidden());
        mvc.perform(get("/api/lists").header("Tailscale-User-Login", "someone@example.com")).andExpect(status().isForbidden());
        mvc.perform(get("/api/lists").header("X-Forwarded-Host", "localhost")).andExpect(status().isForbidden());
    }

    private ResultActions fromPhone(MockHttpServletRequestBuilder request, String id, long minutesAgo, String json) throws Exception {
        return mvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(json).header("X-Change-Id", id).header("X-Change-Age", minutesAgo * 60_000));
    }

    @Test
    void aChangeSentTwiceIsMadeOnce() throws Exception {
        String task = "{\"title\":\"Groceries\"}";
        fromPhone(post("/api/tasks"), "a", 60, task).andExpect(status().isCreated()).andExpect(jsonPath("$.id").value(1));
        fromPhone(post("/api/tasks"), "a", 61, task).andExpect(jsonPath("$.id").value(1));
        fromPhone(post("/api/tasks"), "b", 60, task).andExpect(jsonPath("$.id").value(2));
        String daily = "{\"title\":\"Stretch\",\"repeat\":\"DAILY\",\"dueDate\":\"%sT18:00:00\"}".formatted(LocalDate.now());
        postJson("/api/tasks", daily);
        fromPhone(post("/api/tasks/3/skip"), "c", 0, "").andExpect(jsonPath("$.dueDate").value(LocalDate.now().plusDays(1) + "T18:00:00"));
        fromPhone(post("/api/tasks/3/skip"), "c", 0, "").andExpect(jsonPath("$.dueDate").value(LocalDate.now().plusDays(1) + "T18:00:00"));
        mvc.perform(get("/api/tasks")).andExpect(jsonPath("$", hasSize(3)));
    }

    @Test
    void ofTwoChangesTheLaterOneWinsWheneverItArrives() throws Exception {
        postJson("/api/tasks", "{\"title\":\"Written on the computer\"}");
        fromPhone(put("/api/tasks/1"), "a", 30, "{\"title\":\"Older, from the phone\"}")
                .andExpect(header().string("X-Change-Result", "older")).andExpect(jsonPath("$.title").value("Written on the computer"));
        fromPhone(delete("/api/tasks/1"), "b", 30, "").andExpect(status().isNoContent());
        mvc.perform(get("/api/tasks")).andExpect(jsonPath("$", hasSize(1)));
        fromPhone(put("/api/tasks/1"), "c", 0, "{\"title\":\"Newer, from the phone\"}").andExpect(header().doesNotExist("X-Change-Result"))
                .andExpect(jsonPath("$.title").value("Newer, from the phone"));

        // One measurement a day, wherever it was written down.
        postJson("/api/body", "{\"date\":\"2026-12-20\",\"weight\":81.2}");
        fromPhone(post("/api/body"), "d", 30, "{\"date\":\"2026-12-20\",\"weight\":80.1}").andExpect(jsonPath("$.weight").value(81.2));
        fromPhone(post("/api/body"), "e", 0, "{\"date\":\"2026-12-20\",\"weight\":80.9}").andExpect(jsonPath("$.weight").value(80.9));

        // The mood and the note of a day are apart, and so are the settings.
        putJson("/api/days/2026-12-24", "{\"mood\":4}");
        fromPhone(put("/api/days/2026-12-24"), "f", 30, "{\"mood\":1,\"note\":\"From the phone\"}")
                .andExpect(jsonPath("$.mood").value(4)).andExpect(jsonPath("$.note").value("From the phone"));
        putJson("/api/settings", "{\"weightGoal\":\"78\"}");
        fromPhone(put("/api/settings"), "g", 30, "{\"weightGoal\":\"70\",\"height\":\"181\"}")
                .andExpect(jsonPath("$.weightGoal").value("78")).andExpect(jsonPath("$.height").value("181"));
    }

    @Test
    void whatWasDoneWithoutAConnectionKeepsItsTime() throws Exception {
        LocalDateTime before = LocalDateTime.now().minusMinutes(121);
        postJson("/api/tasks", "{\"title\":\"Groceries\"}");
        String json = fromPhone(post("/api/tasks"), "a", 120, "{\"title\":\"Bread\",\"status\":\"DONE\"}").andReturn().getResponse().getContentAsString();
        LocalDateTime done = LocalDateTime.parse(JsonPath.<String>read(json, "$.completedAt"));
        assertThat(done).isBetween(before, before.plusMinutes(2));
    }

    @Test
    void everythingComesAtOnceAndOnlyWhenItChanged() throws Exception {
        postJson("/api/tasks", "{\"title\":\"Groceries\"}");
        String tag = mvc.perform(get("/api/lists")).andExpect(jsonPath("$.tasks", hasSize(1))).andExpect(jsonPath("$['workout-plans']", hasSize(0)))
                .andExpect(jsonPath("$.settings").isMap()).andExpect(jsonPath("$.keys()", hasSize(13))).andReturn().getResponse().getHeader("ETag");
        mvc.perform(get("/api/lists").header("If-None-Match", tag)).andExpect(status().isNotModified());
        postJson("/api/tasks", "{\"title\":\"Bread\"}");
        mvc.perform(get("/api/lists").header("If-None-Match", tag)).andExpect(status().isOk());
    }

    @Test
    void pageAddressesServeTheFrontend() throws Exception {
        mvc.perform(get("/weight")).andExpect(forwardedUrl("/index.html"));
        mvc.perform(get("/api/version")).andExpect(status().isOk());
    }
}
