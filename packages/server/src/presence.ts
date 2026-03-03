/**
 * Presence Manager
 * Tracks connected users and manages heartbeats
 */

import type { PresenceUser } from "@opencode-presence/shared";

/**
 * User presence entry
 */
interface PresenceEntry {
  user: PresenceUser;
  lastHeartbeat: number;
}

/**
 * PresenceManager - Core presence state management
 * Handles user upserts and stale cleanup
 */
export class PresenceManager {
  /**
   * Map of username -> presence entry
   */
  users: Map<string, PresenceEntry> = new Map();

  /**
   * Cleanup interval timer ID
   */
  private cleanupInterval: NodeJS.Timeout | null = null;

  /**
   * Constructor - starts cleanup interval
   */
  constructor() {
    this.startCleanupInterval();
  }

  /**
   * Start periodic cleanup of stale connections
   * Removes users with lastHeartbeat > 120 seconds old
   * Runs every 60 seconds
   */
  private startCleanupInterval(): void {
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      const staleThreshold = 120 * 1000; // 120 seconds

      for (const [username, entry] of this.users.entries()) {
        if (now - entry.lastHeartbeat > staleThreshold) {
          console.log(`Removing stale user ${username}`);
          this.users.delete(username);
        }
      }
    }, 60 * 1000);
  }

  /**
   * Stop cleanup interval (for cleanup/shutdown)
   */
  stopCleanupInterval(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Add or update a user's presence
   */
  upsertUser(username: string, user: PresenceUser): void {
    this.users.set(username, {
      user: { ...user, username },
      lastHeartbeat: Date.now(),
    });
  }

  /**
   * Get list of online users filtered to a friend list
   * Returns only users whose username is in the friendList
   */
  getOnlineUsers(friendList: string[]): PresenceUser[] {
    const friendSet = new Set(friendList);
    const onlineUsers: PresenceUser[] = [];

    for (const [username, entry] of this.users.entries()) {
      if (friendSet.has(username)) {
        onlineUsers.push(entry.user);
      }
    }

    return onlineUsers;
  }
}

/**
 * Global presence manager instance
 */
export const presenceManager = new PresenceManager();
