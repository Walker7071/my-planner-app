package com.planner.backend.reminder;

import com.planner.backend.config.DesktopWindow;
import com.planner.backend.config.Quit;
import jakarta.annotation.PreDestroy;
import java.awt.AWTException;
import java.awt.Dimension;
import java.awt.GraphicsEnvironment;
import java.awt.Image;
import java.awt.MenuItem;
import java.awt.PopupMenu;
import java.awt.SystemTray;
import java.awt.TrayIcon;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import javax.imageio.ImageIO;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/** The icon beside the clock: a sign that the program still runs without a window, a way back to it, and the source of the notifications. */
@Component
@ConditionalOnProperty("planner.desktop")
public class Tray implements Notifier {

    private static final Logger LOG = LoggerFactory.getLogger(Tray.class);
    /** Windows reports one press on the icon as up to three events. */
    private static final Duration ONE_PRESS = Duration.ofSeconds(2);
    /** The longest message that Windows shows. */
    private static final int LONGEST = 255;

    private final Environment environment;
    private final Quit quit;
    private volatile TrayIcon icon;
    private String path = "/";
    private Instant opened = Instant.MIN;

    public Tray(Environment environment, Quit quit) {
        this.environment = environment;
        this.quit = quit;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void show() {
        if (GraphicsEnvironment.isHeadless() || !SystemTray.isSupported()) {
            return;
        }
        MenuItem open = new MenuItem("Open My Planner");
        open.addActionListener(e -> open("/"));
        MenuItem off = new MenuItem("Turn the program off");
        off.addActionListener(e -> quit.soon());
        PopupMenu menu = new PopupMenu();
        menu.add(open);
        menu.add(off);
        try {
            TrayIcon fresh = new TrayIcon(image(), "My Planner", menu);
            fresh.addActionListener(e -> open(path));
            fresh.addMouseListener(new MouseAdapter() {
                @Override
                public void mouseClicked(MouseEvent e) {
                    if (e.getButton() == MouseEvent.BUTTON1) {
                        open("/");
                    }
                }
            });
            SystemTray.getSystemTray().add(fresh);
            icon = fresh;
        } catch (AWTException | IOException e) {
            LOG.warn("No icon beside the clock, so there are no notifications", e);
        }
    }

    /** Holds no lock, because taking the icon away waits for a press on it that is being answered. */
    @PreDestroy
    public void hide() {
        TrayIcon shown = icon;
        icon = null;
        if (shown != null && !isJavaEnding()) {
            SystemTray.getSystemTray().remove(shown);
        }
    }

    /** True when Windows ends the program, for example as the user signs out. Then the icon goes by itself and must not be waited for. */
    private static boolean isJavaEnding() {
        Thread probe = new Thread(() -> { });
        try {
            Runtime.getRuntime().addShutdownHook(probe);
            Runtime.getRuntime().removeShutdownHook(probe);
            return false;
        } catch (IllegalStateException e) {
            return true;
        }
    }

    @Override
    public synchronized void tell(String title, String text, String path) {
        TrayIcon shown = icon;
        if (shown != null) {
            this.path = path;
            shown.displayMessage(title, text.length() > LONGEST ? text.substring(0, LONGEST - 1) + "…" : text, TrayIcon.MessageType.NONE);
        }
    }

    public boolean isShown() {
        return icon != null;
    }

    private synchronized void open(String page) {
        if (opened.plus(ONE_PRESS).isAfter(Instant.now())) {
            return;
        }
        opened = Instant.now();
        path = "/";
        DesktopWindow.open(environment.getRequiredProperty("local.server.port", Integer.class), page);
    }

    /** Scaled here, because the tray itself scales without smoothing. */
    private static Image image() throws IOException {
        Dimension size = SystemTray.getSystemTray().getTrayIconSize();
        double scale = GraphicsEnvironment.getLocalGraphicsEnvironment().getDefaultScreenDevice().getDefaultConfiguration().getDefaultTransform().getScaleX();
        int side = (int) Math.round(Math.max(size.width, size.height) * scale);
        return ImageIO.read(Tray.class.getResource("/tray.png")).getScaledInstance(side, side, Image.SCALE_SMOOTH);
    }
}
