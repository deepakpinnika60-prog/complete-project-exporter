import { beforeAll, describe, expect, it } from "vitest";
import { isLiveHost, makeRunPass, MAX_HOPS, needsKick, readRunPass, runOrigin } from "./maxKick.server";
import { HOSTING_URL } from "./siteUrl";
import { onlyReviewFailed } from "./maxCore";

beforeAll(() => { process.env["SUPABASE_SERVICE_ROLE_KEY"] = "test-service-key"; delete process.env["MAX_RUN_ORIGIN"]; });

describe("background run pass", () => {
  it("lets only a pass this server signed start a background run", async () => {
    const pass = await makeRunPass(3, 1_800_000_000_000);
    expect(await readRunPass(pass, 1_800_000_000_000)).toBe(3);
    const forged = pass.replace(/.$/, (c) => (c === "0" ? "1" : "0"));
    expect(await readRunPass(forged, 1_800_000_000_000)).toBeNull();
    expect(await readRunPass(pass.replace(/\.3\./, ".4."), 1_800_000_000_000)).toBeNull();
    expect(await readRunPass("", 1_800_000_000_000)).toBeNull();
  });
  it("stops accepting a pass after ten minutes", async () => {
    const pass = await makeRunPass(0, 1_800_000_000_000);
    expect(await readRunPass(pass, 1_800_000_000_000 + 9 * 60_000)).toBe(0);
    expect(await readRunPass(pass, 1_800_000_000_000 + 11 * 60_000)).toBeNull();
  });
  it("ends a chain of runs at the hop limit", () => {
    expect(MAX_HOPS).toBe(40);
  });
});

describe("where background runs go", () => {
  it("calls back the app's own hosting address, never an outside proxy or a test copy", () => {
    expect(runOrigin(new Request("https://project--abc.lovable.app/api/public/cron/max-tasks"))).toBe("https://project--abc.lovable.app");
    expect(runOrigin(new Request("https://auramax.space/api/max"))).toBe(HOSTING_URL);
    expect(runOrigin(new Request("http://localhost:8080/api/max"))).toBe(HOSTING_URL);
  });
  it("uses background runs on the published app only", () => {
    expect(isLiveHost(new Request("https://auramax.space/api/max"))).toBe(true);
    expect(isLiveHost(new Request("https://neuron-aura.lovable.app/api/max"))).toBe(true);
    expect(isLiveHost(new Request("http://localhost:8080/api/max"))).toBe(false);
    expect(isLiveHost(new Request("https://id-preview--x.lovable.app/api/max"))).toBe(false);
  });
});

describe("when the open app starts a background run", () => {
  const now = Date.parse("2026-12-29T10:00:00Z");
  const at = (s: number) => new Date(now - s * 1000).toISOString();
  it("starts one for a task nobody holds that has sat still for 8 seconds", () => {
    expect(needsKick({ status: "running", lease_until: null, updated_at: at(9) }, now)).toBe(true);
    expect(needsKick({ status: "queued", lease_until: at(1), updated_at: at(30) }, now)).toBe(true);
  });
  it("leaves a task alone while a step is running, between quick steps, or once it is over", () => {
    expect(needsKick({ status: "running", lease_until: new Date(now + 60_000).toISOString(), updated_at: at(60) }, now)).toBe(false);
    expect(needsKick({ status: "running", lease_until: null, updated_at: at(2) }, now)).toBe(false);
    expect(needsKick({ status: "done", lease_until: null, updated_at: at(600) }, now)).toBe(false);
  });
});

describe("a task whose final check failed", () => {
  const done = (role: string) => ({ role, status: "done", output: "text" });
  it("still counts as finished when every working step is done", () => {
    expect(onlyReviewFailed([done("researcher"), done("writer"), { role: "reviewer", status: "failed", output: "Couldn't finish" }])).toBe(true);
  });
  it("stays failed when a working step is missing, and is not used when the review passed", () => {
    expect(onlyReviewFailed([done("researcher"), { role: "writer", status: "failed", output: "Couldn't finish" }, { role: "reviewer", status: "failed" }])).toBe(false);
    expect(onlyReviewFailed([done("researcher"), done("writer"), done("reviewer")])).toBe(false);
    expect(onlyReviewFailed([{ role: "reviewer", status: "failed" }])).toBe(false);
  });
});
