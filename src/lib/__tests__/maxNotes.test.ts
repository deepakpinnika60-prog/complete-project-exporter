import { describe, expect, it } from "vitest";
import { freshNotes, noteAge, noteTarget, unreadCount, type MaxAlert } from "@/lib/maxNotes";

const note = (id: string, read = false, path = "/max"): MaxAlert => ({
  id, kind: "done", title: "MAX finished your task", body: "", path, task_id: null, read_at: read ? "2026-12-31T10:00:00Z" : null, created_at: "2026-12-31T10:00:00Z",
});

describe("MAX notification list", () => {
  it("counts only unread notifications", () => {
    expect(unreadCount([note("a"), note("b", true), note("c")])).toBe(2);
    expect(unreadCount([])).toBe(0);
  });

  it("announces a notification once: only unread ones that were not listed before", () => {
    const seen = new Set(["a"]);
    expect(freshNotes(seen, [note("a"), note("b"), note("c", true)]).map((n) => n.id)).toEqual(["b"]);
    expect(freshNotes(new Set(["a", "b"]), [note("a"), note("b")])).toEqual([]);
  });

  it("opens a task, a MAX tab, or the Feed for anything else", () => {
    const id = "7ff20687-1111-4222-8333-444455556666";
    expect(noteTarget(`/max?task=${id}`)).toEqual({ task: id });
    expect(noteTarget("/max?tab=goals")).toEqual({ tab: "goals" });
    expect(noteTarget("/max?tab=settings")).toEqual({ tab: "feed" });
    expect(noteTarget("/max?task=not-an-id")).toEqual({ tab: "feed" });
    expect(noteTarget("https://evil.example/max")).toEqual({ tab: "feed" });
    expect(noteTarget("/admin")).toEqual({ tab: "feed" });
  });

  it("shows a short age", () => {
    const now = Date.parse("2026-12-31T12:00:00Z");
    expect(noteAge("2026-12-31T11:59:40Z", now)).toBe("now");
    expect(noteAge("2026-12-31T11:55:00Z", now)).toBe("5 min");
    expect(noteAge("2026-12-31T09:00:00Z", now)).toBe("3 h");
    expect(noteAge("2026-12-29T12:00:00Z", now)).toBe("2 d");
  });
});
