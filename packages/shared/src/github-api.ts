import { WireFriendInfo } from "./types";

export interface GitHubUser {
  login: string;
  avatar_url: string;
  name?: string;
}

export interface AuthenticatedUser extends GitHubUser {
  name: string;
}

export type ApiResult<T> =
  | { data: T; error?: never }
  | { error: string; data?: never };

const GITHUB_API_BASE = "https://api.github.com";

/**
 * Get authenticated user info
 */
export async function getAuthenticatedUser(
  token: string
): Promise<ApiResult<AuthenticatedUser>> {
  try {
    const response = await fetch(`${GITHUB_API_BASE}/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
      },
    });

    if (response.status === 401) {
      return { error: "GitHub token invalid or expired" };
    }

    if (!response.ok) {
      return { error: `GitHub API error: ${response.status} ${response.statusText}` };
    }

    const data = await response.json() as any;
    return {
      data: {
        login: data.login,
        avatar_url: data.avatar_url,
        name: data.name || data.login,
      },
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return { error: `Failed to fetch authenticated user: ${errorMsg}` };
  }
}

/**
 * Get list of followers with pagination support
 */
export async function getFollowers(
  token: string
): Promise<ApiResult<GitHubUser[]>> {
  return fetchPaginatedUsers(token, "/user/followers");
}

/**
 * Get list of users being followed with pagination support
 */
export async function getFollowing(
  token: string
): Promise<ApiResult<GitHubUser[]>> {
  return fetchPaginatedUsers(token, "/user/following");
}

/**
 * Get mutual follows (users in both followers and following)
 */
export async function getMutualFollows(
  token: string
): Promise<ApiResult<WireFriendInfo[]>> {
  try {
    const followersResult = await getFollowers(token);
    if (followersResult.error) {
      return { error: followersResult.error };
    }

    const followingResult = await getFollowing(token);
    if (followingResult.error) {
      return { error: followingResult.error };
    }

    const followers = followersResult.data || [];
    const following = followingResult.data || [];

    // Create set of following logins for O(1) lookup
    const followingLogins = new Set(following.map((u) => u.login));

    // Find mutual follows
    const mutual = followers
      .filter((f) => followingLogins.has(f.login))
      .map((u) => ({
        username: u.login,
        avatarUrl: u.avatar_url,
      }))

    return { data: mutual };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return { error: `Failed to compute mutual follows: ${errorMsg}` };
  }
}

/**
 * Fetch paginated users from GitHub API
 * Handles Link header pagination automatically
 */
async function fetchPaginatedUsers(
  token: string,
  endpoint: string
): Promise<ApiResult<GitHubUser[]>> {
  try {
    const users: GitHubUser[] = [];
    let url = `${GITHUB_API_BASE}${endpoint}?per_page=100`;

    while (url) {
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
        },
      });

      // Check rate limiting
      const remaining = response.headers.get("X-RateLimit-Remaining");
      if (remaining === "0") {
        return { error: "GitHub API rate limit exceeded" };
      }

      if (response.status === 401) {
        return { error: "GitHub token invalid or expired" };
      }

      if (!response.ok) {
        return {
          error: `GitHub API error: ${response.status} ${response.statusText}`,
        };
      }

      const data = await response.json() as any[];
      users.push(
        ...data.map((u) => ({
          login: u.login,
          avatar_url: u.avatar_url,
        }))
      );

      // Check for next page in Link header
      const linkHeader = response.headers.get("Link");
      url = extractNextUrl(linkHeader);
    }

    return { data: users };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return { error: `Failed to fetch paginated users: ${errorMsg}` };
  }
}

/**
 * Extract next page URL from GitHub Link header
 * Format: <url>; rel="next", <url>; rel="last"
 */
function extractNextUrl(linkHeader: string | null): string {
  if (!linkHeader) return "";

  const links = linkHeader.split(",");
  for (const link of links) {
    if (link.includes('rel="next"')) {
      const match = link.match(/<([^>]+)>/);
      if (match && match[1]) {
        return match[1];
      }
    }
  }

  return "";
}
