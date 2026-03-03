/**
 * Friend Graph Manager
 * Manages GitHub friend list caching with 24-hour TTL and rate limit handling
 */

import { getMutualFollows } from "@opencode-presence/shared";
import type { WireFriendInfo } from "@opencode-presence/shared";

/**
 * Cached friend data with timestamp
 */
interface FriendCacheEntry {
  friends: WireFriendInfo[];
  fetchedAt: number;
}

/**
 * FriendGraphManager - Manages friend list caching and GitHub API integration
 */
export class FriendGraphManager {
  /**
   * In-memory cache: username -> { friends, fetchedAt }
   */
  private friendCache: Map<string, FriendCacheEntry> = new Map();

  /**
   * Cache TTL in milliseconds (24 hours)
   */
  private readonly CACHE_TTL = 24 * 60 * 60 * 1000;

  /**
   * Get friends for a user, using cache if fresh
   * If cache is stale, fetches from GitHub
   * If GitHub rate-limited, returns stale cache with warning
   */
  async getFriends(username: string, token: string): Promise<WireFriendInfo[]> {
    const cached = this.friendCache.get(username);
    const now = Date.now();

    // Return cached data if fresh (< 24 hours old)
    if (cached && now - cached.fetchedAt < this.CACHE_TTL) {
      console.log(`[FriendGraph] Cache hit for ${username} (${Math.round((now - cached.fetchedAt) / 1000)}s old)`);
      return cached.friends;
    }

    // Cache is stale or missing, try to refresh
    return this.refreshFriends(username, token);
  }

  /**
   * Refresh friend list from GitHub API
   * On rate limit (403), returns stale cache if available
   */
  async refreshFriends(username: string, token: string): Promise<WireFriendInfo[]> {
    try {
      console.log(`[FriendGraph] Fetching friends for ${username} from GitHub`);
      const result = await getMutualFollows(token);

      if (result.error) {
        // Check if it's a rate limit error
        if (result.error.includes("rate limit")) {
          console.warn(`[FriendGraph] GitHub rate limited for ${username}, using stale cache`);
          const cached = this.friendCache.get(username);
          if (cached) {
            return cached.friends;
          }
          // No cache available, return empty array
          return [];
        }

        // Other error (invalid token, etc.)
        console.error(`[FriendGraph] Error fetching friends for ${username}: ${result.error}`);
        return [];
      }

      // Success - update cache and return
      const friends = result.data || [];
      this.friendCache.set(username, {
        friends,
        fetchedAt: Date.now(),
      });

      console.log(`[FriendGraph] Cached ${friends.length} friends for ${username}`);
      return friends;
    } catch (error) {
      console.error(`[FriendGraph] Exception fetching friends for ${username}:`, error);
      // Return stale cache if available
      const cached = this.friendCache.get(username);
      return cached ? cached.friends : [];
    }
  }

  /**
   * Check if two users are mutual friends
   */
  areFriends(userA: string, userB: string): boolean {
    const cached = this.friendCache.get(userA);
    if (!cached) {
      return false;
    }

    return cached.friends.some((friend) => friend.username === userB);
  }

  /**
   * Clear cache for a user (useful for testing or manual refresh)
   */
  clearCache(username: string): void {
    this.friendCache.delete(username);
    console.log(`[FriendGraph] Cleared cache for ${username}`);
  }

  /**
   * Get cache stats for debugging
   */
  getCacheStats(): { username: string; age: number; friendCount: number }[] {
    const now = Date.now();
    return Array.from(this.friendCache.entries()).map(([username, entry]) => ({
      username,
      age: now - entry.fetchedAt,
      friendCount: entry.friends.length,
    }));
  }
}

/**
 * Global friend graph manager instance
 */
export const friendGraphManager = new FriendGraphManager();
