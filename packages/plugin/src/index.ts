import type { Plugin, PluginInput, Hooks } from "@opencode-ai/plugin";
import { tool } from "@opencode-ai/plugin";
import type { PresenceUser } from "@opencode-presence/shared";

// ---------------------------------------------------------------------------
// Hook parameter types — extracted from the Hooks interface so we never
// go out of sync with what OpenCode actually passes, and don't need to
// import @opencode-ai/sdk directly.
// ---------------------------------------------------------------------------
type EventInput    = Parameters<NonNullable<Hooks["event"]>>[0];
type ChatParamsInput  = Parameters<NonNullable<Hooks["chat.params"]>>[0];
type ChatParamsOutput = Parameters<NonNullable<Hooks["chat.params"]>>[1];
type ChatMessageInput  = Parameters<NonNullable<Hooks["chat.message"]>>[0];
type ChatMessageOutput = Parameters<NonNullable<Hooks["chat.message"]>>[1];
type CommandInput  = Parameters<NonNullable<Hooks["command.execute.before"]>>[0];
type CommandOutput = Parameters<NonNullable<Hooks["command.execute.before"]>>[1];
// A single element of the parts array (Part union from @opencode-ai/sdk).
// We push synthetic {type:"text",text:string} objects; the full Part type
// also requires id/sessionID/messageID which only the server can assign,
// so a cast is unavoidable — but scoped to CommandPart, not the wider `any`.
type CommandPart = CommandOutput["parts"][number];
import { getConfig } from "./config.js";
import { PresencePollClient } from "./poll-client.js";
import { UsageCollector } from "./collector.js";
import { PrivacyManager } from "./privacy.js";
import { ToastManager } from "./toasts.js";
import { getGhToken } from "@opencode-presence/shared";
import { checkPrerequisites, createDefaultConfig, getSetupError } from "./setup.js";
import { log } from "./logger.js";

// Global poll client instance
let pollClient: PresencePollClient | null = null;

// Global usage collector instance
let usageCollector: UsageCollector | null = null;

// Global privacy manager instance
let privacyManager: PrivacyManager | null = null;

// Global toast manager instance
let toastManager: ToastManager | null = null;

// Current user state for poll requests
let currentUser: PresenceUser = {
  username: "unknown",
  lastSeen: Date.now(),
};

/**
 * PresencePlugin - Main plugin entry point
 * Implements the Plugin type from @opencode-ai/plugin
 *
 * Provides hooks for:
 * - event: Track IDE events and message updates
 * - chat.params: Capture model information
 * - chat.message: Track chat messages
 * - command.execute.before: Track command execution
 * - tool: Register custom tools
 */
