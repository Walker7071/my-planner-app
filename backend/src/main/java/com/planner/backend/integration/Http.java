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

/** Small JSON-over-HTTP client used by the Strava import. */
@Component
public class Http {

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

    private static HttpRequest.Builder request(String url) {
        return HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(30)).header("User-Agent", "MyPlanner/2.1");
    }

    private String send(HttpRequest request) {
        String path = request.uri().getPath();
        try {
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() / 100 != 2) {
                throw IntegrationException.ofStatus(response.statusCode(), path);
            }
            return response.body();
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
