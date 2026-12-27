package com.planner.backend.phone;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Objects;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * The private network of the user, https://tailscale.com. Its "serve" passes requests from the user's own devices on to this
 * program, encrypted and with the account they come from, while the program itself goes on listening only on this computer.
 */
@Component
public class Tailscale {

    /** This computer in the network: its address and the account it belongs to. */
    public record Me(String host, String login) {
    }

    /** Why the network cannot be used: "missing", "signedOut", "noHttps" or "failed". */
    public static class ProblemException extends Exception {
        private final String code;

        public ProblemException(String code) {
            super(code);
            this.code = code;
        }

        public String getCode() {
            return code;
        }
    }

    private static final int PATIENCE_SECONDS = 20;

    private final ObjectMapper json = new ObjectMapper();
    private final String program;

    /** {@code program} is the command to use, or empty for the usual place. */
    public Tailscale(@Value("${planner.tailscale:}") String program) {
        // Asked for by name and not looked up in the whole map, where upper and lower case would matter.
        String programs = Objects.requireNonNullElse(System.getenv("ProgramFiles"), "");
        this.program = program.isBlank() ? Path.of(programs, "Tailscale", "tailscale.exe").toString() : program;
    }

    public Me me() throws ProblemException {
        JsonNode status = json.readTree(run("status", "--json", "--peers=false"));
        JsonNode self = status.path("Self");
        if (!"Running".equals(status.path("BackendState").asString(""))) {
            throw new ProblemException("signedOut");
        }
        // Without a certificate the browser of the phone would not keep the planner for the time without a connection.
        if (status.path("CertDomains").isEmpty()) {
            throw new ProblemException("noHttps");
        }
        String login = status.path("User").path(self.path("UserID").asString("")).path("LoginName").asString("");
        String host = self.path("DNSName").asString("").replaceFirst("\\.$", "");
        if (login.isEmpty() || host.isEmpty()) {
            throw new ProblemException("failed");
        }
        return new Me(host, login);
    }

    /** Where requests to the address of this computer go now; null when nowhere. */
    public String target(String host) throws ProblemException {
        JsonNode site = json.readTree(run("serve", "status", "--json")).path("Web").path(host + ":443");
        if (site.isMissingNode()) {
            return null;
        }
        return site.path("Handlers").path("/").path("Proxy").asString("");
    }

    /** Stays in force until it is turned off, also after the computer was started again. */
    public void serve(String target) throws ProblemException {
        run("serve", "--bg", "--https=443", target);
    }

    public void stopServing() throws ProblemException {
        run("serve", "--https=443", "off");
    }

    /** The output of the command line program of Tailscale. */
    String run(String... arguments) throws ProblemException {
        if (!Files.exists(Path.of(program))) {
            throw new ProblemException("missing");
        }
        try {
            Process process = new ProcessBuilder(Stream.concat(Stream.of(program), Stream.of(arguments)).toList())
                    .redirectError(ProcessBuilder.Redirect.DISCARD).start();
            process.getOutputStream().close(); // it must not wait for an answer to a question
            CompletableFuture<String> output = CompletableFuture.supplyAsync(() -> read(process));
            if (!process.waitFor(PATIENCE_SECONDS, TimeUnit.SECONDS)) {
                process.destroyForcibly();
                throw new ProblemException("failed");
            }
            if (process.exitValue() != 0) {
                LoggerFactory.getLogger(Tailscale.class).warn("tailscale {} ended with {}", arguments[0], process.exitValue());
                throw new ProblemException("failed");
            }
            return output.join();
        } catch (IOException e) {
            throw new ProblemException("failed");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ProblemException("failed");
        }
    }

    private static String read(Process process) {
        try {
            return new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
