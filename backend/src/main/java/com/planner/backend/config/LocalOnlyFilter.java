package com.planner.backend.config;

import com.planner.backend.phone.PhoneAccess;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * There is no login, so the API must only answer the app itself. Binding to 127.0.0.1 keeps other computers out;
 * this filter keeps out web pages open in the same browser (cross-site requests and DNS rebinding). The one way in from
 * outside is the phone of the user, about which {@link PhoneAccess} decides.
 */
@Component
public class LocalOnlyFilter extends OncePerRequestFilter {

    private static final Set<String> LOCAL_HOSTS = Set.of("localhost", "127.0.0.1");

    private final PhoneAccess phone;

    public LocalOnlyFilter(PhoneAccess phone) {
        this.phone = phone;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (PhoneAccess.isFromOutside(request) ? phone.lets(request) : isFromHere(request)) {
            chain.doFilter(request, response);
        } else {
            response.sendError(HttpServletResponse.SC_FORBIDDEN);
        }
    }

    private static boolean isFromHere(HttpServletRequest request) {
        String origin = request.getHeader("Origin");
        return LOCAL_HOSTS.contains(request.getServerName()) && (origin == null || isLocal(origin));
    }

    private static boolean isLocal(String origin) {
        try {
            String host = URI.create(origin).getHost();
            return host != null && LOCAL_HOSTS.contains(host);
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}
