import { beforeAll, describe, expect, it } from "vitest";
import { inviteCode, openText, sealText } from "./maxSeal.server";
import {
  SERVER_ONLY_KINDS,
  libraryFiles,
  workspaceBodySchema,
  type AuraMaxTask,
} from "./auraMaxWorkspace";

const A = "00000000-0000-4000-8000-000000000001";
const B = "00000000-0000-4000-8000-000000000002";

describe("MAX credentials store and invitation codes", () => {
  beforeAll(() => {
    process.env["MAX_SEAL_SECRET"] = "test-only-secret";
  });
  it("stores only ciphertext and opens it for the owner alone", async () => {
    const sealed = await sealText("hunter2!", A);
    expect(sealed).not.toContain("hunter2");
    expect(await openText(sealed, A)).toBe("hunter2!");
    expect(await openText(sealed, B)).toBeNull();
    expect(await openText(sealed.slice(0, -4) + "AAAA", A)).toBeNull();
  });
  it("gives each account one fixed 8-character code", async () => {
    const a = await inviteCode(A);
    expect(a).toMatch(/^[A-Z2-9]{8}$/);
    expect(await inviteCode(A)).toBe(a);
    expect(await inviteCode(B)).not.toBe(a);
  });
  it("never lets a screen write secrets, invite codes or redemptions directly", () => {
    expect(SERVER_ONLY_KINDS).toEqual(["link", "secret", "invite", "referral"]);
    expect(workspaceBodySchema.safeParse({ op: "redeem", code: "abcd2345" }).success).toBe(true);
    expect(workspaceBodySchema.safeParse({ op: "redeem", code: "short" }).success).toBe(false);
    expect(
      workspaceBodySchema.safeParse({ op: "secret_save", type: "login", label: "Bank", secret: "" })
        .success,
    ).toBe(false);
  });
  it("lists the owner's uploads in the Library beside what MAX made", () => {
    const task = {
      id: A,
      goal: "Summarise my notes",
      created_at: "2026-12-01T00:00:00Z",
      artifacts: [{ name: "summary.pdf", path: `${A}/out/summary.pdf`, mime: "application/pdf", size: 10, step: "s1" }],
      inputs: [{ name: "notes.txt", path: `${A}/inputs/notes.txt`, mime: "text/plain", size: 5 }],
    } as unknown as AuraMaxTask;
    expect(libraryFiles([task], "", "files").map((e) => e.file.name)).toEqual(["summary.pdf", "notes.txt"]);
  });
});
