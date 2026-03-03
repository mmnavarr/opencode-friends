import { describe, it, expect } from "bun:test";
import { UsageCollector } from "../collector";

describe("UsageCollector", () => {
  it("should initialize with zero tokens and no model", () => {
    const collector = new UsageCollector();
    expect(collector.getCurrentModel()).toBeNull();
    expect(collector.getSessionTokens().total).toBe(0);
    expect(collector.getSessionCost()).toBe(0);
  });

  it("should track model changes", () => {
    const collector = new UsageCollector();
    collector.onModelChange("anthropic", "claude-opus-4-6");
    
    const model = collector.getCurrentModel();
    expect(model).not.toBeNull();
    expect(model?.providerID).toBe("anthropic");
    expect(model?.modelID).toBe("claude-opus-4-6");
  });

  it("should accumulate token usage correctly", () => {
    const collector = new UsageCollector();
    
    collector.addTokenUsage({
      input: 100,
      output: 50,
      reasoning: 25,
      cache: { read: 10, write: 5 },
    });
    
    const tokens = collector.getSessionTokens();
    expect(tokens.input).toBe(100);
    expect(tokens.output).toBe(50);
    expect(tokens.reasoning).toBe(25);
    expect(tokens.cacheRead).toBe(10);
    expect(tokens.cacheWrite).toBe(5);
    expect(tokens.total).toBe(175); // input + output + reasoning
  });

  it("should accumulate multiple token additions", () => {
    const collector = new UsageCollector();
    
    collector.addTokenUsage({
      input: 100,
      output: 50,
      reasoning: 25,
      cache: { read: 10, write: 5 },
    });
    
    collector.addTokenUsage({
      input: 50,
      output: 30,
      reasoning: 10,
      cache: { read: 5, write: 2 },
    });
    
    const tokens = collector.getSessionTokens();
    expect(tokens.input).toBe(150);
    expect(tokens.output).toBe(80);
    expect(tokens.reasoning).toBe(35);
    expect(tokens.total).toBe(265);
  });

  it("should track cost accumulation", () => {
    const collector = new UsageCollector();
    
    collector.addCost(0.50);
    collector.addCost(0.25);
    
    expect(collector.getSessionCost()).toBe(0.75);
  });

  it("should reset session data", () => {
    const collector = new UsageCollector();
    
    collector.onModelChange("anthropic", "claude-opus-4-6");
    collector.addTokenUsage({
      input: 100,
      output: 50,
      reasoning: 25,
      cache: { read: 10, write: 5 },
    });
    collector.addCost(0.50);
    
    collector.reset();
    
    expect(collector.getCurrentModel()).toBeNull();
    expect(collector.getSessionTokens().total).toBe(0);
    expect(collector.getSessionCost()).toBe(0);
  });

  it("should return correct snapshot with model and tokens", () => {
    const collector = new UsageCollector();
    
    collector.onModelChange("anthropic", "claude-opus-4-6");
    collector.addTokenUsage({
      input: 100,
      output: 50,
      reasoning: 25,
      cache: { read: 10, write: 5 },
    });
    collector.addCost(0.50);
    
    const snapshot = collector.getSnapshot();
    
    expect(snapshot.model).not.toBeUndefined();
    expect(snapshot.model?.modelID).toBe("claude-opus-4-6");
    expect(snapshot.tokens).not.toBeUndefined();
    expect(snapshot.tokens?.input).toBe(100);
    expect(snapshot.tokens?.output).toBe(50);
    expect(snapshot.tokens?.total).toBe(175);
    expect(snapshot.tokens?.cost).toBe(0.50);
  });

  it("should return empty snapshot when no data collected", () => {
    const collector = new UsageCollector();
    const snapshot = collector.getSnapshot();
    
    expect(snapshot.model).toBeUndefined();
    expect(snapshot.tokens).toBeUndefined();
  });
});
