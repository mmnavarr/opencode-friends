import type { PresenceUser, PrivacySettings } from "@opencode-presence/shared";
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { log } from "./logger.js";
import { homedir } from "os";
import { join } from "path";

/**
 * PrivacyManager - Manages user privacy settings for presence data sharing
 *
 * Features:
 * - Load/save privacy settings from ~/.config/opencode/presence.json
 * - Check if specific fields should be shared
 * - Filter presence data based on privacy settings
 */
export class PrivacyManager {
  private settings: PrivacySettings;

  /**
   * Default privacy settings
   */
  private static readonly DEFAULT_SETTINGS: PrivacySettings = {
    shareStatus: true,
    shareModel: true,
    shareTokens: true,
    shareProjectName: false,
  };

  constructor() {
    this.settings = PrivacyManager.DEFAULT_SETTINGS;
    this.load();
  }

  /**
   * Get privacy settings file path: ~/.config/opencode/presence.json
   */
  private getConfigPath(): string {
    return join(homedir(), ".config", "opencode", "presence.json");
  }

  /**
   * Load privacy settings from config file
   */
  public load(): void {
    const configPath = this.getConfigPath();

    try {
      const content = readFileSync(configPath, "utf-8");
      const parsed = JSON.parse(content);

      // Merge with defaults to ensure all fields exist
      this.settings = {
        ...PrivacyManager.DEFAULT_SETTINGS,
        ...parsed.privacy,
      };
      log.info("Loaded privacy settings from config");
    } catch {
      // File doesn't exist or is invalid - use defaults
      log.info("Using default privacy settings");
      this.settings = PrivacyManager.DEFAULT_SETTINGS;
    }
  }

  /**
   * Save privacy settings to config file
   */
  public save(): void {
    const configPath = this.getConfigPath();
    const configDir = join(homedir(), ".config", "opencode");

    try {
      mkdirSync(configDir, { recursive: true });

      // Read existing config to preserve other fields
      let config: any = {};
      try {
        const content = readFileSync(configPath, "utf-8");
        config = JSON.parse(content);
      } catch {
        // File doesn't exist yet, start with empty object
      }

      // Update privacy settings
      config.privacy = this.settings;

      writeFileSync(configPath, JSON.stringify(config, null, 2), "utf-8");
      log.info("Saved privacy settings to config");
    } catch (error) {
      log.warn(`Failed to save config: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Update privacy settings with partial changes
   */
  public update(partial: Partial<PrivacySettings>): void {
    this.settings = {
      ...this.settings,
      ...partial,
    };
    this.save();
  }

  /**
   * Check if a specific field should be shared
   */
  public shouldShare(field: keyof PrivacySettings): boolean {
    return this.settings[field] ?? false;
  }

  /**
   * Get current privacy settings
   */
  public getSettings(): PrivacySettings {
    return { ...this.settings };
  }

  /**
   * Filter presence data based on privacy settings
   * Removes fields that should not be shared
   */
  public filterPresenceData(user: PresenceUser): PresenceUser {
    const filtered: PresenceUser = {
      username: user.username,
      lastSeen: user.lastSeen,
    };

    // Always include avatarUrl if present
    if (user.avatarUrl) {
      filtered.avatarUrl = user.avatarUrl;
    }

    // Conditionally include fields based on privacy settings
    if (this.shouldShare("shareStatus") && user.status) {
      filtered.status = user.status;
    }

    if (this.shouldShare("shareModel") && user.model) {
      filtered.model = user.model;
    }

    if (this.shouldShare("shareTokens") && user.tokens) {
      filtered.tokens = user.tokens;
    }

    if (this.shouldShare("shareProjectName") && user.projectName) {
      filtered.projectName = user.projectName;
    }

    return filtered;
  }
}
