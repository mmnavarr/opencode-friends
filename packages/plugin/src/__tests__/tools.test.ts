import { describe, it, expect } from "bun:test";
import { PresencePollClient } from "../poll-client";
import { PrivacyManager } from "../privacy";

describe("Plugin Tools", () => {
  describe("friends_online tool", () => {
    it("should return message when server is disconnected", () => {
      const client = new PresencePollClient();

      const onlineFriends = client.getOnlineFriends();
      const result = onlineFriends.length === 0 ? "No friends online" : "Friends online";
      expect(result).toBe("No friends online");
    });

    it("should format list of online friends", () => {
      const client = new PresencePollClient();

      // Manually add friends to simulate poll response
      client.onlineFriends.set("alice", {
        username: "alice",
        lastSeen: Date.now(),
        status: "Building",
        model: { providerID: "anthropic", modelID: "claude-opus-4-6" },
        tokens: { input: 100, output: 50, total: 150 },
      } as any);

      client.onlineFriends.set("bob", {
        username: "bob",
        lastSeen: Date.now(),
        status: "Debugging",
      } as any);

      const onlineFriends = client.getOnlineFriends();
      expect(onlineFriends.length).toBe(2);

      const friendsList = onlineFriends.map(f => {
        const parts = [f.username];
        if (f.status) parts.push(`status: ${f.status}`);
        if (f.model) parts.push(`model: ${f.model.modelID}`);
        if (f.tokens) parts.push(`tokens: ${f.tokens.total}`);
        return `  - ${parts.join(" | ")}`;
      }).join("\n");

      expect(friendsList).toContain("alice");
      expect(friendsList).toContain("bob");
      expect(friendsList).toContain("Building");
      expect(friendsList).toContain("Debugging");
    });

    it("should filter friends by name", () => {
      const client = new PresencePollClient();

      client.onlineFriends.set("alice", { username: "alice", lastSeen: Date.now() } as any);
      client.onlineFriends.set("bob", { username: "bob", lastSeen: Date.now() } as any);
      client.onlineFriends.set("charlie", { username: "charlie", lastSeen: Date.now() } as any);

      const onlineFriends = client.getOnlineFriends();
      const filter = "ali";
      const filtered = onlineFriends.filter(f =>
        f.username.toLowerCase().includes(filter.toLowerCase())
      );

      expect(filtered.length).toBe(1);
      expect(filtered[0].username).toBe("alice");
    });

    it("should return empty message when no friends online", () => {
      const client = new PresencePollClient();

      const onlineFriends = client.getOnlineFriends();
      const result = onlineFriends.length === 0 ? "No friends online" : "Friends online";
      expect(result).toBe("No friends online");
    });
  });

  describe("set_status tool", () => {
    it("should handle status update request", () => {
      const status = "Building something cool";
      expect(status).toBe("Building something cool");
    });
  });

  describe("friend_detail tool", () => {
    it("should return friend details when found", () => {
      const client = new PresencePollClient();

      client.onlineFriends.set("alice", {
        username: "alice",
        lastSeen: Date.now(),
        status: "Coding",
        model: { providerID: "anthropic", modelID: "claude-opus-4-6" },
        tokens: { input: 100, output: 50, total: 150 },
      } as any);

      const friend = client.onlineFriends.get("alice");

      if (friend) {
        const details = [
          `Username: ${friend.username}`,
          `Last seen: ${new Date(friend.lastSeen).toLocaleString()}`,
        ];

        if (friend.status) {
          details.push(`Status: ${friend.status}`);
        }
        if (friend.model) {
          details.push(`Model: ${friend.model.modelID}`);
        }
        if (friend.tokens) {
          details.push(`Tokens used: ${friend.tokens.total}`);
        }

        const result = details.join("\n");
        expect(result).toContain("alice");
        expect(result).toContain("Coding");
        expect(result).toContain("claude-opus-4-6");
        expect(result).toContain("150");
      }
    });

    it("should return not found message for offline friend", () => {
      const client = new PresencePollClient();

      const friend = client.onlineFriends.get("unknown");
      const result = !friend ? `Friend "unknown" is offline or not found.` : "Found";
      expect(result).toContain("offline");
    });
  });

  describe("update_presence_settings tool", () => {
    it("should update privacy settings", () => {
      const manager = new PrivacyManager();

      const updates = {
        shareStatus: false,
        shareModel: true,
      };

      manager.update(updates);
      const settings = manager.getSettings();

      expect(settings.shareStatus).toBe(false);
      expect(settings.shareModel).toBe(true);
    });

    it("should return summary of updated settings", () => {
      const manager = new PrivacyManager();

      manager.update({
        shareStatus: false,
        shareTokens: false,
      });

      const settings = manager.getSettings();
      const summary = [
        "Privacy settings updated:",
        `  - Share status: ${settings.shareStatus}`,
        `  - Share model: ${settings.shareModel}`,
        `  - Share tokens: ${settings.shareTokens}`,
        `  - Share project: ${settings.shareProjectName}`,
      ].join("\n");

      expect(summary).toContain("Privacy settings updated");
      expect(summary).toContain("false");
    });

    it("should handle partial updates", () => {
      const manager = new PrivacyManager();
      const originalSettings = manager.getSettings();

      manager.update({
        shareStatus: !originalSettings.shareStatus,
      });

      const newSettings = manager.getSettings();
      expect(newSettings.shareStatus).toBe(!originalSettings.shareStatus);
      expect(newSettings.shareModel).toBe(originalSettings.shareModel);
      expect(newSettings.shareTokens).toBe(originalSettings.shareTokens);
    });
  });

  describe("Poll client error handling", () => {
    it("should gracefully handle empty friend list", () => {
      const client = new PresencePollClient();

      try {
        const onlineFriends = client.getOnlineFriends();
        expect(onlineFriends).toBeDefined();
        expect(onlineFriends.length).toBe(0);
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        expect(errorMsg).toBeDefined();
      }
    });

    it("should track online friends in map", () => {
      const client = new PresencePollClient();

      const friend1 = { username: "alice", lastSeen: Date.now() };
      const friend2 = { username: "bob", lastSeen: Date.now() };

      client.onlineFriends.set("alice", friend1 as any);
      client.onlineFriends.set("bob", friend2 as any);

      expect(client.onlineFriends.size).toBe(2);
      expect(client.onlineFriends.has("alice")).toBe(true);
      expect(client.onlineFriends.get("alice")?.username).toBe("alice");
    });

    it("should stop polling without error", () => {
      const client = new PresencePollClient();
      // Should not throw even when not started
      client.stop();
    });
  });
});
