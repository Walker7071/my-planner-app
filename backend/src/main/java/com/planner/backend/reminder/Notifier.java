package com.planner.backend.reminder;

/** Shows a message outside the window of the program. */
public interface Notifier {

    /** {@code path} is the page that a press on the message opens. */
    void tell(String title, String text, String path);
}
