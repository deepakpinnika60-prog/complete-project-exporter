import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RequestUser } from "./requestAuth.server";

type Row = { id: string; user_id: string; content: string; created_at: string };
const rows: Row[] = [];
let n = 0;
/** A tiny stand-in for the database: one shared list of rows, filtered the way the real calls filter. */
class Query implements PromiseLike<{ data: Row[] | null; count: number; error: null }> {
  private filters: ((r: Row) => boolean)[] = [];
  private head = false;
  private max = Infinity;
  private added: Row | null = null;
  select(_cols?: string, opts?: { head?: boolean }) {
    if (opts?.head) this.head = true;
    return this;
  }
  eq(col: keyof Row, value: string) {
    this.filters.push((r) => r[col] === value);
    return this;
  }
  like(col: keyof Row, pattern: string) {
    const re = new RegExp(
      "^" + pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, "[\\s\\S]*") + "$",
    );
    this.filters.push((r) => re.test(r[col]));
    return this;
  }
  limit(count: number) {
    this.max = count;
    return this;
  }
  insert(row: { user_id: string; content: string }) {
    n += 1;
    this.added = {
      id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
      created_at: new Date(Date.UTC(2026, 11, 1, 0, 0, n)).toISOString(),
      ...row,
    };
    rows.push(this.added);
    return this;
  }
  private found() {
    return this.added ? [this.added] : rows.filter((r) => this.filters.every((f) => f(r))).slice(0, this.max);
  }
  async maybeSingle() {
    return { data: this.found()[0] ?? null, error: null };
  }
  async single() {
    return { data: this.found()[0] ?? null, error: null };
  }
  then<A, B>(
    ok?: ((v: { data: Row[] | null; count: number; error: null }) => A | PromiseLike<A>) | null,
    bad?: ((e: unknown) => B | PromiseLike<B>) | null,
  ) {
    const found = this.found();
    return Promise.resolve({ data: this.head ? null : found, count: found.length, error: null }).then(ok, bad);
  }
}
const db = { from: () => new Query() };
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));

const ANU = "aaaaaaaa-0000-4000-8000-000000000001";
const RAVI = "bbbbbbbb-0000-4000-8000-000000000002";
const as = (userId: string) => ({ userId, sb: db }) as unknown as RequestUser;
async function ask(userId: string, body: object) {
  const { workspaceRequest } = await import("./auraMaxWorkspace.server");
  const r = await workspaceRequest(as(userId), body);
  return { status: r.status, json: (await r.json()) as Record<string, unknown> };
}

describe("MAX credentials store and invitation codes on the server", () => {
  beforeEach(() => {
    rows.length = 0;
    process.env["MAX_SEAL_SECRET"] = "test-only-secret";
  });
  it("saves a password as ciphertext and shows it again only to its owner", async () => {
    const saved = await ask(ANU, { op: "secret_save", type: "login", label: "IRCTC", site: "irctc.co.in", username: "anu", secret: "Tr@in-9981" });
    expect(saved.status).toBe(200);
    expect(rows[0]?.content).not.toContain("Tr@in-9981");
    const id = (saved.json["record"] as { id: string }).id;
    expect((await ask(ANU, { op: "secret_reveal", id })).json["secret"]).toBe("Tr@in-9981");
    expect((await ask(RAVI, { op: "secret_reveal", id })).status).toBe(404);
  });
  it("refuses a secret, invite or redemption written straight from a screen", async () => {
    for (const record of [
      { kind: "secret", type: "login", label: "x", site: "", username: "", sealed: "abc" },
      { kind: "invite", code: "ABCD2345" },
      { kind: "referral", code: "ABCD2345" },
    ])
      expect((await ask(ANU, { op: "save", record })).status).toBe(400);
    expect(rows).toHaveLength(0);
  });
  it("redeems a friend's real code once, and never your own or a made-up one", async () => {
    const anu = (await ask(ANU, { op: "invite" })).json;
    const ravi = (await ask(RAVI, { op: "invite" })).json;
    expect(anu["joined"]).toBe(0);
    expect((await ask(RAVI, { op: "redeem", code: String(ravi["code"]) })).status).toBe(400);
    expect((await ask(RAVI, { op: "redeem", code: "ZZZZ9999" })).status).toBe(404);
    const done = await ask(RAVI, { op: "redeem", code: String(anu["code"]) });
    expect(done.json["redeemed"]).toBe(anu["code"]);
    expect((await ask(RAVI, { op: "redeem", code: String(anu["code"]) })).status).toBe(409);
    expect((await ask(ANU, { op: "invite" })).json["joined"]).toBe(1);
    expect((await ask(RAVI, { op: "invite" })).json["redeemed"]).toBe(anu["code"]);
  });
  it("does not accept a code someone copied into their own account", async () => {
    const anu = (await ask(ANU, { op: "invite" })).json;
    // Ravi forges a row claiming Anu's code is his.
    rows.push({ id: "x", user_id: RAVI, created_at: "", content: rows[0]!.content });
    const third = "cccccccc-0000-4000-8000-000000000003";
    rows.splice(0, 1);
    expect((await ask(third, { op: "redeem", code: String(anu["code"]) })).status).toBe(404);
  });
});
