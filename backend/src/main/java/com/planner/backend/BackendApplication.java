package com.planner.backend;

import com.planner.backend.config.DesktopWindow;
import com.planner.backend.config.RunningPlanner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class BackendApplication {

	public static void main(String[] args) {
		// The planner keeps running after its window is closed. Clicking the .exe again only opens another window,
		// but an .exe of another version takes the place of the one that is running.
		int port = Integer.parseInt(System.getenv().getOrDefault("PLANNER_PORT", "8765"));
		if (Boolean.getBoolean("planner.desktop") && RunningPlanner.answers(port)
				&& (RunningPlanner.isSameVersion(port) || !RunningPlanner.stop(port))) {
			DesktopWindow.open(port);
			return;
		}
		SpringApplication.run(BackendApplication.class, args);
	}

	@EventListener
	void openWindow(ApplicationReadyEvent event) {
		Environment env = event.getApplicationContext().getEnvironment();
		if (env.getProperty("planner.desktop", Boolean.class, false)) {
			DesktopWindow.open(env.getRequiredProperty("local.server.port", Integer.class));
		}
	}

}
