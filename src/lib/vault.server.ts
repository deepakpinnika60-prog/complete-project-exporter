/**
 * AURA Vault bridge — pulls decrypted keys from the owner's AURA Key Vault
 * (AURA_VAULT_URL + AURA_VAULT_TOKEN) into server memory. Keys already set in
 * project secrets win; vault only fills names that are missing, so a vault
 * outage never breaks anything that works today.
 *
 * Each model ("ultra", "lite") has its own cache, kept for 6 hours. The vault
 * is asked again early only for a missing key (5-minute cooldown), a key an
 * upstream API rejected, or the admin "Refresh keys" action. When the vault
 * fails, the last valid keys stay in use and it is left alone for 2 minutes.
 * Server-only: never import from a component.
 */
export type VaultModel = "ultra" | "lite";
const MODELS: VaultModel[] = ["lite", "ultra"];

const TTL_MS = 6 * 60 * 60 * 1000;
/** After a failed load, wait this long before asking again so a broken vault cannot stall every request. */
const FAILURE_WAIT_MS = 2 * 60 * 1000;
/** A key the vault does not hold is looked for again at most this often. */
const MISSING_WAIT_MS = 5 * 60 * 1000;
/** A key that upstream keeps rejecting triggers at most one vault refresh in this window. */
const REJECTED_WAIT_MS = 2 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;
/** Longest a load can take (two tokens); after this a waiting request stops waiting and loads itself. */
const BUSY_MAX_MS = 2 * FETCH_TIMEOUT_MS + 1000;

type Slot = {
  /** Last valid keys from the vault; kept when a later load fails. */
  keys: Record<string, string> | null;
  loadedAt: number;
  failedAt: number;
  /** HTTP status of the last attempt; 0 when the vault did not answer. */
  lastStatus: number | null;
  /** When the load now in flight started; 0 when none is. */
  busySince: number;
};
const emptySlot = (): Slot => ({ keys: null, loadedAt: 0, failedAt: 0, lastStatus: null, busySince: 0 });
const slots: Record<VaultModel, Slot> = { ultra: emptySlot(), lite: emptySlot() };

let problem: "refused" | "unreachable" | null = null;
/** Why keys could not be loaded: the vault refused AURA's token, or it did not answer. Null while valid keys are in memory. */
export function vaultProblem(): "refused" | "unreachable" | null { return problem; }
const fromVault = new Set<string>();

export function applyVaultKeys(keys: Record<string, unknown>, env: Record<string, string | undefined>): string[] {
  const applied: string[] = [];
  for (const [name, value] of Object.entries(keys)) {
    if (!/^[A-Z_][A-Z0-9_]*$/.test(name) || typeof value !== "string" || !value) continue;
    if (name.startsWith("AURA_VAULT_")) continue;
    if (env[name] && !fromVault.has(name)) continue; // project secret wins
    env[name] = value;
    fromVault.add(name);
    applied.push(name);
  }
  return applied;
}

function config(): { base: string; tokens: string[] } | null {
  const base = process.env["AURA_VAULT_URL"]?.replace(/\/+$/, "");
  const tokens = [process.env["AURA_VAULT_TOKEN_LITE"], process.env["AURA_VAULT_TOKEN"]].filter((t): t is string => !!t);
  if (!base || !tokens.length || !base.startsWith("https://")) return null;
  return { base, tokens };
}

