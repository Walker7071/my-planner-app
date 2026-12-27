package com.planner.backend.controller;

import com.planner.backend.model.Course;
import com.planner.backend.repository.CourseRepository;
import com.planner.backend.repository.ExamRepository;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/courses")
public class CourseController extends CrudController<Course> {

    private final ExamRepository exams;

    public CourseController(CourseRepository repository, ExamRepository exams) {
        super(repository);
        this.exams = exams;
    }

    /** Exams of a deleted subject go with it. */
    @Override
    protected void remove(Course course) {
        super.remove(course);
        exams.deleteAll(exams.findByCourseId(course.getId()));
    }
}
