import { describe, expect, it } from "vitest";
import {
  DEFAULT_MAX_PREFS,
  feedPostReason,
  withHidden,
  decodeWorkspace,
  encodeWorkspace,
  appAllowed,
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
  it("removes a post from the feed once and keeps older saved settings valid", () => {
    let p = withHidden(DEFAULT_MAX_PREFS, id(1));
    p = withHidden(p, id(1));
    expect(p.hidden).toEqual([id(1)]);
    // Settings saved before these options existed still load, with the defaults filled in.
    const { hidden: _h, goalView: _g, ...old } = DEFAULT_MAX_PREFS;
    const loaded = workspaceRecordSchema.parse(old);
    expect(loaded).toMatchObject({ hidden: [], goalView: { subtitles: true, trackingFirst: true, completed: false } });
  });
  it("says why a post is in the feed", () => {
    expect(feedPostReason({ status: "done", repeat: null, parent_id: null }, false)).toBe("This is a task you gave MAX, and it finished.");
    expect(feedPostReason({ status: "running", repeat: "daily", parent_id: null }, true)).toBe(
      "This is a daily task you scheduled, and it is running now. You liked it.",
    );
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
  it("starts new accounts on the ice blue chat colour (saved as 'clay') and keeps a colour saved earlier", () => {
    expect(DEFAULT_MAX_PREFS.theme).toBe("clay");
    expect(workspaceRecordSchema.safeParse({ ...DEFAULT_MAX_PREFS, theme: "blue" }).success).toBe(true);
  });
  it("rejects an empty or over-long agent name", () => {
    expect(workspaceRecordSchema.safeParse({ ...DEFAULT_MAX_PREFS, agentName: " " }).success).toBe(false);
    expect(workspaceRecordSchema.safeParse({ ...DEFAULT_MAX_PREFS, agentName: "x".repeat(25) }).success).toBe(false);
  });
  it("reads settings saved before the newer options existed", () => {
    const old = { kind: "prefs", agentName: "MAX", theme: "blue", notify: false, reactions: {}, likes: [] };
    const row = decodeWorkspace({ id: id(9), created_at: "", content: "[MAX Workspace] " + JSON.stringify(old) });
    expect(row).toMatchObject({ kind: "prefs", mode: "system", askAlways: false, appPerms: {}, soul: "" });
  });
  it("lets tasks read a connected app unless the owner blocked it or chose Always ask", () => {
    expect(appAllowed(DEFAULT_MAX_PREFS, "app1", "read")).toBe(true);
    expect(appAllowed(DEFAULT_MAX_PREFS, "app1", "write")).toBe(true);
    const blocked = { ...DEFAULT_MAX_PREFS, appPerms: { app1: { read: "deny" as const, write: "deny" as const } } };
    expect(appAllowed(blocked, "app1", "read")).toBe(false);
    expect(appAllowed(blocked, "app1", "write")).toBe(false);
    expect(appAllowed(blocked, "app2", "read")).toBe(true);
    const always = { ...DEFAULT_MAX_PREFS, askAlways: true };
    expect(appAllowed(always, "app1", "read")).toBe(false);
    expect(appAllowed(always, "app1", "write")).toBe(true);
  });
});
