package com.planner.backend.config;

import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.stereotype.Component;

/** Turns the program off. */
@Component
public class Quit {

    private final ConfigurableApplicationContext context;

    public Quit(ConfigurableApplicationContext context) {
        this.context = context;
    }

    /** From a thread of its own and after a moment, so that the answer to a request still reaches the window. */
    public void soon() {
        Thread thread = new Thread(this::now, "quit");
        // The thread of a request, which starts it, is a daemon, and this one must live until the end.
        thread.setDaemon(false);
        thread.start();
    }

    private void now() {
        try {
            Thread.sleep(500);
            // Closed here and not left to the exit: while Java ends, the icon beside the clock no longer answers, and the program
            // would wait for it for ever.
            context.close();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } finally {
            System.exit(0);
        }
    }
}
