package com.planner.backend.controller;

import com.planner.backend.integration.IntegrationException;
import com.planner.backend.integration.StravaService;
import com.planner.backend.integration.SyncReport;
import com.planner.backend.integration.SyncStatus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.net.URI;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/integrations")
public class IntegrationController {

    public record StravaApp(@NotBlank String clientId, @NotBlank String clientSecret) {
    }

    private final StravaService strava;

    public IntegrationController(StravaService strava) {
        this.strava = strava;
    }

    @GetMapping
    public Map<String, SyncStatus> status() {
        return Map.of("strava", strava.status());
    }

    @PutMapping("/strava")
    public SyncStatus configureStrava(@Valid @RequestBody StravaApp app) {
        strava.configure(app.clientId(), app.clientSecret());
        return strava.status();
    }

    /** Sends the browser to Strava's consent screen; Strava sends it back to the callback below. */
    @GetMapping("/strava/authorize")
    public ResponseEntity<Void> authorizeStrava(HttpServletRequest request) {
        String callback = "http://" + request.getServerName() + ":" + request.getServerPort() + "/api/integrations/strava/callback";
        return redirect(strava.authorizeUrl(callback));
    }

    @GetMapping("/strava/callback")
    public ResponseEntity<Void> stravaCallback(@RequestParam(required = false) String code,
                                               @RequestParam(required = false) String state) {
        if (code == null) {
            return redirect("/settings?strava=denied");
        }
        try {
            strava.finishAuthorization(code, state);
            return redirect("/settings?strava=connected");
        } catch (IntegrationException e) {
            return redirect("/settings?strava=" + e.getCode());
        }
    }

    @PostMapping("/strava/sync")
    public SyncReport syncStrava(@RequestParam(required = false) @Min(1) @Max(1100) Integer days) {
        return strava.sync(days);
    }

    @DeleteMapping("/strava")
    public void disconnectStrava() {
        strava.disconnect();
    }

    private static ResponseEntity<Void> redirect(String location) {
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(location)).build();
    }
}
