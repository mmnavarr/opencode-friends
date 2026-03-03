import type { PresenceUser, PollRequest, PollResponse } from "@opencode-presence/shared";
import { log } from "./logger.js";

/**
 * Event listeners for presence events
 */
interface PresenceEvents {
  friendOnline: (user: PresenceUser) => void;
  friendOffline: (username: string) => void;
}

/**
 * PresencePollClient - HTTP polling client for presence updates
 *
 * Polls the server every 60 seconds, sending current user state
 * and receiving the list of online friends. Derives friendOnline /
 * friendOffline events by diffing the previous and current friend list.
 */
export class PresencePollClient {
  private pollTimer: NodeJS.Timeout | null = null;
  private serverUrl: string = "";
  private token: string = "";
  private getUser: (() => PresenceUser) | null = null;

  /** Latest friend list from the last successful poll */
  public onlineFriends: Map<string, PresenceUser> = new Map();

  /** Event listeners */
  private eventListeners: Partial<PresenceEvents> = {};

  /**
   * Start polling
   */
  public start(
    serverUrl: string,
    token: string,
    getUser: () => PresenceUser
  ): void {
    this.serverUrl = serverUrl;
    this.token = token;
    this.getUser = getUser;

    // Do an immediate first poll, then every 60s
    this.poll();
    this.pollTimer = setInterval(() => this.poll(), 60_000);

    log.info(`Polling started: ${serverUrl}`);
  }

  /**
   * Stop polling
   */
  public stop(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    log.info("Polling stopped");
  }

  /**
   * Register event listener
   */
  public on<K extends keyof PresenceEvents>(
    event: K,
    listener: PresenceEvents[K]
  ): void {
    this.eventListeners[event] = listener as any;
  }

  /**
   * Get the list of online friends (from last poll)
   */
  public getOnlineFriends(): PresenceUser[] {
    return Array.from(this.onlineFriends.values());
  }

  /**
   * Execute one poll cycle
   */
  private async poll(): Promise<void> {
    if (!this.getUser) return;

    try {
      const user = this.getUser();
      const body: PollRequest = { user };

      const res = await fetch(`${this.serverUrl}/api/presence/poll`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        log.error(`Poll failed: ${res.status} ${res.statusText}`);
        return;
      }

      const data = (await res.json()) as PollResponse;
      this.diffAndEmit(data.friends);
    } catch (error) {
      log.error(`Poll error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Diff previous and current friend lists, emit events, update state
   */
  private diffAndEmit(newFriends: PresenceUser[]): void {
    const newMap = new Map<string, PresenceUser>();
    for (const f of newFriends) {
      newMap.set(f.username, f);
    }

    // Friends that went offline (were in old, not in new)
    for (const username of this.onlineFriends.keys()) {
      if (!newMap.has(username)) {
        this.emit("friendOffline", username);
      }
    }

    // Friends that came online (in new, not in old)
    for (const [username, user] of newMap) {
      if (!this.onlineFriends.has(username)) {
        this.emit("friendOnline", user);
      }
    }

    this.onlineFriends = newMap;
  }

  /**
   * Emit event to listeners
   */
  private emit<K extends keyof PresenceEvents>(
    event: K,
    ...args: Parameters<PresenceEvents[K]>
  ): void {
    const listener = this.eventListeners[event];
    if (listener) {
      try {
        (listener as any)(...args);
      } catch (error) {
        log.error(`Event listener error for ${event}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }
}
