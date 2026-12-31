package com.planner.backend.controller;

import com.planner.backend.integration.Http;
import com.planner.backend.integration.RunDetails;
import com.planner.backend.integration.StravaService;
import java.net.http.HttpResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/** A single run: its details from Strava and the pictures of the map below its route. */
@RestController
public class RunController {

    private static final int DEEPEST = 19;

    private final StravaService strava;
    private final Http http;
    private final String tiles;

    public RunController(StravaService strava, Http http, @Value("${map.tiles-url}") String tiles) {
        this.strava = strava;
        this.http = http;
        this.tiles = tiles;
    }

    @GetMapping("/api/runs/{stravaId}")
    public RunDetails run(@PathVariable long stravaId) {
        return strava.details(stravaId);
    }

    /**
     * The program fetches the picture instead of the page, so OpenStreetMap does not learn the address under which the phone
     * opens the planner. The browser keeps the pictures for as long as OpenStreetMap says.
     */
    @GetMapping("/api/map/{z}/{x}/{y}")
    public ResponseEntity<byte[]> tile(@PathVariable int z, @PathVariable int x, @PathVariable int y,
                                       @RequestHeader(name = HttpHeaders.IF_NONE_MATCH, required = false) String known) {
        if (z < 0 || z > DEEPEST || x < 0 || y < 0 || x >= 1 << z || y >= 1 << z) {
            return ResponseEntity.notFound().build();
        }
        HttpResponse<byte[]> picture = http.picture(
                tiles.replace("{z}", "" + z).replace("{x}", "" + x).replace("{y}", "" + y), known);
        ResponseEntity.BodyBuilder answer = ResponseEntity.status(picture.statusCode());
        for (String name : new String[] {HttpHeaders.CACHE_CONTROL, HttpHeaders.EXPIRES, HttpHeaders.ETAG}) {
            picture.headers().firstValue(name).ifPresent(value -> answer.header(name, value));
        }
        return picture.statusCode() == 304 ? answer.build() : answer.contentType(MediaType.IMAGE_PNG).body(picture.body());
    }
}
