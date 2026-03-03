import { PrivacySettings } from "@opencode-presence/shared";
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { log } from "./logger.js";
import { homedir } from "os";
import { join } from "path";

/**
 * Plugin configuration type
 */
export interface PresenceConfig {
  serverUrl: string;
  enabled: boolean;
  privacy: PrivacySettings;
}

/**
 * Default privacy settings
 */
const DEFAULT_PRIVACY: PrivacySettings = {
  shareStatus: true,
  shareModel: true,
  shareTokens: true,
  shareProjectName: false,
};

/**
 * Default configuration
 */
const DEFAULT_CONFIG: PresenceConfig = {
  serverUrl: process.env.OPENCODE_PRESENCE_URL || "http://localhost:8787",
  enabled: true,
  privacy: DEFAULT_PRIVACY,
};

/**
 * Config file path: ~/.config/opencode/presence.json
 */
function getConfigPath(): string {
  return join(homedir(), ".config", "opencode", "presence.json");
}

/**
 * Load configuration from file, creating default if missing
 */
export function getConfig(): PresenceConfig {
  const configPath = getConfigPath();

  try {
    const content = readFileSync(configPath, "utf-8");
    const parsed = JSON.parse(content);
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      privacy: {
        ...DEFAULT_PRIVACY,
        ...parsed.privacy,
      },
    };
  } catch {
    // File doesn't exist or is invalid - create default
    createDefaultConfig();
    return DEFAULT_CONFIG;
  }
}

/**
 * Create default config file if it doesn't exist
 */
function createDefaultConfig(): void {
  const configPath = getConfigPath();
  const configDir = join(homedir(), ".config", "opencode");

  try {
    mkdirSync(configDir, { recursive: true });
    writeFileSync(configPath, JSON.stringify(DEFAULT_CONFIG, null, 2), "utf-8");
  } catch (error) {
    log.warn(`Failed to create config file at ${configPath}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Update configuration with partial changes
 */
export function updateConfig(partial: Partial<PresenceConfig>): PresenceConfig {
  const current = getConfig();
  const updated: PresenceConfig = {
    ...current,
    ...partial,
    privacy: {
      ...current.privacy,
      ...(partial.privacy || {}),
    },
  };

  const configPath = getConfigPath();
  try {
    writeFileSync(configPath, JSON.stringify(updated, null, 2), "utf-8");
  } catch (error) {
    log.warn(`Failed to update config file at ${configPath}: ${error instanceof Error ? error.message : String(error)}`);
  }

  return updated;
}
