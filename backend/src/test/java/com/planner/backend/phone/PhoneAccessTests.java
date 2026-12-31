package com.planner.backend.phone;

import static org.assertj.core.api.Assertions.assertThat;

import com.planner.backend.phone.Tailscale.Me;
import com.planner.backend.phone.Tailscale.ProblemException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;

class PhoneAccessTests {

    private static final String HOST = "planner.example.invalid";
    private static final String LOGIN = "student@example.com";
    private static final String STATUS = """
            {"BackendState":"%s","Self":{"DNSName":"%s.","UserID":7},"CertDomains":%s,"User":{"7":{"LoginName":"student@example.com"}}}""";

    @TempDir
    Path folder;

    /** Answers like the program of Tailscale and remembers what it was told to do. */
    static class FakeTailscale extends Tailscale {
        String status = STATUS.formatted("Running", HOST, "[\"" + HOST + "\"]");
        String proxy;
        final List<String> orders = new ArrayList<>();

        FakeTailscale() {
            super("none");
        }

        @Override
        String run(String... arguments) {
            String order = String.join(" ", arguments);
            if (order.startsWith("status")) {
                return status;
            }
            if (order.equals("serve status --json")) {
                return proxy == null ? "{}" : "{\"Web\":{\"" + HOST + ":443\":{\"Handlers\":{\"/\":{\"Proxy\":\"" + proxy + "\"}}}}}";
            }
            orders.add(order);
            proxy = order.endsWith("off") ? null : arguments[arguments.length - 1];
            return "";
        }
    }

    private final FakeTailscale tailscale = new FakeTailscale();

    private PhoneAccess access() throws IOException {
        return new PhoneAccess(folder, tailscale, new MockEnvironment().withProperty("local.server.port", "8765"));
    }

    /** As Tailscale passes it on. */
    private static MockHttpServletRequest request(String method, String path) {
        MockHttpServletRequest request = new MockHttpServletRequest(method, path);
        request.setServletPath(path);
        request.setServerName(HOST);
        request.addHeader("X-Forwarded-For", "100.64.0.7");
        request.addHeader("Tailscale-User-Login", LOGIN);
        return request;
    }

    @Test
    void turnedOnItIsServedAndRememberedAndTurnedOffItIsClosed() throws Exception {
        assertThat(access().status()).extracting(PhoneAccess.Status::on, PhoneAccess.Status::problem).containsExactly(false, null);
        assertThat(access().lets(request("GET", "/"))).isFalse();

        assertThat(access().turnOn().address()).isEqualTo("https://" + HOST);
        assertThat(tailscale.orders).containsExactly("serve --bg --https=443 http://127.0.0.1:8765");
        PhoneAccess nextStart = access();
        assertThat(nextStart.lets(request("GET", "/"))).isTrue();
        assertThat(nextStart.status().lastSeen()).isNotNull();

        assertThat(nextStart.turnOff().on()).isFalse();
        assertThat(tailscale.orders).last().isEqualTo("serve --https=443 off");
        assertThat(nextStart.lets(request("GET", "/"))).isFalse();
        assertThat(Files.exists(folder.resolve("phone.properties"))).isFalse();
    }

    @Test
    void onlyTheOwnerGetsInAndOnlyToTheData() throws Exception {
        PhoneAccess access = access();
        access.turnOn();
        for (String path : List.of("/", "/training", "/assets/index.js", "/api/lists", "/api/tasks", "/api/habits/1/days/2026-12-27", "/api/runs/9", "/api/map/3/7/0")) {
            assertThat(access.lets(request("GET", path))).as(path).isTrue();
        }
        assertThat(access.lets(request("DELETE", "/api/tasks/5"))).isTrue();
        for (String path : List.of("/api/shutdown", "/api/backups/restore", "/api/program", "/api/phone", "/api/integrations/strava", "/api", "/api/", "/")) {
            assertThat(access.lets(request("PUT", path))).as(path).isFalse();
            assertThat(access.lets(request("POST", path))).as(path).isFalse();
        }
        assertThat(access.lets(request("GET", "/api/backup"))).isFalse();

        MockHttpServletRequest guest = request("GET", "/api/lists");
        guest.removeHeader("Tailscale-User-Login");
        assertThat(access.lets(guest)).isFalse();
        guest.addHeader("Tailscale-User-Login", "someone@example.com");
        assertThat(access.lets(guest)).isFalse();

        MockHttpServletRequest website = request("POST", "/api/tasks");
        website.addHeader("Origin", "https://example.com");
        assertThat(access.lets(website)).isFalse();
        website.removeHeader("Origin");
        website.addHeader("Origin", "https://" + HOST);
        assertThat(access.lets(website)).isTrue();
    }

    @Test
    void itSaysWhatIsMissingAndLeavesOtherServicesAlone() throws Exception {
        PhoneAccess access = access();
        tailscale.status = STATUS.formatted("NeedsLogin", "", "null");
        assertThat(access.turnOn()).extracting(PhoneAccess.Status::on, PhoneAccess.Status::problem).containsExactly(false, "signedOut");
        tailscale.status = STATUS.formatted("Running", HOST, "null");
        assertThat(access.turnOn().problem()).isEqualTo("noHttps");
        tailscale.status = STATUS.formatted("Running", HOST, "[\"" + HOST + "\"]");
        tailscale.proxy = "http://127.0.0.1:3000";
        assertThat(access.turnOn()).extracting(PhoneAccess.Status::on, PhoneAccess.Status::problem).containsExactly(false, "taken");
        assertThat(tailscale.orders).isEmpty();
    }

    @Test
    void whatNoLongerFitsIsRepaired() throws Exception {
        PhoneAccess access = access();
        access.turnOn();
        tailscale.proxy = null; // for example after signing out of Tailscale and in again
        assertThat(access.status().on()).isTrue();
        assertThat(tailscale.proxy).isEqualTo("http://127.0.0.1:8765");
    }

    @Test
    void theAccountIsReadFromTheStatus() throws ProblemException {
        assertThat(tailscale.me()).isEqualTo(new Me(HOST, LOGIN));
    }
}