async function fetchModel(base: string, model: VaultModel, tokens: string[]): Promise<{ keys: Record<string, string> | null; status: number }> {
  let status = 0;
  for (const token of tokens) {
    try {
      const res = await fetch(`${base}/api/public/vault/keys?model=${model}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      status = res.status;
      if (!res.ok) { await res.body?.cancel().catch(() => {}); continue; }
      const data = (await res.json()) as { keys?: Record<string, unknown> };
      if (data.keys && typeof data.keys === "object") {
        const keys: Record<string, string> = {};
        for (const [name, value] of Object.entries(data.keys)) if (typeof value === "string" && value) keys[name] = value;
        return { keys, status };
      }
    } catch {
      status = 0;
    }
  }
  return { keys: null, status };
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Loads one model unless its cache is still good. Simultaneous callers share
 * one vault request: the first marks the slot busy and the rest wait on their
 * own timers for it to finish. They never await the first caller's promise —
 * Cloudflare Workers reject awaiting a promise created by another request,
 * which crashed page loads.
 */
async function loadModel(cfg: { base: string; tokens: string[] }, model: VaultModel, opts: { force?: boolean; ignoreFailureWait?: boolean } = {}): Promise<void> {
  const slot = slots[model];
  const now = Date.now();
  if (slot.busySince && now - slot.busySince < BUSY_MAX_MS) {
    const busySince = slot.busySince;
    while (slot.busySince === busySince && Date.now() - busySince < BUSY_MAX_MS) await pause(25);
    return;
  }
  if (!opts.ignoreFailureWait && now - slot.failedAt < FAILURE_WAIT_MS) return;
  if (!opts.force && slot.keys && now - slot.loadedAt < TTL_MS) return;

  slot.busySince = now;
  try {
    const { keys, status } = await fetchModel(cfg.base, model, cfg.tokens);
    slot.lastStatus = status;
    if (keys) {
      slot.keys = keys;
      slot.loadedAt = Date.now();
      slot.failedAt = 0;
      console.info(`[vault] fetch ok model=${model} status=${status}`);
    } else {
      slot.failedAt = Date.now(); // last valid keys stay in use
      console.warn(`[vault] fetch failed model=${model} status=${status || "unreachable"}`);
    }
  } finally {
    slot.busySince = 0;
  }
}

async function loadAll(opts: { force?: boolean; ignoreFailureWait?: boolean } = {}): Promise<void> {
  const cfg = config();
  if (!cfg) return;
  await Promise.all(MODELS.map((model) => loadModel(cfg, model, opts)));
  if (slots.lite.keys || slots.ultra.keys) {
    applyVaultKeys({ ...(slots.lite.keys ?? {}), ...(slots.ultra.keys ?? {}) }, process.env);
    problem = null;
  } else if (slots.lite.lastStatus !== null || slots.ultra.lastStatus !== null) {
    const refused = MODELS.some((m) => slots[m].lastStatus === 401 || slots[m].lastStatus === 403);
    problem = refused ? "refused" : "unreachable";
  }
}

/** Make sure vault keys are in memory. Cheap when cached (no network for 6 hours); never throws. */
export async function ensureVaultKeys(): Promise<void> {
  try {
    await loadAll();
  } catch {
    console.warn("[vault] load failed");
  }
}

const missingAskedAt = new Map<string, number>();
/**
 * Call when a key the code needs is not in memory. Asks the vault again at
 * most once per 5 minutes per name, so a key that does not exist cannot spam
 * the vault. Returns true when the vault was asked.
 */
export async function refreshVaultForMissingKey(name: string): Promise<boolean> {
  if (!config()) return false;
  const now = Date.now();
  if (now - (missingAskedAt.get(name) ?? 0) < MISSING_WAIT_MS) return false;
  if (missingAskedAt.size > 200) missingAskedAt.clear();
  missingAskedAt.set(name, now);
  try { await loadAll({ force: true }); } catch { console.warn("[vault] load failed"); }
  return true;
}

let rejectedAskedAt = 0;
/**
 * Call when an external API answered 401/403 for a key. Refreshes once (and
 * not again for 2 minutes); returns true when fresh keys were loaded, so the
 * caller re-reads its key and retries once.
 */
export async function refreshVaultAfterRejection(): Promise<boolean> {
  if (!config()) return false;
  const now = Date.now();
  if (now - rejectedAskedAt < REJECTED_WAIT_MS) return false;
  rejectedAskedAt = now;
  try { await loadAll({ force: true }); } catch { console.warn("[vault] load failed"); return false; }
  return MODELS.some((m) => slots[m].loadedAt >= now);
}

export type VaultModelStatus = { model: VaultModel; ok: boolean; status: number | null; keys: number; loadedAt: string | null };
/** Admin "Refresh keys": reloads both models now, even inside the failure wait. Reports counts only, never names or values. */
export async function refreshVaultKeysNow(): Promise<{ configured: boolean; models: VaultModelStatus[] }> {
  const configured = !!config();
  const started = Date.now();
  if (configured) {
    try { await loadAll({ force: true, ignoreFailureWait: true }); } catch { console.warn("[vault] load failed"); }
  }
  return {
    configured,
    models: MODELS.map((model) => {
      const slot = slots[model];
      return { model, ok: slot.loadedAt >= started, status: slot.lastStatus, keys: Object.keys(slot.keys ?? {}).length, loadedAt: slot.loadedAt ? new Date(slot.loadedAt).toISOString() : null };
    }),
  };
}
