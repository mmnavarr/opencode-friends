import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import { PrivacyManager } from "../privacy";
import { rmSync, mkdirSync } from "fs";
import { homedir } from "os";
import { join } from "path";

describe("PrivacyManager", () => {
  const configDir = join(homedir(), ".config", "opencode");
  const configPath = join(configDir, "presence.json");

  beforeEach(() => {
    // Clean up config file before each test
    try {
      rmSync(configPath);
    } catch {
      // File doesn't exist, that's fine
    }
  });

  afterEach(() => {
    // Clean up after tests
    try {
      rmSync(configPath);
    } catch {
      // File doesn't exist, that's fine
    }
  });

  it("should initialize with default settings", () => {
    const manager = new PrivacyManager();
    const settings = manager.getSettings();
    
    expect(settings.shareStatus).toBe(true);
    expect(settings.shareModel).toBe(true);
    expect(settings.shareTokens).toBe(true);
    expect(settings.shareProjectName).toBe(false);
  });

  it("should load settings from config file", () => {
    // Create a config file with custom settings
    mkdirSync(configDir, { recursive: true });
    const fs = require("fs");
    fs.writeFileSync(
      configPath,
      JSON.stringify({
        privacy: {
          shareStatus: false,
          shareModel: true,
          shareTokens: false,
          shareProjectName: true,
        },
      }),
      "utf-8"
    );

    const manager = new PrivacyManager();
    const settings = manager.getSettings();
    
    expect(settings.shareStatus).toBe(false);
    expect(settings.shareModel).toBe(true);
    expect(settings.shareTokens).toBe(false);
    expect(settings.shareProjectName).toBe(true);
  });

  it("should save settings to config file", () => {
    const manager = new PrivacyManager();
    manager.update({
      shareStatus: false,
      shareModel: false,
    });

    // Create a new manager to verify it loads the saved settings
    const manager2 = new PrivacyManager();
    const settings = manager2.getSettings();
    
    expect(settings.shareStatus).toBe(false);
    expect(settings.shareModel).toBe(false);
    expect(settings.shareTokens).toBe(true); // Default
    expect(settings.shareProjectName).toBe(false); // Default
  });

  it("should update settings with partial changes", () => {
    const manager = new PrivacyManager();
    
    manager.update({
      shareStatus: false,
      shareProjectName: true,
    });
    
    const settings = manager.getSettings();
    expect(settings.shareStatus).toBe(false);
    expect(settings.shareModel).toBe(true); // Unchanged
    expect(settings.shareTokens).toBe(true); // Unchanged
    expect(settings.shareProjectName).toBe(true);
  });

  it("should correctly report shouldShare for each field", () => {
    const manager = new PrivacyManager();
    
    manager.update({
      shareStatus: true,
      shareModel: false,
      shareTokens: true,
      shareProjectName: false,
    });
    
    expect(manager.shouldShare("shareStatus")).toBe(true);
    expect(manager.shouldShare("shareModel")).toBe(false);
    expect(manager.shouldShare("shareTokens")).toBe(true);
    expect(manager.shouldShare("shareProjectName")).toBe(false);
  });

  it("should filter presence data based on privacy settings", () => {
    const manager = new PrivacyManager();
    manager.update({
      shareStatus: true,
      shareModel: false,
      shareTokens: true,
      shareProjectName: false,
    });

    const user = {
      username: "alice",
      lastSeen: Date.now(),
      avatarUrl: "https://example.com/avatar.jpg",
      status: "Building something cool",
      model: { providerID: "anthropic", modelID: "claude-opus-4-6" },
      tokens: { input: 100, output: 50, total: 150 },
      projectName: "my-project",
    };

    const filtered = manager.filterPresenceData(user);
    
    // Always included
    expect(filtered.username).toBe("alice");
    expect(filtered.lastSeen).toBe(user.lastSeen);
    expect(filtered.avatarUrl).toBe("https://example.com/avatar.jpg");
    
    // Conditionally included
    expect(filtered.status).toBe("Building something cool"); // shareStatus = true
    expect(filtered.model).toBeUndefined(); // shareModel = false
    expect(filtered.tokens).not.toBeUndefined(); // shareTokens = true
    expect(filtered.projectName).toBeUndefined(); // shareProjectName = false
  });

  it("should exclude all optional fields when privacy is disabled", () => {
    const manager = new PrivacyManager();
    manager.update({
      shareStatus: false,
      shareModel: false,
      shareTokens: false,
      shareProjectName: false,
    });

    const user = {
      username: "bob",
      lastSeen: Date.now(),
      avatarUrl: "https://example.com/avatar.jpg",
      status: "Coding",
      model: { providerID: "anthropic", modelID: "claude-opus-4-6" },
      tokens: { input: 100, output: 50, total: 150 },
      projectName: "my-project",
    };

    const filtered = manager.filterPresenceData(user);
    
    expect(filtered.username).toBe("bob");
    expect(filtered.lastSeen).toBe(user.lastSeen);
    expect(filtered.avatarUrl).toBe("https://example.com/avatar.jpg");
    expect(filtered.status).toBeUndefined();
    expect(filtered.model).toBeUndefined();
    expect(filtered.tokens).toBeUndefined();
    expect(filtered.projectName).toBeUndefined();
  });

  it("should include all optional fields when privacy is enabled", () => {
    const manager = new PrivacyManager();
    manager.update({
      shareStatus: true,
      shareModel: true,
      shareTokens: true,
      shareProjectName: true,
    });

    const user = {
      username: "charlie",
      lastSeen: Date.now(),
      avatarUrl: "https://example.com/avatar.jpg",
      status: "Debugging",
      model: { providerID: "anthropic", modelID: "claude-opus-4-6" },
      tokens: { input: 100, output: 50, total: 150 },
      projectName: "my-project",
    };

    const filtered = manager.filterPresenceData(user);
    
    expect(filtered.username).toBe("charlie");
    expect(filtered.status).toBe("Debugging");
    expect(filtered.model).not.toBeUndefined();
    expect(filtered.tokens).not.toBeUndefined();
    expect(filtered.projectName).toBe("my-project");
  });
});
