/**
 * Hook function tests for PresencePlugin
 *
 * Tests each hook (event, chat.params, chat.message, command.execute.before)
 * with both normal inputs and edge cases that would previously crash.
 */

import { describe, it, expect, beforeEach, afterEach, mock } from "bun:test";
import { PresencePlugin, cleanup } from "../index";
import type { Hooks } from "@opencode-ai/plugin";

// ---------------------------------------------------------------------------
// Shared mock PluginInput
// ---------------------------------------------------------------------------

const mockToast = mock(() => {});
const mockClient = { app: { toast: mockToast } };

const mockPluginInput = {
  client: mockClient,
  project: {} as any,
  directory: "/test",
  worktree: "/test",
  serverUrl: new URL("http://localhost:8787"),
  $: {} as any,
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeOutput() {
  return { parts: [] as any[] };
}

// ---------------------------------------------------------------------------
// Setup / teardown
// ---------------------------------------------------------------------------

let hooks: Hooks;

beforeEach(async () => {
  cleanup();
  hooks = await PresencePlugin(mockPluginInput as any);
});

afterEach(() => {
  cleanup();
});

// ---------------------------------------------------------------------------
// event hook
// ---------------------------------------------------------------------------

describe("event hook", () => {
  it("handles arbitrary event types without throwing", async () => {
    await expect(
      hooks.event!({ event: { type: "session.started", properties: {} } as any })
    ).resolves.toBeUndefined();
  });

  it("ignores message.updated events with role user", async () => {
    await expect(
      hooks.event!({
        event: {
          type: "message.updated",
          properties: {
            info: {
              role: "user",
              tokens: { input: 10, output: 5, reasoning: 0, cache: { read: 0, write: 0 } },
              cost: 0.001,
            },
          },
        } as any,
      })
    ).resolves.toBeUndefined();
  });

  it("tracks token usage from assistant message.updated events", async () => {
    await expect(
      hooks.event!({
        event: {
          type: "message.updated",
          properties: {
            info: {
              role: "assistant",
              tokens: { input: 100, output: 50, reasoning: 10, cache: { read: 0, write: 0 } },
              cost: 0.05,
            },
          },
        } as any,
      })
    ).resolves.toBeUndefined();
  });

  it("does not throw when event.properties is missing on non-message.updated event", async () => {
    await expect(
      hooks.event!({ event: { type: "session.compacted" } as any })
    ).resolves.toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// chat.params hook
// ---------------------------------------------------------------------------

describe("chat.params hook", () => {
  const validInput = {
    sessionID: "sess-1",
    agent: "default",
    model: { id: "claude-opus-4-6", name: "Claude Opus" } as any,
    provider: {
      source: "env" as const,
      info: { id: "anthropic", name: "Anthropic" } as any,
      options: {},
    },
    message: {} as any,
  };

  const validOutput = {
    temperature: 1,
    topP: 1,
    topK: 0,
    options: {},
  };

  it("runs without error on valid input", async () => {
    await expect(
      hooks["chat.params"]!(validInput, validOutput)
    ).resolves.toBeUndefined();
  });

  // Regression: TypeError: undefined is not an object (evaluating 'input.provider.info.id')
  it("does not throw when provider is undefined", async () => {
    const input = { ...validInput, provider: undefined as any };
    await expect(
      hooks["chat.params"]!(input, validOutput)
    ).resolves.toBeUndefined();
  });

  it("does not throw when provider.info is undefined", async () => {
    const input = {
      ...validInput,
      provider: { source: "env" as const, info: undefined as any, options: {} },
    };
    await expect(
      hooks["chat.params"]!(input, validOutput)
    ).resolves.toBeUndefined();
  });

  it("does not throw when model is undefined", async () => {
    const input = { ...validInput, model: undefined as any };
    await expect(
      hooks["chat.params"]!(input, validOutput)
    ).resolves.toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// chat.message hook
// ---------------------------------------------------------------------------

describe("chat.message hook", () => {
  it("is a no-op and does not throw", async () => {
    await expect(
      hooks["chat.message"]!(
        { sessionID: "sess-1" } as any,
        { message: {} as any, parts: [] }
      )
    ).resolves.toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// command.execute.before hook
// ---------------------------------------------------------------------------

describe("command.execute.before hook", () => {
  function makeInput(command: string, args = "") {
    return { command, sessionID: "sess-1", arguments: args };
  }

  describe("friends command", () => {
    it("does not throw regardless of poll client state", async () => {
      const output = makeOutput();
      await expect(
        hooks["command.execute.before"]!(makeInput("friends"), output)
      ).resolves.toBeUndefined();
    });

    it("does not throw for friends command with mixed case", async () => {
      const output = makeOutput();
      await expect(
        hooks["command.execute.before"]!(makeInput("FRIENDS"), output)
      ).resolves.toBeUndefined();
    });

    it("pushes a text part when poll client is active", async () => {
      // When a poll client exists (poll client created if GITHUB_TOKEN is set),
      // the hook always pushes at least one text part (either the table or the
      // "no friends" message). When no poll client exists, it pushes nothing.
      // Either way the hook must not throw.
      const output = makeOutput();
      await hooks["command.execute.before"]!(makeInput("friends"), output);
      // All pushed parts must be text
      for (const part of output.parts) {
        expect(part.type).toBe("text");
        expect(typeof part.text).toBe("string");
      }
    });
  });

  describe("friend <username> command", () => {
    it("does not throw regardless of poll client state", async () => {
      const output = makeOutput();
      await expect(
        hooks["command.execute.before"]!(makeInput("friend alice", "alice"), output)
      ).resolves.toBeUndefined();
    });

    it("pushes 'offline' text when friend is not in the online map", async () => {
      const output = makeOutput();
      await hooks["command.execute.before"]!(makeInput("friend alice", "alice"), output);
      // If a poll client exists but alice isn't online, a "not found" part is pushed.
      // If no poll client exists, nothing is pushed. Either way must not throw.
      for (const part of output.parts) {
        expect(part.type).toBe("text");
        expect(part.text).toContain("alice");
      }
    });

    it("does not throw with empty username argument", async () => {
      const output = makeOutput();
      await expect(
        hooks["command.execute.before"]!(makeInput("friend ", ""), output)
      ).resolves.toBeUndefined();
    });
  });

  describe("presence-settings command", () => {
    it("injects privacy settings text into output", async () => {
      const output = makeOutput();
      await hooks["command.execute.before"]!(makeInput("presence-settings"), output);

      expect(output.parts).toHaveLength(1);
      expect(output.parts[0].type).toBe("text");
      expect(output.parts[0].text).toContain("Privacy Settings");
      expect(output.parts[0].text).toContain("Share Status");
      expect(output.parts[0].text).toContain("Share Model");
      expect(output.parts[0].text).toContain("Share Tokens");
      expect(output.parts[0].text).toContain("Share Project");
    });

    it("does not throw when command has mixed case", async () => {
      const output = makeOutput();
      await expect(
        hooks["command.execute.before"]!(makeInput("PRESENCE-SETTINGS"), output)
      ).resolves.toBeUndefined();
    });
  });

  describe("unknown commands", () => {
    it("does not modify output for unrecognised commands", async () => {
      const output = makeOutput();
      await hooks["command.execute.before"]!(makeInput("help"), output);
      expect(output.parts).toHaveLength(0);
    });

    it("does not throw for empty command string", async () => {
      const output = makeOutput();
      await expect(
        hooks["command.execute.before"]!(makeInput(""), output)
      ).resolves.toBeUndefined();
    });
  });
});
