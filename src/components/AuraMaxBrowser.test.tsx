import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
const run = vi.hoisted(() => vi.fn());
vi.mock("./MaxWebRun", () => ({
  MaxWebRun: ({ goal }: { goal: string }) => {
    run(goal);
    return null;
  },
}));
import { AuraMaxBrowser } from "./AuraMaxBrowser";
afterEach(cleanup);
beforeEach(() => run.mockClear());
describe("MAX browser execution boundary", () => {
  it("does not launch a provider when an account opens the browser screen", () => {
    render(<AuraMaxBrowser signedIn initialGoal="Research a restaurant" ultra onUpgrade={() => {}} />);
    expect(run).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Start browser task" }));
    expect(run).toHaveBeenCalledWith("Research a restaurant");
  });
  it("refuses a task start without an account even with a complete goal", () => {
    render(<AuraMaxBrowser signedIn={false} initialGoal="Research a restaurant" ultra onUpgrade={() => {}} />);
    fireEvent.submit(screen.getByRole("button", { name: "Start browser task" }).closest("form")!);
    expect(run).not.toHaveBeenCalled();
  });
  it("opens the AURA Ultra payment screen for an account without Ultra", () => {
    const upgrade = vi.fn();
    render(<AuraMaxBrowser signedIn initialGoal="" ultra={false} onUpgrade={upgrade} />);
    fireEvent.click(screen.getByRole("button", { name: "Upgrade to AURA Ultra" }));
    expect(upgrade).toHaveBeenCalledTimes(1);
  });
  it("refuses an empty goal", () => {
    render(<AuraMaxBrowser signedIn initialGoal="" ultra onUpgrade={() => {}} />);
    fireEvent.submit(screen.getByRole("button", { name: "Start browser task" }).closest("form")!);
    expect(run).not.toHaveBeenCalled();
  });
});
