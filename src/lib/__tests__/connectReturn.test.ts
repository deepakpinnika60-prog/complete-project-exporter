import { describe, expect, it } from "vitest";
import { parseAppReturn } from "@/lib/appHandoff";
import { codeFrom, connectDoneUrl, connectReturnPage, fromCode, isConnectFrom, parseConnectDone } from "@/lib/connectReturn";

describe("coming back after connecting an app", () => {
  it("knows the four places a connect can start from", () => {
    for (const from of ["com.neuron.max", "com.jarvis.voiceassistant", "max", "aura"] as const) {
      expect(isConnectFrom(from)).toBe(true);
      expect(codeFrom(fromCode(from))).toBe(from);
    }
    expect(isConnectFrom("com.evil.app")).toBe(false);
    expect(fromCode(undefined)).toBe("");
    expect(codeFrom("x")).toBeUndefined();
  });

  it("returns into the phone app through its own link, and only that", () => {
    const link = connectDoneUrl("com.neuron.max", "google_mail", true);
    expect(link).toBe("com.neuron.max://auth?done=google_mail&ok=1");
    expect(parseConnectDone(link)).toEqual({ app: "google_mail", ok: true });
    expect(parseConnectDone(connectDoneUrl("com.neuron.max", "plugin", false))).toEqual({ app: "plugin", ok: false });
    // A connect return is never mistaken for a sign-in pass, and the other way round.
    expect(parseAppReturn(link)).toBeNull();
    expect(parseConnectDone(`com.neuron.max://auth?t=${"a".repeat(342)}`)).toBeNull();
    expect(parseConnectDone("com.evil.app://auth?done=google_mail&ok=1")).toBeNull();
    expect(parseConnectDone("https://auramax.space/max")).toBeNull();
  });

  it("the phone app's return page opens the app by itself and offers the button", () => {
    const html = connectReturnPage({ ok: true, app: "google_mail", name: "Gmail", text: "Ready.", from: "com.neuron.max", message: "auraGoogleConnected" });
    expect(html).toContain('href="com.neuron.max://auth?done=google_mail&amp;ok=1"');
    expect(html).toContain("Open MAX");
    expect(html).toContain("Gmail connected");
    expect(html).not.toContain("Go back to AURA");
  });

  it("the web return page goes back to the screen that started it", () => {
    const max = connectReturnPage({ ok: true, app: "google_drive", name: "Google Drive", text: "Ready.", from: "max", message: "auraGoogleConnected" });
    expect(max).toContain('href="/max"');
    expect(max).toContain("Back to MAX");
    const aura = connectReturnPage({ ok: false, app: "plugin", name: "Notion", text: "Cancelled.", from: "aura", message: "aura-mcp" });
    expect(aura).toContain('href="/"');
    expect(aura).toContain("Back to AURA");
    expect(aura).toContain("Notion not connected");
    // No starting place recorded (an old link): MAX is the safe place to land.
    expect(connectReturnPage({ ok: true, app: "plugin", name: "X", text: "", message: "aura-mcp" })).toContain('href="/max"');
  });

  it("never lets an app name break out of the page", () => {
    const html = connectReturnPage({ ok: true, app: "plugin", name: '<script>alert(1)</script>"', text: "</script><b>", from: "max", message: "aura-mcp" });
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).not.toContain("</script><b>");
  });
});
