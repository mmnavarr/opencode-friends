import type { PresenceUser } from "@opencode-presence/shared";
import { log } from "./logger.js";

/**
 * Token usage information
 */
export interface TokenUsage {
  input: number;
  output: number;
  reasoning: number;
  cacheRead: number;
  cacheWrite: number;
  total: number;
}

/**
 * Current model information
 */
export interface CurrentModel {
  providerID: string;
  modelID: string;
}

/**
 * UsageCollector - Tracks AI model and token usage across the session
 *
 * Features:
 * - Tracks current model (provider + model ID)
 * - Accumulates token usage (input, output, reasoning, cache)
 * - Calculates session cost
 * - Formats model names for display
 * - Provides snapshot for presence updates
 */
export class UsageCollector {
  private currentModel: CurrentModel | null = null;
  private sessionTokens: TokenUsage = {
    input: 0,
    output: 0,
    reasoning: 0,
    cacheRead: 0,
    cacheWrite: 0,
    total: 0,
  };
  private sessionCost: number = 0;

  /**
   * Update current model
   */
  public onModelChange(providerID: string, modelID: string): void {
    this.currentModel = { providerID, modelID };
    log.info(`Model changed: ${providerID}/${modelID}`);
  }

  /**
   * Add token usage from an AssistantMessage
   */
  public addTokenUsage(tokens: {
    input: number;
    output: number;
    reasoning: number;
    cache: {
      read: number;
      write: number;
    };
  }): void {
    this.sessionTokens.input += tokens.input;
    this.sessionTokens.output += tokens.output;
    this.sessionTokens.reasoning += tokens.reasoning;
    this.sessionTokens.cacheRead += tokens.cache.read;
    this.sessionTokens.cacheWrite += tokens.cache.write;
    this.sessionTokens.total =
      this.sessionTokens.input +
      this.sessionTokens.output +
      this.sessionTokens.reasoning;
    log.info(`Tokens added: input=${tokens.input}, output=${tokens.output}, reasoning=${tokens.reasoning}`);
  }

  /**
   * Add cost from an AssistantMessage
   */
  public addCost(cost: number): void {
    this.sessionCost += cost;
  }

  /**
   * Format model name for display
   * e.g., 'claude-opus-4-6' -> 'Opus 4.6'
   */
  private formatModelName(modelID: string): string {
    // Extract model name from full ID (e.g., "claude-opus-4-6" -> "Opus 4.6")
    const match = modelID.match(/claude-(\w+?)(?:-(\d+))?(?:-(\d+))?$/);
    if (!match) return modelID;

    const [, modelType, major, minor] = match;
    const capitalizedType =
      modelType.charAt(0).toUpperCase() + modelType.slice(1);

    if (major && minor) {
      return `${capitalizedType} ${major}.${minor}`;
    } else if (major) {
      return `${capitalizedType} ${major}`;
    }
    return capitalizedType;
  }

  /**
   * Get snapshot for presence update
   * Returns PresenceUser fields related to model and tokens
   */
  public getSnapshot(): {
    model?: CurrentModel;
    tokens?: {
      input: number;
      output: number;
      total: number;
      cost?: number;
    };
  } {
    const snapshot: {
      model?: CurrentModel;
      tokens?: {
        input: number;
        output: number;
        total: number;
        cost?: number;
      };
    } = {};

    if (this.currentModel) {
      snapshot.model = this.currentModel;
    }

    if (this.sessionTokens.total > 0) {
      snapshot.tokens = {
        input: this.sessionTokens.input,
        output: this.sessionTokens.output,
        total: this.sessionTokens.total,
      };
      if (this.sessionCost > 0) {
        snapshot.tokens.cost = this.sessionCost;
      }
    }

    return snapshot;
  }

  /**
   * Reset collector for new session
   */
  public reset(): void {
    log.info("Reset for new session");
    this.currentModel = null;
    this.sessionTokens = {
      input: 0,
      output: 0,
      reasoning: 0,
      cacheRead: 0,
      cacheWrite: 0,
      total: 0,
    };
    this.sessionCost = 0;
  }

  /**
   * Get current model
   */
  public getCurrentModel(): CurrentModel | null {
    return this.currentModel;
  }

  /**
   * Get session tokens
   */
  public getSessionTokens(): TokenUsage {
    return { ...this.sessionTokens };
  }

  /**
   * Get session cost
   */
  public getSessionCost(): number {
    return this.sessionCost;
  }
}