export const PresencePlugin: Plugin = async (input: PluginInput): Promise<Hooks> => {
  const { client, project, directory, worktree, serverUrl, $ } = input;

  // Load configuration
  const config = getConfig();
  log.info(`Initializing with config: ${JSON.stringify(config)}`);

  // Run setup checks asynchronously (non-blocking)
  (async () => {
    try {
      // Create default config if missing
      createDefaultConfig();

      // Check prerequisites
      const setupCheck = checkPrerequisites();

      if (!setupCheck.ready && toastManager) {
        // Show setup guidance for each issue
        for (const issue of setupCheck.issues) {
          toastManager.showSetupGuidance(issue);
        }
      }
    } catch (error) {
      log.error(`Setup check error: ${error instanceof Error ? error.message : String(error)}`);
    }
  })();

  // Initialize usage collector
  usageCollector = new UsageCollector();

  // Initialize privacy manager
  privacyManager = new PrivacyManager();

  // Initialize toast manager
  toastManager = new ToastManager(client);

  // Initialize poll client if enabled
  if (config.enabled && !pollClient) {
    // Get GitHub token for authentication
    const tokenResult = getGhToken();
    if (tokenResult.error) {
      log.warn(`GitHub token error: ${tokenResult.error}`);
    }

    if (!tokenResult.error && tokenResult.token) {
      pollClient = new PresencePollClient();

      // Register event listeners
      pollClient.on("friendOnline", (user) => {
        log.info(`Friend online: ${user.username}`);
        if (toastManager) {
          toastManager.notifyFriendOnline(user.username);
        }
      });

      pollClient.on("friendOffline", (username) => {
        log.info(`Friend offline: ${username}`);
        if (toastManager) {
          toastManager.notifyFriendOffline(username);
        }
      });

      // Start polling (non-blocking)
      pollClient.start(config.serverUrl, tokenResult.token, () => {
        // Build user from latest collector snapshot + privacy filter
        const snapshot = usageCollector ? usageCollector.getSnapshot() : {};
        let user: PresenceUser = {
          ...currentUser,
          lastSeen: Date.now(),
          ...snapshot,
        };
        if (privacyManager) {
          user = privacyManager.filterPresenceData(user);
        }
        return user;
      });
    }
  }

  // Return hooks object
  const hooks: Hooks = {
    /**
     * event hook - Called when IDE events occur
     * Tracks token usage from message.updated events
     */
    event: async ({ event }: EventInput) => {
      log.info(`Event: ${event.type}`);
      if (event.type === "message.updated" && event.properties.info.role === "assistant") {
        const assistantMsg = event.properties.info;
        if (usageCollector) {
          usageCollector.addTokenUsage(assistantMsg.tokens);
          usageCollector.addCost(assistantMsg.cost);
        }
      }
    },

    /**
     * chat.params hook - Capture model information before sending to LLM
     * Extracts provider and model ID for usage tracking
     */
    "chat.params": async (input: ChatParamsInput, _output: ChatParamsOutput) => {
      // Guard with optional chaining: OpenCode may call this before a provider
      // is fully resolved, which contradicts the declared type but does happen.
      const providerID = input.provider?.info?.id;
      const modelID = input.model?.id;
      if (!providerID || !modelID) return;
      log.info(`chat.params called: ${providerID}/${modelID}`);
      if (usageCollector) {
        usageCollector.onModelChange(providerID, modelID);
      }
    },

    /**
     * chat.message hook - Called when a new message is received
     * Stub: Log message info
     */
    "chat.message": async (_input: ChatMessageInput, _output: ChatMessageOutput) => {},

    /**
     * command.execute.before hook - Called before command execution
     * Injects presence data into command context for presence commands
     */
    "command.execute.before": async (input: CommandInput, output: CommandOutput) => {
      const command = input.command.toLowerCase().trim();

      // Check if this is a presence command
      if (command === "friends") {
        // Inject formatted friend list
        if (pollClient) {
          try {
            const onlineFriends = pollClient.getOnlineFriends();

            // Build table rows starting with current user
            let tableRows = "";

            // Add current user at the top if available
            const youParts = ["👤 **you**"];
            if (currentUser.status) youParts.push(currentUser.status);
            if (currentUser.model) youParts.push(currentUser.model.modelID);
            if (currentUser.tokens) youParts.push(`${currentUser.tokens.total} tokens`);
            tableRows += `| ${youParts.join(" | ")} |\n`;

            // Add friends
            const friendRows = onlineFriends.map(f => {
              const parts = [f.username];
              if (f.status) parts.push(f.status);
              if (f.model) parts.push(f.model.modelID);
              if (f.tokens) parts.push(`${f.tokens.total} tokens`);
              return `| ${parts.join(" | ")} |`;
            }).join("\n");

            if (friendRows) tableRows += friendRows;

            if (onlineFriends.length === 0) {
              output.parts.push({
                type: "text",
                text: "**Online Friends**: No friends currently online.",
              } as unknown as CommandPart);
            } else {
              const tableHeader = "| Username | Status | Model | Tokens |\n|----------|--------|-------|--------|\n";
              const totalCount = onlineFriends.length + 1;
              output.parts.push({
                type: "text",
                text: `**Online Friends** (${totalCount}):\n\n${tableHeader}${tableRows}`,
              } as unknown as CommandPart);
            }
          } catch (error) {
            log.error(`Error injecting friends data: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
      } else if (command.startsWith("friend ")) {
        // Extract username from command arguments
        const username = input.arguments.trim();

        if (pollClient && username) {
          try {
            const friend = pollClient.onlineFriends.get(username);

            if (friend) {
              // Format detailed friend information
              const details = [
                `**Username**: ${friend.username}`,
                `**Last Seen**: ${new Date(friend.lastSeen).toLocaleString()}`,
              ];

              if (friend.avatarUrl) {
                details.push(`**Avatar**: ${friend.avatarUrl}`);
              }
              if (friend.status) {
                details.push(`**Status**: ${friend.status}`);
              }
              if (friend.model) {
                details.push(`**Model**: ${friend.model.modelID}`);
                details.push(`**Provider**: ${friend.model.providerID}`);
              }
              if (friend.tokens) {
                details.push(`**Tokens Used**: ${friend.tokens.total}`);
                details.push(`  - Input: ${friend.tokens.input}`);
                details.push(`  - Output: ${friend.tokens.output}`);
              }
              if (friend.projectName) {
                details.push(`**Project**: ${friend.projectName}`);
              }

              output.parts.push({
                type: "text",
                text: details.join("\n"),
              } as unknown as CommandPart);
            } else {
              output.parts.push({
                type: "text",
                text: `**Friend Not Found**: "${username}" is offline or not found.`,
              } as unknown as CommandPart);
            }
          } catch (error) {
            log.error(`Error injecting friend data: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
      } else if (command === "presence-settings") {
        // Inject current privacy settings
        if (privacyManager) {
          try {
            const settings = privacyManager.getSettings();

            const settingsText = [
              "**Privacy Settings**:",
              `- Share Status: ${settings.shareStatus ? "✓" : "✗"}`,
              `- Share Model: ${settings.shareModel ? "✓" : "✗"}`,
              `- Share Tokens: ${settings.shareTokens ? "✓" : "✗"}`,
              `- Share Project: ${settings.shareProjectName ? "✓" : "✗"}`,
            ].join("\n");

            output.parts.push({
              type: "text",
              text: settingsText,
            } as unknown as CommandPart);
          } catch (error) {
            log.error(`Error injecting settings data: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
      }
      // For /status command, no injection (write operation)
      // For other commands, no injection
    },

    /**
     * tool hook - Register custom tools
     */
    tool: {
      friends_online: tool({
        description: "Get the list of friends currently online with their status, model, and token usage",
        args: {
          filter: tool.schema.string().optional().describe("Optional filter for friend names"),
        },
        async execute(args) {
          const setupError = getSetupError();
          if (setupError) {
            return setupError;
          }

          if (!pollClient) {
            return "Server disconnected. Unable to fetch online friends.";
          }

          try {
            const onlineFriends = pollClient.getOnlineFriends();

            // Build result with current user first
            let result = "";

            const youParts = ["👤 you (" + currentUser.username + ")"];
            if (currentUser.status) youParts.push(`status: ${currentUser.status}`);
            if (currentUser.model) youParts.push(`model: ${currentUser.model.modelID}`);
            if (currentUser.tokens) youParts.push(`tokens: ${currentUser.tokens.total}`);
            result += youParts.join(" | ") + "\n\n";

            if (onlineFriends.length === 0) {
              return result.trim();
            }

            // Filter by name if provided
            let filtered = onlineFriends;
            if (args.filter) {
              const filterLower = args.filter.toLowerCase();
              filtered = onlineFriends.filter(f =>
                f.username.toLowerCase().includes(filterLower)
              );
            }

            if (filtered.length === 0) {
              return `No friends matching filter "${args.filter}" are online`;
            }

            // Format friend data for display
            const friendsList = filtered.map(f => {
              const parts = [f.username];
              if (f.status) parts.push(`status: ${f.status}`);
              if (f.model) parts.push(`model: ${f.model.modelID}`);
              if (f.tokens) parts.push(`tokens: ${f.tokens.total}`);
              return `  - ${parts.join(" | ")}`;
            }).join("\n");

            const totalCount = filtered.length + 1;
            return result + `Online friends (${totalCount}):\n${friendsList}`;
          } catch (error) {
            const errorMsg = error instanceof Error ? error.message : String(error);
            return `Error fetching online friends: ${errorMsg}`;
          }
        },
      }),

      set_status: tool({
        description: "Set your presence status message that friends can see",
        args: {
          status: tool.schema.string().describe("Status message to set"),
        },
        async execute(args) {
          const setupError = getSetupError();
          if (setupError) {
            return setupError;
          }

          // Update local user state; next poll will send it
          currentUser = {
            ...currentUser,
            status: args.status,
            lastSeen: Date.now(),
          };
          return `Status updated to: "${args.status}"`;
        },
      }),

      friend_detail: tool({
        description: "Get detailed information about a specific friend",
        args: {
          username: tool.schema.string().describe("Username of the friend"),
        },
        async execute(args) {
          const setupError = getSetupError();
          if (setupError) {
            return setupError;
          }

          if (!pollClient) {
            return `Friend "${args.username}" is offline or server disconnected.`;
          }

          try {
            const friend = pollClient.onlineFriends.get(args.username);

            if (!friend) {
              return `Friend "${args.username}" is offline or not found.`;
            }

            // Format detailed friend information
            const details = [
              `Username: ${friend.username}`,
              `Last seen: ${new Date(friend.lastSeen).toLocaleString()}`,
            ];

            if (friend.avatarUrl) {
              details.push(`Avatar: ${friend.avatarUrl}`);
            }
            if (friend.status) {
              details.push(`Status: ${friend.status}`);
            }
            if (friend.model) {
              details.push(`Model: ${friend.model.modelID}`);
              details.push(`Provider: ${friend.model.providerID}`);
            }
            if (friend.tokens) {
              details.push(`Tokens used: ${friend.tokens.total}`);
              details.push(`  - Input: ${friend.tokens.input}`);
              details.push(`  - Output: ${friend.tokens.output}`);
            }
            if (friend.projectName) {
              details.push(`Project: ${friend.projectName}`);
            }

            return details.join("\n");
          } catch (error) {
            const errorMsg = error instanceof Error ? error.message : String(error);
            return `Error fetching friend details: ${errorMsg}`;
          }
        },
      }),

      update_presence_settings: tool({
        description: "Update your presence privacy settings",
        args: {
          shareStatus: tool.schema.boolean().optional().describe("Share status message"),
          shareModel: tool.schema.boolean().optional().describe("Share current model"),
          shareTokens: tool.schema.boolean().optional().describe("Share token usage"),
          shareProjectName: tool.schema.boolean().optional().describe("Share project name"),
        },
        async execute(args) {
          const setupError = getSetupError();
          if (setupError) {
            return setupError;
          }

          if (!privacyManager) {
            return "Privacy manager not initialized.";
          }

          try {
            // Build update object with only provided fields
            const updates: any = {};
            if (args.shareStatus !== undefined) updates.shareStatus = args.shareStatus;
            if (args.shareModel !== undefined) updates.shareModel = args.shareModel;
            if (args.shareTokens !== undefined) updates.shareTokens = args.shareTokens;
            if (args.shareProjectName !== undefined) updates.shareProjectName = args.shareProjectName;

            if (Object.keys(updates).length === 0) {
              return "No settings provided to update.";
            }

            privacyManager.update(updates);
            const settings = privacyManager.getSettings();

            const summary = [
              "Privacy settings updated:",
              `  - Share status: ${settings.shareStatus}`,
              `  - Share model: ${settings.shareModel}`,
              `  - Share tokens: ${settings.shareTokens}`,
              `  - Share project: ${settings.shareProjectName}`,
            ].join("\n");

            return summary;
          } catch (error) {
            const errorMsg = error instanceof Error ? error.message : String(error);
            return `Error updating settings: ${errorMsg}`;
          }
        },
      }),
    },
  };

  return hooks;
};

/**
 * Cleanup function - called when plugin is unloaded
 */
export function cleanup(): void {
  if (pollClient) {
    pollClient.stop();
    pollClient = null;
  }
  if (usageCollector) {
    usageCollector.reset();
    usageCollector = null;
  }
  if (privacyManager) {
    privacyManager = null;
  }
  if (toastManager) {
    toastManager.cleanup();
    toastManager = null;
  }
}

// Export config functions for testing/management
export { getConfig, updateConfig } from "./config.js";
export type { PresenceConfig } from "./config.js";

// Export poll client for testing
export { PresencePollClient } from "./poll-client.js";

// Export usage collector for testing
export { UsageCollector } from "./collector.js";
export type { TokenUsage, CurrentModel } from "./collector.js";

// Export privacy manager for testing
export { PrivacyManager } from "./privacy.js";

// Export toast manager for testing
export { ToastManager } from "./toasts.js";

// Export setup functions for testing/management
export { checkPrerequisites, createDefaultConfig } from "./setup.js";
export type { SetupCheckResult } from "./setup.js";
