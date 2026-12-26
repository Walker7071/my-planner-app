package com.planner.backend.config;

import com.planner.backend.integration.IntegrationException;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Errors reach the frontend as {"code": "..."}; it translates the code. */
@RestControllerAdvice
public class ApiErrors {

    @ExceptionHandler
    ResponseEntity<Map<String, String>> invalid(MethodArgumentNotValidException e) {
        String fields = e.getFieldErrors().stream().map(f -> f.getField()).distinct().collect(Collectors.joining(", "));
        return ResponseEntity.badRequest().body(Map.of("code", "invalid", "detail", fields));
    }

    @ExceptionHandler
    ResponseEntity<Map<String, String>> integration(IntegrationException e) {
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of("code", e.getCode()));
    }
}
