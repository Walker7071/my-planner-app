package com.planner.backend.controller;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ShutdownController {

    @PostMapping("/api/shutdown")
    public void shutdown() {
        // Odpalamy wyłączanie w osobnym wątku z minimalnym opóźnieniem,
        // aby serwer zdążył odpowiedzieć Reactowi "OK, wyłączam się",
        // zanim fizycznie odetnie sobie zasilanie.
        new Thread(() -> {
            try {
                Thread.sleep(500);
                System.exit(0); // Ta komenda natychmiast ubija proces Javy
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }).start();
    }
}