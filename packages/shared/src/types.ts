/**
 * Wire Protocol Types
 * Complete type definitions for communication between plugin and server
 * Pure TypeScript types - no runtime code
 */

/**
 * User presence state shared across the network
 */
export interface PresenceUser {
  username: string;
  avatarUrl?: string;
  status?: string;
  model?: {
    providerID: string;
    modelID: string;
  };
  tokens?: {
    input: number;
    output: number;
    total: number;
    cost?: number;
  };
  projectName?: string;
  lastSeen: number;
}

/**
 * POST /api/presence/poll request body
 */
export interface PollRequest {
  user: PresenceUser;
}

/**
 * POST /api/presence/poll response body
 */
export interface PollResponse {
  friends: PresenceUser[];
}

/**
 * User privacy settings for data sharing
 */
export interface PrivacySettings {
  shareStatus: boolean;
  shareModel: boolean;
  shareTokens: boolean;
  shareProjectName: boolean;
}

/**
 * GitHub friend information for wire protocol
 */
export interface WireFriendInfo {
  username: string;
  avatarUrl: string;
}
