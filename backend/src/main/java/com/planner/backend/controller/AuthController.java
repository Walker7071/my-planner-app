package com.planner.backend.controller;

import com.planner.backend.model.User;
import com.planner.backend.repository.UserRepository;
import com.planner.backend.security.JwtService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;

    public AuthController(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthenticationManager authenticationManager) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.authenticationManager = authenticationManager;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@RequestBody AuthRequest request) {
        // 1. Sprawdzamy, czy taki login jest już w bazie
        if (userRepository.findByUsername(request.username()).isPresent()) {
            return ResponseEntity.badRequest().build(); // Zwracamy błąd 400 (Bad Request)
        }

        // 2. Tworzymy nowego użytkownika
        User user = new User();
        user.setUsername(request.username());
        // ZŁOTA ZASADA: Nigdy nie zapisujemy haseł czystym tekstem! Szyfrujemy je.
        user.setPassword(passwordEncoder.encode(request.password()));

        userRepository.save(user);

        // 3. Generujemy token JWT dla nowo zarejestrowanego użytkownika
        String jwtToken = jwtService.generateToken(user);
        return ResponseEntity.ok(new AuthResponse(jwtToken));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody AuthRequest request) {
        // 1. Spring Security sprawdza, czy login i hasło się zgadzają z bazą (w tym rozszyfrowuje hasło)
        // Jeśli hasło będzie błędne, ta metoda automatycznie rzuci wyjątek i zwróci błąd 403.
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.username(), request.password())
        );

        // 2. Pobieramy użytkownika z bazy, generujemy mu świeży token i odsyłamy do Reacta
        User user = userRepository.findByUsername(request.username()).orElseThrow();
        String jwtToken = jwtService.generateToken(user);

        return ResponseEntity.ok(new AuthResponse(jwtToken));
    }

    // --- STRUKTURY DANYCH DLA JSON-a (DTO) ---
    // Record to skrócony sposób zapisu klasy, idealny do przesyłania danych.

    public record AuthRequest(String username, String password) {}
    public record AuthResponse(String token) {}
}