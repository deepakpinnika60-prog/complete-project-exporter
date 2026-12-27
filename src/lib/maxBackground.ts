/** Keeps a few MAX tasks moving inside one background wake-up, so work continues while the app is closed. */
export type StepOutcome = { finished: boolean; busy?: boolean };

/**
 * Each task takes step after step until it finishes, another runner holds it, a step fails,
 * or the time for this wake-up is used up. A step that has started is always allowed to end.
 */
export async function advanceForAWhile(
  ids: string[],
  advance: (id: string) => Promise<StepOutcome>,
  budgetMs: number,
  now: () => number = Date.now,
): Promise<{ steps: number; finished: number }> {
  const stopAt = now() + budgetMs;
  let steps = 0;
  let finished = 0;
  await Promise.all(
    ids.map(async (id) => {
      for (let turn = 0; turn < 20; turn++) {
        let outcome: StepOutcome;
        try {
          outcome = await advance(id);
        } catch {
          return;
        }
        if (outcome.busy) return;
        steps += 1;
        if (outcome.finished) {
          finished += 1;
          return;
        }
        if (now() >= stopAt) return;
      }
    }),
  );
  return { steps, finished };
}
