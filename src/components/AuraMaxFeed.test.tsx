import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MaxFeed, maxResultPreview } from "./AuraMaxPanels";
import type { AuraMaxTask, MaxObjective } from "@/lib/auraMaxWorkspace";
afterEach(cleanup);
describe("MAX personal Feed navigation", () => {
  it("routes a real deadline to Goals and a scheduled task to its detail without starting work", () => {
    const onGoals = vi.fn(), onOpen = vi.fn(), onBrief = vi.fn();
    const goal: MaxObjective = { kind: "goal", id: "g", title: "Research plan", notes: "", status: "active", target: "2000-01-01", created_at: "today" };
    const task: AuraMaxTask = {id: "task", goal: "Weekly brief", status: "done", result: "Report", error: null, plan: [], log: [], created_at: "today", updated_at: "today", parent_id: null, artifacts: [], notes: [], inputs: [], suggestions: [], repeat: "weekly", next_run_at: "2099-01-01T12:00:00Z", share_id: null};
    render(<MaxFeed tasks={[task]} goals={[goal]} links={[]} loaded onGoals={onGoals} onOpen={onOpen} onBrief={onBrief} />);
    fireEvent.click(screen.getByRole("button", {name: "Review goal"}));
    expect(onGoals).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", {name: "Review scheduled task Weekly brief"}));
    expect(onOpen).toHaveBeenCalledWith("task");
    expect(onBrief).not.toHaveBeenCalled();
  });
  it("does not claim an unavailable account has an empty completed history", () => {
    render(<MaxFeed tasks={[]} goals={[]} links={[]} loaded={false} onGoals={vi.fn()} onOpen={vi.fn()} onBrief={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Saved activity isn't available");
    expect(screen.getByText("Your saved feed needs an account")).toBeInTheDocument();
    expect(screen.queryByText("Your feed starts with your first task")).not.toBeInTheDocument();
  });
});describe("MAX conversation preview", () => {
  it("shows a result's opening sentences without headings or table rows", () => {
    const result = "# Best phones\nPick **Phone A** for battery life.\n\n## Comparison\n| Phone | Price |\n|---|---|\n| Phone A | 22,999 |\n\nSee [the source](https://example.com).";
    expect(maxResultPreview(result)).toBe("Pick Phone A for battery life. See the source.");
  });
  it("falls back to the heading when a result has nothing else", () => {
    expect(maxResultPreview("# Best phones")).toBe("Best phones");
  });
});
