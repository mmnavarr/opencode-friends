import { readFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";

export type GhTokenResult =
  | { token: string; error?: never }
  | { error: string; token?: never };

/**
 * Reads GitHub CLI token from gh config file
 * Supports macOS (~/.config/gh/hosts.yml) and Linux paths
 * Returns discriminated union: { token } on success, { error } on failure
 */
export function getGhToken(): GhTokenResult {
  const homeDir = homedir();
  
  // Try multiple possible paths (gh CLI uses .config even on macOS)
  const possiblePaths = [
    join(homeDir, ".config", "gh", "hosts.yml"),
    join(homeDir, "Library", "Application Support", "gh", "hosts.yml"),
  ];

  let lastError: string | null = null;

  for (const configPath of possiblePaths) {
    try {
      const content = readFileSync(configPath, "utf-8");
      const token = parseGhToken(content);

      if (!token) {
        lastError = `No oauth_token found in ${configPath}. Run 'gh auth login' first.`;
        continue;
      }

      return { token };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      if (!errorMsg.includes("ENOENT")) {
        return {
          error: `Failed to read GitHub CLI config at ${configPath}: ${errorMsg}`,
        };
      }
      lastError = errorMsg;
    }
  }

  return {
    error:
      lastError ||
      `GitHub CLI config not found. Tried: ${possiblePaths.join(", ")}. Run 'gh auth login' first.`,
  };
}

/**
 * Parse YAML-like gh config to extract oauth_token
 * Looks for "github.com:" section and extracts "oauth_token: gho_xxxxx"
 */
function parseGhToken(content: string): string | null {
  const lines = content.split("\n");
  let inGithubSection = false;

  for (const line of lines) {
    const trimmed = line.trim();

    // Check if we're entering the github.com section
    if (trimmed.startsWith("github.com:")) {
      inGithubSection = true;
      continue;
    }

    // If we hit another top-level section (ends with :), exit github.com section
    if (inGithubSection && trimmed.endsWith(":") && !trimmed.startsWith("github.com:")) {
      break;
    }

    // Look for oauth_token in github.com section
    if (inGithubSection && trimmed.startsWith("oauth_token:")) {
      const match = trimmed.match(/oauth_token:\s*(.+)/);
      if (match && match[1]) {
        return match[1].trim();
      }
    }
  }

  return null;
}
