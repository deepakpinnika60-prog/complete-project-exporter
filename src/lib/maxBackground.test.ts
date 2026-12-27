import { describe, expect, it } from "vitest";
import { advanceForAWhile } from "./maxBackground";

describe("MAX work while the app is closed", () => {
  it("keeps a task going step after step until it is finished", async () => {
    let left = 4;
    const r = await advanceForAWhile(["a"], async () => ({ finished: --left === 0 }), 60_000, () => 0);
    expect(r).toEqual({ steps: 4, finished: 1 });
  });
  it("stops starting new steps once the wake-up's time is used", async () => {
    let clock = 0;
    const r = await advanceForAWhile(["a"], async () => { clock += 10_000; return { finished: false }; }, 25_000, () => clock);
    expect(r).toEqual({ steps: 3, finished: 0 });
  });
  it("leaves a task another runner holds, and one failing task does not stop the others", async () => {
    const r = await advanceForAWhile(
      ["held", "broken", "ok"],
      async (id) => {
        if (id === "held") return { finished: false, busy: true };
        if (id === "broken") throw new Error("step failed");
        return { finished: true };
      },
      60_000,
      () => 0,
    );
    expect(r).toEqual({ steps: 1, finished: 1 });
  });
});
