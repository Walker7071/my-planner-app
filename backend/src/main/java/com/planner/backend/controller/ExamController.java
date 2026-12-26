package com.planner.backend.controller;

import com.planner.backend.model.Exam;
import com.planner.backend.repository.ExamRepository;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/exams")
public class ExamController extends CrudController<Exam> {

    public ExamController(ExamRepository repository) {
        super(repository);
    }
}
