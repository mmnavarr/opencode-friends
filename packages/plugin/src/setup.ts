import { execSync } from "child_process";
import { readFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";
import { getGhToken } from "@opencode-presence/shared";
import { log } from "./logger.js";

/**
 * Setup check result type
 */
export interface SetupCheckResult {
  ready: boolean;
  issues: string[];
}

/**
 * Check if gh CLI is installed
 */
function checkGhCliInstalled(): boolean {
  try {
    execSync("which gh", { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if gh CLI is authenticated
 */
function checkGhAuthenticated(): boolean {
  const tokenResult = getGhToken();
  return !tokenResult.error;
}

/**
 * Check if presence server URL is configured
 */
function checkPresenceServerUrl(): boolean {
  const serverUrl = process.env.OPENCODE_PRESENCE_URL;
  return !!serverUrl && serverUrl.trim().length > 0;
}

/**
 * Run all prerequisite checks
 * Returns { ready: true } if all checks pass
 * Returns { ready: false, issues: [...] } if any checks fail
 */
export function checkPrerequisites(): SetupCheckResult {
  const issues: string[] = [];

  // Check gh CLI installed
  if (!checkGhCliInstalled()) {
    issues.push(
      "GitHub CLI (gh) is not installed. Install from https://cli.github.com"
    );
  }

  // Check gh CLI authenticated
  if (!checkGhAuthenticated()) {
    issues.push(
      "GitHub CLI is not authenticated. Run 'gh auth login' to authenticate"
    );
  }

  // Check presence server URL configured
  if (!checkPresenceServerUrl()) {
    issues.push(
      "Presence server URL not configured. Set OPENCODE_PRESENCE_URL environment variable"
    );
  }

  return {
    ready: issues.length === 0,
    issues,
  };
}

/**
 * Format setup error with actionable instructions
 * Returns a multi-line formatted error message
 */
export function formatSetupError(issues: string[]): string {
  const lines: string[] = [
    "❌ GitHub Integration Required",
    "",
    "The opencode-friends plugin requires GitHub authentication to work.",
    "",
    "Missing requirements:",
  ];

  // Add each issue as a bullet point
  for (const issue of issues) {
    lines.push(`  • ${issue}`);
  }

  lines.push("");
  lines.push("Setup steps:");
  lines.push("  1. Install GitHub CLI: brew install gh");
  lines.push("  2. Authenticate: gh auth login");
  lines.push("  3. Start server: cd packages/server && bun run start");
  lines.push("  4. Retry your command");
  lines.push("");
  lines.push("For help: https://github.com/opencode-friends#quick-start");

  return lines.join("\n");
}

/**
 * Get setup error message if prerequisites not met
 * Returns formatted error string if issues found, null if ready
 */
export function getSetupError(): string | null {
  const result = checkPrerequisites();
  if (result.ready) {
    return null;
  }
  return formatSetupError(result.issues);
}

/**
 * Create default presence.json config file if it doesn't exist
 */
export function createDefaultConfig(): void {
  const configPath = join(homedir(), ".config", "opencode", "presence.json");

  try {
    // Check if file already exists
    readFileSync(configPath, "utf-8");
    // File exists, no need to create
    return;
  } catch {
    // File doesn't exist, create it
  }

  const { mkdirSync, writeFileSync } = require("fs");

  const defaultConfig = {
    serverUrl: process.env.OPENCODE_PRESENCE_URL || "ws://localhost:8787/ws",
    enabled: true,
    privacy: {
      shareStatus: true,
      shareModel: true,
      shareTokens: true,
      shareProjectName: false,
    },
  };

  try {
    const configDir = join(homedir(), ".config", "opencode");
    mkdirSync(configDir, { recursive: true });
    writeFileSync(configPath, JSON.stringify(defaultConfig, null, 2), "utf-8");
    log.info(`Created default config at ${configPath}`);
  } catch (error) {
    log.warn(`Failed to create config file at ${configPath}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
