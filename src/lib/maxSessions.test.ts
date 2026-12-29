import { describe, expect, it } from "vitest";
import { cookiesFor, looksSignedIn, sessionFresh, siteKey } from "./maxSessions";
import { factCheck, parsePlan, type MaxStep } from "./maxCore";
import { judgeAction } from "./maxWebExec";

describe("which site a kept sign-in belongs to", () => {
  it("names normal https sites and nothing else", () => {
    expect(siteKey("https://www.Example.com/account?x=1")).toBe("example.com");
    expect(siteKey("https://shop.example.co.in/")).toBe("shop.example.co.in");
    expect(siteKey("http://example.com/")).toBeNull();
    expect(siteKey("https://localhost/")).toBeNull();
    expect(siteKey("https://192.168.1.4/")).toBeNull();
    expect(siteKey("not a url")).toBeNull();
  });
  const now = Date.parse("2026-12-29T00:00:00Z");
  const jar = [
    { name: "sessionid", value: "abc", domain: ".example.com", httpOnly: true },
    { name: "cart", value: "1", domain: "shop.example.com" },
    { name: "sid", value: "zzz", domain: ".other.com", httpOnly: true },
    { name: "old", value: "x", domain: "example.com", expires: now / 1000 - 10 },
    { name: "huge", value: "x".repeat(5000), domain: "example.com" },
    { name: "nodomain", value: "x" },
  ];
  it("keeps the site's own cookies only: no other site, nothing expired", () => {
    expect(cookiesFor(jar, "example.com", now).map((c) => c.name)).toEqual(["sessionid", "cart"]);
    expect(cookiesFor(jar, "shop.example.com", now).map((c) => c.name)).toEqual(["sessionid", "cart"]);
    expect(cookiesFor(jar, "other.com", now).map((c) => c.name)).toEqual(["sid"]);
    expect(cookiesFor(jar, "ample.com", now)).toEqual([]);
  });
  it("saves only when something looks like a sign-in", () => {
    expect(looksSignedIn([{ name: "consent", value: "yes", domain: "a.com" }])).toBe(false);
    expect(looksSignedIn([{ name: "x", value: "1", domain: "a.com", httpOnly: true }])).toBe(true);
    expect(looksSignedIn([{ name: "auth_token", value: "1", domain: "a.com" }])).toBe(true);
  });
  it("lets a kept sign-in go after 30 days", () => {
    expect(sessionFresh("2026-12-01T00:00:00Z", now)).toBe(true);
    expect(sessionFresh("2026-11-20T00:00:00Z", now)).toBe(false);
  });
});

describe("website look-up step in a task", () => {
  const raw = JSON.stringify([
    { role: "browser", title: "Train times", brief: "On https://www.irctc.co.in look up trains from Hyderabad to Vizag on 5 Jan" },
    { role: "writer", title: "Answer", brief: "Write it up" },
  ]);
  it("is kept when MAX's browser is available", () => {
    expect(parsePlan(raw, "Find trains from Hyderabad to Vizag on 5 Jan", { web: true }).map((s) => s.role)).toEqual(["browser", "writer", "reviewer"]);
  });
  it("becomes ordinary web research without the browser", () => {
    const plan = parsePlan(raw, "Find trains from Hyderabad to Vizag on 5 Jan", {});
    expect(plan.map((s) => s.role)).toEqual(["researcher", "writer", "reviewer"]);
    expect(plan[0]?.query).toBeTruthy();
  });
  it("is dropped to analysis when the person ruled the web out", () => {
    expect(parsePlan(raw, "Explain train classes. Do not use the web.", { web: true })[0]?.role).toBe("analyst");
  });
  it("counts what the browser read as a real source for the figures", () => {
    const plan: MaxStep[] = [
      { id: "s1", role: "browser", title: "Fare", brief: "", status: "done", attempts: 1, output: "Looked up in MAX's browser (https://rail.example.com/x):\nSleeper fare is ₹455\n\n### Read from the website (https://rail.example.com/x)\nSleeper ₹455 AC ₹1,205" },
    ];
    const fc = factCheck("Sleeper costs ₹455 and AC ₹1,205. A made-up ₹9,999 too.", plan);
    expect(fc.single).toBe(2);
    expect(fc.missing).toEqual(["₹9,999"]);
  });
  it("still refuses passwords and final buttons", () => {
    const page = { els: [{ i: 1, tag: "input", type: "password", t: "", l: "Password" }, { i: 2, tag: "button", type: "submit", t: "Pay now", l: "" }] } as never;
    expect(judgeAction({ action: "type", index: 1, text: "x" } as never, page)).toBe("stop-secret");
    expect(judgeAction({ action: "click", index: 2 } as never, page)).toBe("stop-approval");
  });
});
