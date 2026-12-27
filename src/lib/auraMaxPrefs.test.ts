import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAX_PREFS,
  decodeWorkspace,
  encodeWorkspace,
  withLike,
  withReaction,
  workspaceRecordSchema,
} from "./auraMaxWorkspace";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("MAX preferences", () => {
  it("adds a reaction, replaces it with another, and removes it when tapped again", () => {
    let p = withReaction(DEFAULT_MAX_PREFS, "t1:a", "👍");
    expect(p.reactions["t1:a"]).toBe("👍");
    p = withReaction(p, "t1:a", "❤️");
    expect(p.reactions["t1:a"]).toBe("❤️");
    p = withReaction(p, "t1:a", "❤️");
    expect(p.reactions["t1:a"]).toBeUndefined();
  });
  it("keeps at most 300 reactions, dropping the oldest", () => {
    let p = DEFAULT_MAX_PREFS;
    for (let i = 0; i < 305; i++) p = withReaction(p, `t${i}:a`, "🔥");
    expect(Object.keys(p.reactions)).toHaveLength(300);
    expect(p.reactions["t0:a"]).toBeUndefined();
    expect(p.reactions["t304:a"]).toBe("🔥");
    expect(workspaceRecordSchema.safeParse(p).success).toBe(true);
  });
  it("likes and unlikes a post", () => {
    let p = withLike(DEFAULT_MAX_PREFS, id(1));
    expect(p.likes).toEqual([id(1)]);
    p = withLike(p, id(1));
    expect(p.likes).toEqual([]);
  });
  it("survives being saved and read back", () => {
    const saved = { ...DEFAULT_MAX_PREFS, agentName: "Nova", theme: "pink" as const };
    const row = decodeWorkspace({ id: id(9), created_at: "", content: encodeWorkspace(saved) });
    expect(row).toMatchObject({ kind: "prefs", agentName: "Nova", theme: "pink" });
  });
  it("rejects an empty or over-long agent name", () => {
    expect(workspaceRecordSchema.safeParse({ ...DEFAULT_MAX_PREFS, agentName: " " }).success).toBe(false);
    expect(workspaceRecordSchema.safeParse({ ...DEFAULT_MAX_PREFS, agentName: "x".repeat(25) }).success).toBe(false);
  });
});
