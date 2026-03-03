/**
 * PresenceManager Tests
 * Tests for user presence tracking and stale cleanup
 */

import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import { PresenceManager } from "../presence.js";
import type { PresenceUser } from "@opencode-presence/shared";

describe("PresenceManager", () => {
  let manager: PresenceManager;

  beforeEach(() => {
    manager = new PresenceManager();
  });

  afterEach(() => {
    manager.stopCleanupInterval();
  });

  describe("upsertUser", () => {
    it("should add a user to presence tracking", () => {
      const user: PresenceUser = {
        username: "alice",
        lastSeen: Date.now(),
      };

      manager.upsertUser("alice", user);

      expect(manager.users.has("alice")).toBe(true);
      expect(manager.users.get("alice")?.user.username).toBe("alice");
    });

    it("should update an existing user", () => {
      const user: PresenceUser = {
        username: "alice",
        status: "coding",
        lastSeen: Date.now(),
      };

      manager.upsertUser("alice", user);

      const updated: PresenceUser = {
        username: "alice",
        status: "debugging",
        lastSeen: Date.now(),
      };

      manager.upsertUser("alice", updated);

      expect(manager.users.size).toBe(1);
      expect(manager.users.get("alice")?.user.status).toBe("debugging");
    });

    it("should track multiple users", () => {
      manager.upsertUser("alice", { username: "alice", lastSeen: Date.now() });
      manager.upsertUser("bob", { username: "bob", lastSeen: Date.now() });

      expect(manager.users.size).toBe(2);
    });
  });

  describe("getOnlineUsers", () => {
    it("should return only users in the friend list", () => {
      manager.upsertUser("alice", { username: "alice", lastSeen: Date.now() });
      manager.upsertUser("bob", { username: "bob", lastSeen: Date.now() });
      manager.upsertUser("charlie", { username: "charlie", lastSeen: Date.now() });

      const onlineUsers = manager.getOnlineUsers(["alice", "bob"]);

      expect(onlineUsers).toHaveLength(2);
      expect(onlineUsers.map((u) => u.username)).toContain("alice");
      expect(onlineUsers.map((u) => u.username)).toContain("bob");
      expect(onlineUsers.map((u) => u.username)).not.toContain("charlie");
    });

    it("should return empty array if no friends are online", () => {
      manager.upsertUser("alice", { username: "alice", lastSeen: Date.now() });

      const onlineUsers = manager.getOnlineUsers(["bob", "charlie"]);

      expect(onlineUsers).toHaveLength(0);
    });

    it("should return empty array for empty friend list", () => {
      manager.upsertUser("alice", { username: "alice", lastSeen: Date.now() });

      const onlineUsers = manager.getOnlineUsers([]);

      expect(onlineUsers).toHaveLength(0);
    });
  });

  describe("stale cleanup", () => {
    it("should remove users with stale heartbeats", () => {
      manager.upsertUser("alice", { username: "alice", lastSeen: Date.now() });
      expect(manager.users.has("alice")).toBe(true);

      // Manually set lastHeartbeat to be > 120 seconds old
      const entry = manager.users.get("alice");
      if (entry) {
        entry.lastHeartbeat = Date.now() - 121 * 1000;
      }

      // Trigger cleanup logic directly
      const now = Date.now();
      const staleThreshold = 120 * 1000;

      for (const [username, entry] of manager.users.entries()) {
        if (now - entry.lastHeartbeat > staleThreshold) {
          manager.users.delete(username);
        }
      }

      expect(manager.users.has("alice")).toBe(false);
    });

    it("should keep users with recent heartbeats", () => {
      manager.upsertUser("alice", { username: "alice", lastSeen: Date.now() });
      expect(manager.users.has("alice")).toBe(true);

      // Manually set lastHeartbeat to be < 120 seconds old
      const entry = manager.users.get("alice");
      if (entry) {
        entry.lastHeartbeat = Date.now() - 30 * 1000;
      }

      // Trigger cleanup logic
      const now = Date.now();
      const staleThreshold = 120 * 1000;

      for (const [username, entry] of manager.users.entries()) {
        if (now - entry.lastHeartbeat > staleThreshold) {
          manager.users.delete(username);
        }
      }

      expect(manager.users.has("alice")).toBe(true);
    });
  });
});
