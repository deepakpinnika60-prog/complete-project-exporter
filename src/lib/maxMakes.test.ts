import { describe, expect, it } from "vitest";
import { appDataPath, framedApp, htmlFromReply, parseDiscover, parseScript, pcmToWav, picturePrompts, wavSeconds } from "./maxMakes";
import { actionGoal, makesOf, parsePlan, quickGoal } from "./maxCore";

describe("what a goal asks MAX to make", () => {
  it("spots a podcast, a picture and a mini app, and respects what is ruled out", () => {
    expect(makesOf("Make a daily podcast about AI news")).toEqual(["podcast"]);
    expect(makesOf("generate an image of a tiger in the rain")).toEqual(["image"]);
    expect(makesOf("Build me a gym tracker")).toEqual(["builder"]);
    expect(makesOf("Summarise AI news. No podcast.")).toEqual([]);
    expect(makesOf("Compare iPhone 16 and Pixel 10 prices")).toEqual([]);
  });
  it("always plans the thing that was asked for, even when the planner returns nothing", () => {
    const roles = parsePlan("", "Make a podcast about this week's cricket news").map((s) => s.role);
    expect(roles).toContain("podcast");
    expect(roles.at(-1)).toBe("reviewer");
    expect(parsePlan("", "Build me a budget tracker app").map((s) => s.role)).toContain("builder");
  });
  it("never treats a make or do-it-for-me request as a quick chat answer", () => {
    expect(quickGoal("make a podcast on black holes")).toBe(false);
    expect(quickGoal("book a table for two at 8pm")).toBe(false);
    expect(quickGoal("explain recursion simply")).toBe(true);
  });
  it("knows when the goal is to do something, not only to find out", () => {
    expect(actionGoal("Book two movie tickets for tonight")).toBe(true);
    expect(actionGoal("Fill out the passport form for me")).toBe(true);
    expect(actionGoal("Which phone is best under 20000")).toBe(false);
    expect(actionGoal("Find flights but do not book anything")).toBe(false);
  });
});

describe("podcast pieces", () => {
  it("keeps only the two hosts' lines and stops at the word budget", () => {
    const lines = parseScript("Intro text\nMAYA: Hello there.\n**Arjun:** Hi Maya!\nBOB: ignored\nMAYA: " + "word ".repeat(50), 20);
    expect(lines.map((l) => l.host)).toEqual(["Maya", "Arjun"]);
    expect(lines[1]?.text).toBe("Hi Maya!");
  });
  it("wraps raw sound in a playable WAV with the right length", () => {
    const wav = pcmToWav(new Uint8Array(48000 * 3));
    expect(new TextDecoder().decode(wav.slice(0, 4))).toBe("RIFF");
    expect(new DataView(wav.buffer).getUint32(24, true)).toBe(24000);
    expect(wavSeconds(wav.length)).toBe(3);
  });
});

describe("pictures and mini apps", () => {
  it("makes at most three pictures, one per line", () => {
    expect(picturePrompts("- a red kite\n- a blue boat\n- a green hill\n- a fourth one")).toHaveLength(3);
    expect(picturePrompts("generate an image of a tiger")).toEqual(["an image of a tiger"]);
  });
  it("accepts only a real page with a script", () => {
    const page = "```html\n<!doctype html><html><head><title>T</title></head><body>" + "x".repeat(300) + "<script>1</script></body></html>\n```";
    expect(htmlFromReply(page)).toContain("<!doctype html>");
    expect(htmlFromReply("Sorry, I cannot build that.")).toBeNull();
  });
  it("locks the app away from the network and gives it the saving bridge", () => {
    const out = framedApp("<html><head><title>T</title></head><body></body></html>");
    expect(out.indexOf("default-src 'none'")).toBeLessThan(out.indexOf("<title>"));
    expect(out).toContain("window.maxStore");
  });
  it("gives the app back what it saved on the device, and saved text cannot break out of the page", () => {
    const out = framedApp("<html><head><title>T</title></head><body></body></html>", { state: { "ls:tasks": '["a</script><script>alert(1)"]', other: 5, "ls:n": 3 }, kit: "<style data-aura-kit></style>" });
    expect(out).toContain('"ls:tasks"');
    expect(out).not.toContain("</script><script>alert(1)");
    expect(out).not.toContain('"other"');
    expect(out).not.toContain('"ls:n"');
    expect(out.indexOf("window.maxStore")).toBeLessThan(out.indexOf("data-aura-kit"));
    expect(out).toContain("overflow-x:hidden");
  });
  it("keeps one owner's app data out of another owner's reach", () => {
    expect(appDataPath("u1", "u1/t1/s3-tracker.html")).toMatch(/^u1\/appdata\/[a-z0-9]+\.json$/);
    expect(appDataPath("u1", "u2/t1/s3-tracker.html")).toBeNull();
    expect(appDataPath("u1", "u1/../u2/x.html")).toBeNull();
    expect(appDataPath("u1", "u1/t1/report.docx")).toBeNull();
  });
});

describe("personal ideas", () => {
  it("reads ideas and searches and drops broken ones", () => {
    const r = parseDiscover('Here: {"ideas":[{"title":"Budget check","goal":"Review my monthly spending","why":"You track expenses"},{"title":"x","goal":"short"}],"queries":["ai news june","a","third","fourth"]}');
    expect(r.ideas).toHaveLength(1);
    expect(r.queries).toEqual(["ai news june", "third"]);
    expect(parseDiscover("not json")).toEqual({ ideas: [], queries: [] });
  });
});
