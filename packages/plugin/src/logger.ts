import { appendFileSync, mkdirSync } from "fs";
import { homedir } from "os";
import { join, dirname } from "path";

const LOG_PATH = join(homedir(), ".config", "opencode", "presence.log");

function write(level: string, msg: string): void {
  try {
    const ts = new Date().toISOString();
    const line = `[${ts}] [${level}] ${msg}\n`;
    mkdirSync(dirname(LOG_PATH), { recursive: true });
    appendFileSync(LOG_PATH, line, "utf-8");
  } catch {
    // If we can't write logs, silently drop — nothing else we can do
  }
}

export const log = {
  info: (msg: string) => write("INFO", msg),
  warn: (msg: string) => write("WARN", msg),
  error: (msg: string) => write("ERROR", msg),
};
