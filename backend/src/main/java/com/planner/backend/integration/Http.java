package com.planner.backend.integration;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Small HTTP client for Strava and the map. */
@Component
public class Http {

    /** Services want to know which program is asking. */
    private static final String AGENT = "MyPlanner/3";

    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final JsonMapper json;

    public Http(JsonMapper json) {
        this.json = json;
    }

    public JsonNode get(String url, String bearerToken) {
        return parse(send(request(url).header("Authorization", "Bearer " + bearerToken).GET().build()), url);
    }

    public JsonNode postForm(String url, Map<String, String> form) {
        String body = form.entrySet().stream()
                .map(e -> e.getKey() + "=" + URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8))
                .collect(Collectors.joining("&"));
        return parse(send(request(url)
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build()), url);
    }

    /** A picture with its headers, or status 304 when it is still the one with the ETag {@code known}. */
    public HttpResponse<byte[]> picture(String url, String known) {
        HttpRequest.Builder request = request(url);
        if (known != null) {
            request.header("If-None-Match", known);
        }
        return send(request.build(), HttpResponse.BodyHandlers.ofByteArray());
    }

    private static HttpRequest.Builder request(String url) {
        return HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(30)).header("User-Agent", AGENT);
    }

    private String send(HttpRequest request) {
        return send(request, HttpResponse.BodyHandlers.ofString()).body();
    }

    private <T> HttpResponse<T> send(HttpRequest request, HttpResponse.BodyHandler<T> body) {
        String path = request.uri().getPath();
        try {
            HttpResponse<T> response = client.send(request, body);
            if (response.statusCode() / 100 != 2 && response.statusCode() != 304) {
                throw IntegrationException.ofStatus(response.statusCode(), path);
            }
            return response;
        } catch (IOException e) {
            throw new IntegrationException("offline", "No answer from " + path);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IntegrationException("offline", "Interrupted while calling " + path);
        }
    }

    private JsonNode parse(String body, String url) {
        try {
            return body.isBlank() ? json.createArrayNode() : json.readTree(body);
        } catch (JacksonException e) {
            throw new IntegrationException("badResponse", "Not JSON: " + URI.create(url).getPath());
        }
    }
}
