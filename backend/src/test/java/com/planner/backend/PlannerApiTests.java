package com.planner.backend;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
class PlannerApiTests {

    @Autowired
    MockMvc mvc;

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
    void editingHabitKeepsItsHistory() throws Exception {
        postJson("/api/habits", "{\"name\":\"Stretching\",\"weeklyTarget\":5}").andExpect(status().isCreated());
        mvc.perform(post("/api/habits/1/days/2026-12-24")).andExpect(jsonPath("$.days", hasSize(1)));
        putJson("/api/habits/1", "{\"name\":\"Mobility\",\"weeklyTarget\":3,\"days\":[]}")
                .andExpect(jsonPath("$.name").value("Mobility"))
                .andExpect(jsonPath("$.days", hasSize(1)));
        mvc.perform(post("/api/habits/1/days/2026-12-24")).andExpect(jsonPath("$.days", hasSize(0)));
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
                {"name":"Data Mining","classes":[{"weekday":2,"date":%s,"startsAt":"09:45","endsAt":"11:15","kind":"PROJECT","room":"C2 429","weeks":"ONCE"}],"grades":[]}""";
        postJson("/api/courses", course.formatted("\"2026-10-06\"")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.classes[0].date").value("2026-10-06"))
                .andExpect(jsonPath("$.classes[0].dateGiven").doesNotExist());
        postJson("/api/courses", course.formatted("null")).andExpect(status().isBadRequest());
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

    @Test
    void pageAddressesServeTheFrontend() throws Exception {
        mvc.perform(get("/weight")).andExpect(forwardedUrl("/index.html"));
        mvc.perform(get("/api/version")).andExpect(status().isOk());
    }
}
