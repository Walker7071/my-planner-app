package com.planner.backend.phone;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * The phone keeps what was changed without a connection and sends it later, and once more when the answer got lost. So every
 * change is noted down with its time: an older one must not undo a newer one, and nothing may be created twice.
 */
@Component
public class Changes {

    /** The phone names each change, so that a second try is known as one. */
    static final String ID = "X-Change-Id";
    /** Milliseconds since the change was made. An age, because the clocks of the phone and the computer may differ. */
    static final String AGE = "X-Change-Age";
    /** The answer to a change that came too late: "older". */
    static final String RESULT = "X-Change-Result";

    private static final Duration KEPT = Duration.ofDays(365);
    private static final String MADE = "made/";

    private final ChangeRepository changes;
    private final HttpServletRequest request;
    private final HttpServletResponse response;

    public Changes(ChangeRepository changes, HttpServletRequest request, HttpServletResponse response) {
        this.changes = changes;
        this.request = request;
        this.response = response;
    }

    /** False when the thing was changed since, or when this very change is in force already. Then it stays as it is. */
    public boolean takes(String thing) {
        String id = request.getHeader(ID);
        Change last = id == null ? null : changes.findById(thing).orElse(null);
        if (last == null) {
            return true;
        }
        if (id.equals(last.getChangeId())) {
            return false;
        }
        boolean older = moment().isBefore(last.getChangedAt());
        if (older) {
            response.setHeader(RESULT, "older");
        }
        return !older;
    }

    /** To be called after the change was stored. */
    public void note(String thing) {
        changes.save(new Change(thing, moment(), request.getHeader(ID), null));
    }

    public void noteMade(String thing, Long itemId) {
        note(thing);
        String id = request.getHeader(ID);
        if (id != null) {
            changes.save(new Change(MADE + id, moment(), id, itemId));
        }
    }

    /** The item that an earlier try of this change has created, or null. */
    public Long made() {
        String id = request.getHeader(ID);
        return id == null ? null : changes.findById(MADE + id).map(Change::getItemId).orElse(null);
    }

    /** When the change of this request was made. */
    public LocalDateTime time() {
        return LocalDateTime.ofInstant(moment(), ZoneId.systemDefault());
    }

    private Instant moment() {
        String age = request.getHeader(AGE);
        return Instant.now().minusMillis(age == null || !age.matches("\\d{1,13}") ? 0 : Long.parseLong(age));
    }

    @EventListener(ApplicationReadyEvent.class)
    void forgetOld() {
        changes.deleteByChangedAtBefore(Instant.now().minus(KEPT));
    }
}
