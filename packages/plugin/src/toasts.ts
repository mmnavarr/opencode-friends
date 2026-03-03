/**
 * ToastManager - Manages toast notifications for friend online/offline events
 *
 * Features:
 * - Debounces multiple friend events within 3-second window
 * - Batches multiple friends into single toast
 * - Shows only username (respects privacy)
 * - Uses client.app.toast() for notifications
 */

import { log } from "./logger.js";

interface PendingEvent {
  username: string;
  type: "online" | "offline";
}

export class ToastManager {
  private pendingEvents: Map<string, PendingEvent> = new Map();
  private debounceTimer: NodeJS.Timeout | null = null;
  private debounceDelay: number = 3000; // 3 seconds
  private toastConfig = {
    variant: "info" as const,
    duration: 5000, // 5 seconds
  };

  constructor(private client: any) {}

  /**
   * Notify that a friend is now online
   * Debounced: batches multiple friends within 3 seconds
   */
  public notifyFriendOnline(username: string): void {
    this.addPendingEvent(username, "online");
  }

  /**
   * Notify that a friend went offline
   * Debounced: batches multiple friends within 3 seconds
   */
  public notifyFriendOffline(username: string): void {
    this.addPendingEvent(username, "offline");
  }

  /**
   * Add event to pending queue and schedule flush
   */
  private addPendingEvent(username: string, type: "online" | "offline"): void {
    // Add or update pending event
    this.pendingEvents.set(username, { username, type });

    // Clear existing timer
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    // Schedule flush after debounce delay
    this.debounceTimer = setTimeout(() => {
      this.flushPendingEvents();
    }, this.debounceDelay);
  }

  /**
   * Flush all pending events and show toast
   */
  private flushPendingEvents(): void {
    if (this.pendingEvents.size === 0) {
      return;
    }

    // Group events by type
    const onlineUsers: string[] = [];
    const offlineUsers: string[] = [];

    for (const event of this.pendingEvents.values()) {
      if (event.type === "online") {
        onlineUsers.push(event.username);
      } else {
        offlineUsers.push(event.username);
      }
    }

    // Show toast for online users
    if (onlineUsers.length > 0) {
      const message = this.formatOnlineMessage(onlineUsers);
      this.showToast(message);
    }

    // Show toast for offline users
    if (offlineUsers.length > 0) {
      const message = this.formatOfflineMessage(offlineUsers);
      this.showToast(message);
    }

    // Clear pending events
    this.pendingEvents.clear();
    this.debounceTimer = null;
  }

  /**
   * Format online notification message
   */
  private formatOnlineMessage(usernames: string[]): string {
    if (usernames.length === 1) {
      return `🟢 ${usernames[0]} is now online`;
    }
    return `🟢 ${usernames.length} friends are now online: ${usernames.join(", ")}`;
  }

  /**
   * Format offline notification message
   */
  private formatOfflineMessage(usernames: string[]): string {
    if (usernames.length === 1) {
      return `⚪ ${usernames[0]} went offline`;
    }
    return `⚪ ${usernames.length} friends went offline: ${usernames.join(", ")}`;
  }

  /**
   * Show toast notification
   */
  private showToast(message: string): void {
    log.info(`Showing toast: ${message}`);
    try {
      this.client.app.toast(message, this.toastConfig);
    } catch (error) {
      log.error(`Error showing toast: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Show setup guidance toast for missing prerequisites
   */
  public showSetupGuidance(issue: string): void {
    const message = `⚠️ Setup: ${issue}`;
    log.info(`Setup guidance: ${message}`);
    try {
      this.client.app.toast(message, {
        variant: "warning" as const,
        duration: 8000, // Longer duration for setup messages
      });
    } catch (error) {
      log.error(`Error showing setup toast: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Cleanup - flush any pending events
   */
  public cleanup(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    // Flush any remaining events
    if (this.pendingEvents.size > 0) {
      this.flushPendingEvents();
    }
  }
}
