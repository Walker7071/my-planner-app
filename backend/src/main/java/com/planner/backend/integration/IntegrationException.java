package com.planner.backend.integration;

import lombok.Getter;

/** A failed call to an outside service. The code is one of: unauthorized, forbidden, missing, rateLimit, offline, badResponse. */
@Getter
public class IntegrationException extends RuntimeException {

    private final String code;

    public IntegrationException(String code, String message) {
        super(message);
        this.code = code;
    }

    static IntegrationException ofStatus(int status, String path) {
        String code = switch (status) {
            case 400, 401 -> "unauthorized";
            case 402, 403 -> "forbidden";
            case 404 -> "missing";
            case 429 -> "rateLimit";
            default -> "badResponse";
        };
        return new IntegrationException(code, "HTTP " + status + " from " + path);
    }
}
