import { describe, expect, it } from "vitest";
import { buildMaxVoiceInstruction, buildMaxVoiceSetup } from "./auraMaxVoice";
import { parseLiveConfig } from "./auraLiveConfig";
import { callTurns, workspaceRecordSchema } from "./auraMaxWorkspace";

describe("MAX voice authority", () => {
  it("can only start a background task or hang up: no account, payment or desktop tools", () => {
    expect(parseLiveConfig({ surface: "max" }).surface).toBe("max");
    const setup = buildMaxVoiceSetup();
    expect(setup.tools.flatMap((t) => t.functionDeclarations.map((f) => f.name))).toEqual(["start_task", "end_call"]);
    expect(buildMaxVoiceInstruction()).toContain("You are MAX");
    expect(buildMaxVoiceInstruction()).toContain("cannot approve, send, buy");
  });
  it("speaks with the chosen voice and answers to the owner's name, ignoring a voice that is not offered", () => {
    const voiceOf = (s: ReturnType<typeof buildMaxVoiceSetup>) =>
      s.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName;
    expect(voiceOf(buildMaxVoiceSetup({ voice: "Kore" }))).toBe("Kore");
    expect(voiceOf(buildMaxVoiceSetup({ voice: "NotAVoice" }))).toBe("Charon");
    expect(buildMaxVoiceSetup({ name: "Nova" }).systemInstruction.parts[0]?.text).toContain('"Nova"');
  });
  it("keeps a call in the chat as text: empty lines dropped, long lines cut, newest 80 kept", () => {
    const turns = callTurns([
      { who: "you", text: "  " },
      ...Array.from({ length: 90 }, (_, i) => ({ who: "max" as const, text: `line ${i} ${"x".repeat(900)}` })),
    ]);
    expect(turns).toHaveLength(80);
    expect(turns[0]?.text.startsWith("line 10 ")).toBe(true);
    expect(turns.every((t) => t.text.length <= 700)).toBe(true);
    expect(workspaceRecordSchema.safeParse({ kind: "call", conversationId: null, seconds: 95, turns }).success).toBe(true);
  });
  it("preserves existing Live and Shadow surface parsing", () => {
    expect(parseLiveConfig({ surface: "skycloud" }).surface).toBe("skycloud");
    expect(parseLiveConfig({ surface: "pretend-admin" }).surface).toBe("live");
  });
});
