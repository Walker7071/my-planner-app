package com.planner.backend.integration;

/** State of one integration as shown in the settings page. Never contains the credentials themselves. */
public record SyncStatus(boolean configured, boolean connected, String lastSync, String error, SyncReport report) {
}
