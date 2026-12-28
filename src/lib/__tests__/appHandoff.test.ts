import { describe, expect, it } from "vitest";
import { appHome, appReturnUrl, appSignInUrl, isHandoffKey, newHandoffKeys, openInApp, parseAppReturn, rememberReturnPath, sealForApp, takeReturnPath } from "../appHandoff";

describe("phone app sign-in hand-over", () => {
  it("only the app that asked can read the sign-in pass", async () => {
    const app = await newHandoffKeys();
    const other = await newHandoffKeys();
    expect(isHandoffKey(app.publicKey)).toBe(true);
    const sealed = await sealForApp(app.publicKey, "one-time-pass-123");
    expect(sealed).not.toContain("one-time-pass-123");
    const back = parseAppReturn(appReturnUrl("com.neuron.max", sealed));
    expect(back).toBe(sealed);
    expect(await openInApp(app.privateJwk, back ?? "")).toBe("one-time-pass-123");
    await expect(openInApp(other.privateJwk, sealed)).rejects.toBeDefined();
  });
  it("ignores links that are not a sign-in return for AURA or MAX", () => {
    const pass = "a".repeat(342);
    expect(parseAppReturn(`com.jarvis.voiceassistant://auth?t=${pass}`)).toBe(pass);
    expect(parseAppReturn(`com.evil.app://auth?t=${pass}`)).toBeNull();
    expect(parseAppReturn(`com.neuron.max://task?t=${pass}`)).toBeNull();
    expect(parseAppReturn("com.neuron.max://auth?t=short")).toBeNull();
    expect(parseAppReturn("https://example.com/auth?t=" + pass)).toBeNull();
    expect(parseAppReturn(undefined)).toBeNull();
  });
  it("sends each app to its own home and builds the browser page address on the same site", () => {
    expect(appHome("com.neuron.max")).toBe("/max");
    expect(appHome("com.jarvis.voiceassistant")).toBe("/");
    expect(appSignInUrl("https://site.example", "com.neuron.max", "KEY")).toBe("https://site.example/app-signin?app=com.neuron.max&k=KEY");
  });
  it("after Google sign-in forwards only to MAX or the phone-app sign-in page, once", () => {
    rememberReturnPath("/app-signin");
    expect(takeReturnPath()).toBe("/app-signin");
    expect(takeReturnPath()).toBeNull();
    rememberReturnPath("/max");
    expect(takeReturnPath()).toBe("/max");
    rememberReturnPath("/admin");
    expect(takeReturnPath()).toBeNull();
  });
});
