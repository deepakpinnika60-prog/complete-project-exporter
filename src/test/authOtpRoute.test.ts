import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ missing: vi.fn(), rejected: vi.fn(), rpc: vi.fn(), listUsers: vi.fn(), createUser: vi.fn(), updateUserById: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (options: unknown) => options }));
vi.mock("../integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.rpc, auth: { admin: { listUsers: mocks.listUsers, createUser: mocks.createUser, updateUserById: mocks.updateUserById } } } }));
vi.mock("../lib/vault.server", () => ({ refreshVaultForMissingKey: mocks.missing, refreshVaultAfterRejection: mocks.rejected }));
import { Route } from "../routes/api/auth-otp";

const post = (body: unknown) => (Route as unknown as { server: { handlers: { POST: (i: { request: Request }) => Promise<Response> } } }).server.handlers.POST({ request: new Request("http://localhost/api/auth-otp", { method: "POST", body: JSON.stringify(body) }) });
const TICKET = "11111111-1111-4111-8111-111111111111";
const users = (emails: string[]) => mocks.listUsers.mockResolvedValue({ data: { users: emails.map((email, i) => ({ id: `u${i}`, email })) }, error: null });
let fetcher: ReturnType<typeof vi.fn>;
beforeEach(() => { vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-signing-secret"); vi.stubEnv("RESEND_API_KEY", "re_test"); fetcher = vi.fn(async () => new Response("{}", { status: 200 })); vi.stubGlobal("fetch", fetcher); users([]); });
afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("e-mailed codes: limits, expiry, replay and safe errors", () => {
  it("sends the code as MAX when MAX asked for it, and as AURA otherwise", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    type Mail = { from: string; subject: string; html: string; text: string };
    const mail = (i: number) => JSON.parse(String((fetcher.mock.calls[i]?.[1] as RequestInit).body)) as Mail;
    await post({ action: "signup-send", email: "a@b.co", app: "max" });
    const max = mail(0);
    expect(max.from).toBe("MAX <auth@auramax.space>");
    expect(max.subject).toMatch(/^\d{6} is your MAX code$/);
    expect(max.html).toContain("/max-icon-192.png");
    expect(max.html + max.text).not.toContain("AURA");
    await post({ action: "signup-send", email: "a@b.co" });
    await post({ action: "signup-send", email: "a@b.co", app: "other" });
    for (const aura of [mail(1), mail(2)]) {
      expect(aura.from).toBe("AURA <auth@auramax.space>");
      expect(aura.subject).toMatch(/^\d{6} is your AURA code$/);
      expect(aura.html).toContain("/aura-icon.png");
      expect(aura.html + aura.text).not.toContain("MAX");
    }
  });
  it("stores only hashes, applies the hourly cap and never returns the code", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    const res = await post({ action: "signup-send", email: "New@Example.com" });
    const body = await res.json() as { ticket: string };
    expect(res.status).toBe(200);
    const [name, args] = mocks.rpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(name).toBe("aura_otp_start");
    expect(args).toMatchObject({ p_kind: "signup", p_ttl_seconds: 600, p_max_recent: 5, p_window_seconds: 3600, p_id: body.ticket });
    const sent = JSON.parse(String((fetcher.mock.calls[0]?.[1] as RequestInit).body)) as { text: string };
    const code = sent.text.match(/Code: (\d{6})/)?.[1] ?? "";
    expect(code).toHaveLength(6);
    expect(JSON.stringify(args)).not.toContain(code);
    expect(JSON.stringify(args)).not.toContain("new@example.com");
    expect(JSON.stringify(body)).not.toContain(code);
  });
  it("returns 429 when too many codes were requested and 503 when the store fails, without e-mailing", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    expect((await post({ action: "send", email: "a@b.co" })).status).toBe(429);
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "down" } });
    expect((await post({ action: "signup-send", email: "a@b.co" })).status).toBe(503);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("fails closed without a server secret", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    expect((await post({ action: "send", email: "a@b.co" })).status).toBe(503);
    expect((await post({ action: "verify", email: "a@b.co", code: "123456", ticket: TICKET })).status).toBe(503);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("reset-send looks the same whether or not the account exists", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    const unknown = await post({ action: "send", email: "nobody@b.co" });
    expect(fetcher).not.toHaveBeenCalled();
    users(["known@b.co"]);
    const known = await post({ action: "send", email: "known@b.co" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect([unknown.status, known.status]).toEqual([200, 200]);
    expect(Object.keys(await unknown.json() as object)).toEqual(Object.keys(await known.json() as object));
  });
  it("maps wrong, locked/expired and malformed tickets to safe errors and creates no account", async () => {
    mocks.rpc.mockResolvedValue({ data: "invalid", error: null });
    expect(await (await post({ action: "signup", email: "a@b.co", password: "secret1", code: "000000", ticket: TICKET })).json()).toEqual({ error: "Invalid code." });
    mocks.rpc.mockResolvedValue({ data: "expired", error: null });
    expect((await post({ action: "verify", email: "a@b.co", code: "000000", ticket: TICKET })).status).toBe(400);
    mocks.rpc.mockClear();
    expect((await post({ action: "verify", email: "a@b.co", code: "000000", ticket: "1700000000.forged-signature" })).status).toBe(400);
    expect((await post({ action: "reset", email: "a@b.co", password: "secret1", ticket: "1700000000.forged" })).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.createUser).not.toHaveBeenCalled();
    expect(mocks.updateUserById).not.toHaveBeenCalled();
  });
  it("changes a password only once per verified challenge", async () => {
    users(["a@b.co"]);
    mocks.updateUserById.mockResolvedValue({ error: null });
    mocks.rpc.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: false, error: null });
    expect((await post({ action: "reset", email: "a@b.co", password: "secret1", ticket: TICKET })).status).toBe(200);
    expect((await post({ action: "reset", email: "a@b.co", password: "secret2", ticket: TICKET })).status).toBe(400);
    expect(mocks.updateUserById).toHaveBeenCalledTimes(1);
    expect(mocks.rpc.mock.calls[0]?.[0]).toBe("aura_otp_finish");
  });
  it("does not leak provider error text on sign-up failure", async () => {
    mocks.rpc.mockResolvedValue({ data: "ok", error: null });
    mocks.createUser.mockResolvedValue({ error: { message: "internal: duplicate key users_email_key" } });
    const res = await post({ action: "signup", email: "a@b.co", password: "secret1", code: "123456", ticket: TICKET });
    expect(res.status).toBe(400);
    expect(await res.text()).not.toContain("duplicate key");
  });
  it("asks the vault again when the mail key is missing or was replaced, then sends", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    vi.stubEnv("RESEND_API_KEY", "");
    mocks.missing.mockImplementation(async () => { vi.stubEnv("RESEND_API_KEY", "re_from_vault"); return true; });
    expect((await post({ action: "signup-send", email: "a@b.co" })).status).toBe(200);
    expect(mocks.missing).toHaveBeenCalledWith("RESEND_API_KEY");
    expect(new Headers((fetcher.mock.calls[0]?.[1] as RequestInit).headers).get("Authorization")).toBe("Bearer re_from_vault");

    fetcher.mockReset();
    fetcher.mockResolvedValueOnce(new Response("{}", { status: 401 })).mockResolvedValueOnce(new Response("{}", { status: 200 }));
    mocks.rejected.mockImplementation(async () => { vi.stubEnv("RESEND_API_KEY", "re_new"); return true; });
    expect((await post({ action: "signup-send", email: "a@b.co" })).status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(new Headers((fetcher.mock.calls[1]?.[1] as RequestInit).headers).get("Authorization")).toBe("Bearer re_new");
  });
  it("says the code could not be sent when no mail key can be found", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    vi.stubEnv("RESEND_API_KEY", "");
    mocks.missing.mockResolvedValue(false);
    expect((await post({ action: "signup-send", email: "a@b.co" })).status).toBe(502);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
