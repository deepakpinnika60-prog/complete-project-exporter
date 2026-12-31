import { describe, expect, it } from "vitest";
import { EPISODE_KEY, episodeTitle, feedXml, isAudio, uidOfToken } from "@/lib/maxPodcastFeed";

describe("MAX podcast feed", () => {
  it("reads the owner out of a well-formed link only", () => {
    const id = "d41bb93b87fc412586fa2f01c9b4795c";
    expect(uidOfToken(id + "a".repeat(32))).toBe("d41bb93b-87fc-4125-86fa-2f01c9b4795c");
    expect(uidOfToken(id)).toBeNull();
    expect(uidOfToken(id + "A".repeat(32))).toBeNull();
    expect(uidOfToken("../" + id + "a".repeat(29))).toBeNull();
  });

  it("an episode can only be a file inside one task folder", () => {
    const task = "7ff20687-1111-4222-8333-444455556666";
    expect(EPISODE_KEY.test(`${task}/s3-briefing.wav`)).toBe(true);
    expect(EPISODE_KEY.test(`${task}/../other/secret.bin`)).toBe(false);
    expect(EPISODE_KEY.test(`_system/sessions/x.bin`)).toBe(false);
    expect(EPISODE_KEY.test(`${task}/a/b.wav`)).toBe(false);
  });

  it("lists only audio and names a briefing by its day", () => {
    expect(isAudio("audio/wav")).toBe(true);
    expect(isAudio("image/png")).toBe(false);
    expect(episodeTitle("Morning audio briefing", "2026-12-30T02:00:00Z")).toBe("Morning briefing, 30 Dec 2026");
    expect(episodeTitle("Compare three electric scooters", "2026-12-30T02:00:00Z")).toBe("Compare three electric scooters");
    expect(episodeTitle("x".repeat(200), "2026-12-30T02:00:00Z").length).toBeLessThanOrEqual(90);
  });

  it("writes a feed podcast apps accept, with every text escaped", () => {
    const xml = feedXml({
      title: "MAX — my briefings", description: "Private", link: "https://auramax.space/max", self: "https://auramax.space/api/public/max-podcast/t", image: "https://x/i.png",
      episodes: [{ guid: "max-1", title: 'Tom & "Jerry" <b>', summary: "a < b", url: "https://auramax.space/api/public/max-podcast/t?ep=1&x=2", bytes: 4400000.7, mime: "audio/wav", date: "2026-12-30T02:00:00Z" }],
    });
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"')).toBe(true);
    expect(xml).toContain("<title>Tom &amp; &quot;Jerry&quot; &lt;b&gt;</title>");
    expect(xml).toContain('<enclosure url="https://auramax.space/api/public/max-podcast/t?ep=1&amp;x=2" length="4400000" type="audio/wav"/>');
    expect(xml).toContain("<itunes:block>Yes</itunes:block>");
    expect(xml).toContain("<pubDate>Wed, 30 Dec 2026 02:00:00 GMT</pubDate>");
    expect(xml).not.toContain("<b>");
  });
});
