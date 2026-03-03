/**
 * OpenCode Presence Server
 * HTTP-based presence tracking with Hono
 */

import { Hono } from "hono";
import type { PollRequest, PollResponse } from "@opencode-presence/shared";
import { presenceManager } from "./presence.js";
import { friendGraphManager } from "./friends.js";

/**
 * Environment configuration
 */
const PORT = parseInt(process.env.PORT || "8787", 10);
const GITHUB_API_URL = process.env.GITHUB_API_URL || "https://api.github.com";

/**
 * Create Hono app
 */
const app = new Hono();

/**
 * Health check endpoint
 */
app.get("/health", (c) => {
  return c.json({
    status: "ok",
    connections: presenceManager.users.size,
  });
});

/**
 * GET /api/friends/:username - Get cached friend list for a user
 * Requires authentication via query parameter or header
 */
app.get("/api/friends/:username", async (c) => {
  const username = c.req.param("username");
  const token = c.req.query("token") || c.req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    return c.json(
      {
        error: "Unauthorized",
        message: "GitHub token required",
      },
      401
    );
  }

  try {
    const friends = await friendGraphManager.getFriends(username, token);
    return c.json({
      username,
      friends,
      cached: true,
    });
  } catch (error) {
    console.error(`Error fetching friends for ${username}:`, error);
    return c.json(
      {
        error: "Failed to fetch friends",
        message: error instanceof Error ? error.message : String(error),
      },
      500
    );
  }
});

/**
 * POST /api/presence/poll - Combined presence update and friend list fetch
 * Authenticated via Authorization: Bearer <gh-token>
 */
app.post("/api/presence/poll", async (c) => {
  const token = c.req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    return c.json({ error: "Unauthorized", message: "GitHub token required" }, 401);
  }

  let body: PollRequest;
  try {
    body = await c.req.json<PollRequest>();
  } catch {
    return c.json({ error: "Bad Request", message: "Invalid JSON body" }, 400);
  }

  if (!body.user?.username) {
    return c.json({ error: "Bad Request", message: "Missing user.username" }, 400);
  }

  const { user } = body;

  // Upsert presence
  presenceManager.upsertUser(user.username, user);

  // Get friend list (cached, fetches from GitHub if stale)
  let friendUsernames: string[];
  try {
    const friends = await friendGraphManager.getFriends(user.username, token);
    friendUsernames = friends.map((f) => f.username);
  } catch (error) {
    console.error(`Error fetching friends for ${user.username}:`, error);
    friendUsernames = [];
  }

  // Return online friends
  const onlineFriends = presenceManager.getOnlineUsers(friendUsernames);
  const response: PollResponse = { friends: onlineFriends };
  return c.json(response);
});

/**
 * Start server
 */
const server = Bun.serve({
  port: PORT,
  hostname: "0.0.0.0",
  fetch: app.fetch,
});

console.log(`Server listening on http://localhost:${PORT}`);
console.log(`GitHub API: ${GITHUB_API_URL}`);
