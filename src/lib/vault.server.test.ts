import { describe, it, expect, vi, afterEach } from "vitest";
import { applyVaultKeys } from "./vault.server";

const TEST_KEYS = ["VT_ALPHA_KEY", "VT_BETA_KEY"];
const HOUR = 60 * 60 * 1000;
const MIN = 60 * 1000;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const k of TEST_KEYS) delete process.env[k];
});

/** A fresh copy of the bridge pointed at a fake vault. */
async function freshVault(respond: (url: string) => Response | Promise<Response>) {
  vi.resetModules();
  vi.stubEnv("AURA_VAULT_URL", "https://vault.example");
  vi.stubEnv("AURA_VAULT_TOKEN", "master-token-value");
  vi.stubEnv("AURA_VAULT_TOKEN_LITE", "");
  const request = vi.fn(async (url: string) => respond(String(url)));
  vi.stubGlobal("fetch", request);
  const vault = await import("./vault.server");
  return { vault, request };
}
const ok = (keys: Record<string, string>) => Response.json({ status: "ok", keys });

describe("vault bridge", () => {
  it("project secrets win over vault values", () => {
    const env: Record<string, string | undefined> = { GROQ_API_KEY: "project" };
    applyVaultKeys({ GROQ_API_KEY: "vault", TAVILY_API_KEY: "t" }, env);
    expect(env["GROQ_API_KEY"]).toBe("project");
    expect(env["TAVILY_API_KEY"]).toBe("t");
  });
  it("vault can never overwrite its own connection settings", () => {
    const env: Record<string, string | undefined> = {};
    applyVaultKeys({ AURA_VAULT_TOKEN: "x", AURA_VAULT_TOKEN_LITE: "y" }, env);
    expect(env["AURA_VAULT_TOKEN_LITE"]).toBeUndefined();
    expect(env["AURA_VAULT_TOKEN"]).toBeUndefined();
  });
});

describe("vault cache", () => {
  it("asks each model once and keeps the keys for 6 hours", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { vault, request } = await freshVault(() => ok({ VT_ALPHA_KEY: "a1" }));
    await vault.ensureVaultKeys();
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls.map((c) => c[0]).sort()).toEqual([
      "https://vault.example/api/public/vault/keys?model=lite",
      "https://vault.example/api/public/vault/keys?model=ultra",
    ]);
    expect(process.env["VT_ALPHA_KEY"]).toBe("a1");
    vi.advanceTimersByTime(6 * HOUR - MIN);
    await vault.ensureVaultKeys();
    expect(request).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(2 * MIN);
    await vault.ensureVaultKeys();
    expect(request).toHaveBeenCalledTimes(4);
  });

  it("five simultaneous calls on an empty cache send one request per model", async () => {
    const { vault, request } = await freshVault(async () => {
      await new Promise((r) => setTimeout(r, 30));
      return ok({ VT_ALPHA_KEY: "a1" });
    });
    await Promise.all([1, 2, 3, 4, 5].map(() => vault.ensureVaultKeys()));
    expect(request).toHaveBeenCalledTimes(2);
    expect(process.env["VT_ALPHA_KEY"]).toBe("a1");
  });
});

describe("vault failures", () => {
  it("reports a refused token and does not ask again on the next request", async () => {
    const { vault, request } = await freshVault(() => new Response('{"status":"error"}', { status: 401 }));
    await vault.ensureVaultKeys();
    expect(vault.vaultProblem()).toBe("refused");
    const calls = request.mock.calls.length;
    await vault.ensureVaultKeys();
    expect(request.mock.calls.length).toBe(calls);
  });

  it.each([401, 500, 503, 530])("keeps the last valid keys on %i and waits 2 minutes", async (status) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    let down = false;
    const { vault, request } = await freshVault(() => (down ? new Response("{}", { status }) : ok({ VT_ALPHA_KEY: "a1" })));
    await vault.ensureVaultKeys();
    down = true;
    vi.advanceTimersByTime(6 * HOUR + MIN);
    await vault.ensureVaultKeys();
    expect(request).toHaveBeenCalledTimes(4);
    expect(process.env["VT_ALPHA_KEY"]).toBe("a1");
    expect(vault.vaultProblem()).toBeNull();
    vi.advanceTimersByTime(2 * MIN - 1000);
    await vault.ensureVaultKeys();
    expect(request).toHaveBeenCalledTimes(4);
    vi.advanceTimersByTime(2000);
    await vault.ensureVaultKeys();
    expect(request).toHaveBeenCalledTimes(6);
  });
});

describe("vault early refresh", () => {
  it("looks for a missing key at most once per 5 minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { vault, request } = await freshVault(() => ok({ VT_ALPHA_KEY: "a1" }));
    await vault.ensureVaultKeys();
    expect(await vault.refreshVaultForMissingKey("VT_BETA_KEY")).toBe(true);
    expect(request).toHaveBeenCalledTimes(4);
    vi.advanceTimersByTime(5 * MIN - 1000);
    expect(await vault.refreshVaultForMissingKey("VT_BETA_KEY")).toBe(false);
    expect(request).toHaveBeenCalledTimes(4);
    vi.advanceTimersByTime(2000);
    expect(await vault.refreshVaultForMissingKey("VT_BETA_KEY")).toBe(true);
    expect(request).toHaveBeenCalledTimes(6);
  });

  it("a rejected key refreshes once and picks up the new value", async () => {
    let value = "old";
    const { vault, request } = await freshVault(() => ok({ VT_ALPHA_KEY: value }));
    await vault.ensureVaultKeys();
    value = "new";
    expect(await vault.refreshVaultAfterRejection()).toBe(true);
    expect(process.env["VT_ALPHA_KEY"]).toBe("new");
    expect(await vault.refreshVaultAfterRejection()).toBe(false);
    expect(request).toHaveBeenCalledTimes(4);
  });

  it("the admin refresh reloads at once, even right after a failure", async () => {
    let down = true;
    const { vault, request } = await freshVault(() => (down ? new Response("{}", { status: 503 }) : ok({ VT_ALPHA_KEY: "a1" })));
    await vault.ensureVaultKeys();
    down = false;
    const result = await vault.refreshVaultKeysNow();
    expect(request).toHaveBeenCalledTimes(4);
    expect(result.models.every((m) => m.ok && m.status === 200 && m.keys === 1)).toBe(true);
    expect(JSON.stringify(result)).not.toContain("a1");
  });
});

describe("vault logging", () => {
  it("logs model and status only, never the token or a key value", async () => {
    const lines: string[] = [];
    const record = (...args: unknown[]) => { lines.push(args.map(String).join(" ")); };
    vi.spyOn(console, "info").mockImplementation(record);
    vi.spyOn(console, "warn").mockImplementation(record);
    let down = false;
    const { vault } = await freshVault(() => (down ? new Response("{}", { status: 503 }) : ok({ VT_ALPHA_KEY: "secret-key-value" })));
    await vault.ensureVaultKeys();
    down = true;
    await vault.refreshVaultKeysNow();
    expect(lines).toContain("[vault] fetch ok model=ultra status=200");
    expect(lines).toContain("[vault] fetch failed model=lite status=503");
    expect(lines.join("\n")).not.toMatch(/master-token-value|secret-key-value/);
  });
});
