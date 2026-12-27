package com.planner.backend;

import com.planner.backend.backup.Restore;
import com.planner.backend.config.Autostart;
import com.planner.backend.config.DesktopWindow;
import com.planner.backend.config.Restart;
import com.planner.backend.config.RunningPlanner;
import java.io.IOException;
import java.util.List;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class BackendApplication {

	public static void main(String[] args) throws IOException {
		boolean desktop = Boolean.getBoolean("planner.desktop");
		boolean window = desktop && !List.of(args).contains(Autostart.BACKGROUND);
		// The planner keeps running after its window is closed. Clicking the .exe again only opens another window,
		// but an .exe of another version takes the place of the one that is running.
		int port = Integer.parseInt(System.getenv().getOrDefault("PLANNER_PORT", "8765"));
		if (desktop && RunningPlanner.answers(port) && (RunningPlanner.isSameVersion(port) || !RunningPlanner.stop(port))) {
			if (window) {
				DesktopWindow.open(port, "/");
			}
			return;
		}
		Restore.takeOver(RunningPlanner.dataDir());
		Restart.prepare(() -> run(args));
		run(args);
		Restore.finish(RunningPlanner.dataDir());
		if (window) {
			DesktopWindow.open(port, "/");
		}
	}

	private static void run(String... args) {
		SpringApplication application = new SpringApplication(BackendApplication.class);
		// The icon beside the clock needs a screen.
		application.setHeadless(!Boolean.getBoolean("planner.desktop"));
		application.run(args);
	}

}
