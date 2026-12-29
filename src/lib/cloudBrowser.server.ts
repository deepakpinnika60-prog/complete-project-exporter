/**
 * Cloud browser for the AURA Web Operator.
 *
 * Browser mode: a real Chromium on Browserless (BrowserQL over plain HTTPS — works on
 * the Worker runtime). Each step reuses the same browser through `reconnect`, so
 * cookies, logins and half-filled forms survive between steps. Needs BROWSERLESS_API_KEY.
 *
 * Read mode (no key): fetches pages directly and reads text + links. Good for research
 * and price comparison; cannot click or type.
 */
import { boxCentre, pageFingerprint, ratingHint, type OpElement, type OpPage } from "./operatorCore";

const env = (k: string) => process.env[k]?.trim() ?? "";
export const hasCloudBrowser = () => !!env("BROWSERLESS_API_KEY");

const UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Mobile Safari/537.36";

/** Runs inside the page: numbers every visible control and returns a compact snapshot. */
const SNAPSHOT_JS = `
await (async () => { // adaptive wait: until the page stops changing and no loaders/skeletons show (max ~5s)
  const busy = () => !!document.querySelector('[aria-busy=true],[class*=skeleton i],[class*=shimmer i],[class*=spinner i],[class*=loader i]:not(html):not(body)') || document.readyState === 'loading';
  let prev = -1, calm = 0; const t0 = Date.now();
  await new Promise((r) => setTimeout(r, 400));
  while (Date.now() - t0 < 5000) {
    const n = (document.body?.innerText || '').length + document.querySelectorAll('*').length;
    calm = n === prev && !busy() ? calm + 1 : 0; prev = n;
    if (calm >= 2) break;
    if (calm === 0 && Date.now() - t0 > 1500 && n < 400) window.scrollBy(0, 300); // lazy pages load on scroll
    await new Promise((r) => setTimeout(r, 350));
  }
})();
try { if (/google_vignette/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); document.querySelectorAll('ins.adsbygoogle,iframe[id^=aswift],iframe[src*="googlesyndication"],[id*=google_vignette]').forEach((e) => e.remove()); const vw = innerWidth || 1, vh = innerHeight || 1; for (const e of document.querySelectorAll('body *')) { const cs = getComputedStyle(e); if (cs.position !== 'fixed' && cs.position !== 'sticky') continue; const b = e.getBoundingClientRect(); if (b.width * b.height < vw * vh * 0.5) continue; if (e.querySelector('input[type=password],form')) continue; e.remove(); } document.documentElement.style.overflow = ''; document.body.style.overflow = ''; } catch {}
const sel = 'a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=link],[role=tab],[role=option],[role=menuitem],[role=checkbox],[role=radio],[role=switch],[role=combobox],[contenteditable=true],summary,[onclick],[tabindex="0"]';
// Controls inside web components (open shadow roots) count too, and a cookie / consent bar is put away first so it cannot sit on top of the page.
const deepAll = (root, pick, acc) => { for (const e of root.querySelectorAll('*')) { if (pick(e)) acc.push(e); if (e.shadowRoot) deepAll(e.shadowRoot, pick, acc); } return acc; };
try {
  const bar = deepAll(document, (e) => /cookie|consent|gdpr|onetrust|didomi|usercentrics|cmp-|truste/i.test(String(e.id || '') + ' ' + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || '') + ' ' + (e.getAttribute('aria-label') || '')) && e.getBoundingClientRect().height > 30, []).slice(0, 12);
  const want = [/^(reject all|reject|decline|deny|necessary only|only necessary|use necessary cookies only|refuse)/i, /^(accept all|accept|allow all|allow|agree|i agree|got it|ok|okay|understood|accept (and|&) (continue|close)|accept cookies|accept all cookies)$/i];
  let done = false;
  for (const re of want) { if (done) break; for (const b of bar) { if (done) break; for (const x of deepAll(b, (e) => e.matches('button,[role=button],a,input[type=button],input[type=submit]'), [])) { const t = (x.innerText || x.value || x.getAttribute('aria-label') || '').trim(); const r = x.getBoundingClientRect(); if (t.length < 40 && re.test(t) && r.width > 2 && r.height > 2) { x.click(); done = true; break; } } } }
  if (done) await new Promise((r) => setTimeout(r, 500));
} catch (e) {}
const out = []; const boxes = {}; let i = 0; const W = innerWidth || 1, H = innerHeight || 1;
deepAll(document, (e) => e.hasAttribute('data-aura-i'), []).forEach((e) => e.removeAttribute('data-aura-i'));
const found = deepAll(document, (e) => e.matches(sel), []);
// Plain boxes that only look clickable (pointer cursor, short text, nothing clickable inside or around them) are pressable on many sites.
try { let extra = 0; for (const e of deepAll(document, (e) => !e.matches(sel) && e.children.length < 4 && !!(e.innerText || '').trim() && (e.innerText || '').trim().length < 60, [])) { if (extra >= 40) break; if (getComputedStyle(e).cursor !== 'pointer' || e.closest(sel) || e.querySelector(sel) || (e.parentElement && getComputedStyle(e.parentElement).cursor === 'pointer')) continue; found.push(e); extra++; } } catch (e) {}
// What is on screen now comes first, so a long page never pushes the visible controls off the list.
const onScreen = (e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < H && r.right > 0 && r.left < W; };
found.sort((a, b) => (onScreen(a) ? 0 : 1) - (onScreen(b) ? 0 : 1));
for (const e of found) {
  if (i >= 140) break;
  const r = e.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) continue;
  const st = getComputedStyle(e);
  if (st.visibility === 'hidden' || st.display === 'none' || st.opacity === '0') continue;
  e.setAttribute('data-aura-i', String(i));
  if (r.bottom > 0 && r.top < H && r.right > 0 && r.left < W) { const q = (v) => Math.round(v * 1000) / 10; boxes[i] = [q(Math.max(0, r.left) / W), q(Math.max(0, r.top) / H), q(Math.min(r.width, W) / W), q(Math.min(r.height, H) / H)]; }
  let l = '';
  if (e.id) { const lab = (e.getRootNode().querySelector ? e.getRootNode() : document).querySelector('label[for="' + CSS.escape(e.id) + '"]'); if (lab) l = lab.innerText.trim(); }
  if (!l) { const p = e.closest('label'); if (p) l = p.innerText.trim(); }
  const tag = e.tagName.toLowerCase();
  const type = (e.getAttribute('type') || '').toLowerCase();
  const t = (e.getAttribute('aria-label') || (tag === 'input' || tag === 'textarea' ? e.placeholder || e.name : e.innerText) || e.title || e.getAttribute('alt') || '').trim().replace(/\\s+/g, ' ');
  let tt = t;
  // A box with no name of its own (search-as-you-type dropdowns) is named by the text of the widget around it.
  if (!tt && !l && (tag === 'input' || tag === 'textarea')) { const lb = e.getAttribute('aria-labelledby'); const by = lb && (e.getRootNode().querySelector ? e.getRootNode() : document).querySelector('#' + CSS.escape(lb.split(' ')[0])); let box = e.parentElement; for (let k = 0; k < 5 && box && !(box.innerText || '').trim(); k++) box = box.parentElement; tt = ((by && by.innerText) || (box && (box.innerText || '').trim().length < 80 && box.innerText) || '').trim().replace(/\\s+/g, ' ').slice(0, 60); }
  const o = { i, tag, t: tt.slice(0, 90) };
  if (type) o.type = type;
  if (l) o.l = l.replace(/\\s+/g, ' ').slice(0, 60);
  if (e.href) o.href = String(e.href).slice(0, 160);
  const field = tag === 'input' || tag === 'textarea' || tag === 'select' || e.isContentEditable;
  const secret = field && (type === 'password' || /password|passcode|otp|one.?time|\\bpin\\b|cvv|cvc|card|security.?code|aadha|\\bpan\\b|account.?n|ifsc/i.test([t, l, e.name || '', e.id || '', e.getAttribute('autocomplete') || ''].join(' ')) || /^(one-time-code|cc-|current-password|new-password)/.test(e.getAttribute('autocomplete') || ''));
  if (secret) { o.secret = 1; if (e.value) o.filled = 1; }
  if (type === 'checkbox' || type === 'radio') o.on = e.checked ? 1 : 0;
  if (e.getRootNode() !== document) o.sh = 1;
  // Autocomplete / searchable dropdowns (react-select etc.) only accept real typing + Enter.
  if (tag === 'input' && (e.getAttribute('role') === 'combobox' || e.getAttribute('aria-autocomplete') || e.getAttribute('list') || /select__input|autocomplete|typeahead/i.test(String(e.className || '') + ' ' + String((e.parentElement && e.parentElement.className) || '')))) o.combo = 1;
  if (tag === 'button' || type === 'submit' || e.getAttribute('role') === 'button') {
    // Login buttons: in a form (or a nearby wrapper, for div-based forms) that holds a password box.
    let box = e.form || null;
    for (let p = e.parentElement, k = 0; !box && p && k < 5; p = p.parentElement, k++) if (p.querySelector('input[type=password]')) box = p;
    if (box && box.querySelector('input[type=password]')) o.login = 1;
  }
  if ((tag === 'input' || tag === 'textarea' || tag === 'select') && !secret && e.value) o.v = String(e.value).slice(0, 40);
  if (tag === 'select') o.t = (o.t + ' [' + [...e.options].slice(0, 12).map((x) => x.text.trim()).join('|') + ']').slice(0, 200);
  out.push(o); i++;
}
// Ratings drawn with CSS/icons have no text: add a short visible hint while reading, then remove it.
const hints = [];
for (const e of document.querySelectorAll('[class*="star" i],[class*="rating" i],[aria-label*="out of 5" i],[title*="out of 5" i]')) {
  if (hints.length >= 120 || (e.innerText || '').trim().length > 12) continue;
  const cls = String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || '');
  const lab = (e.getAttribute('aria-label') || e.title || '');
  const m = lab.match(/(\\d(?:\\.\\d)?)\\s*(?:out of|\\/)\\s*5/i); let h = m ? m[1] + '/5' : '';
  if (!h && /star|rating/i.test(cls)) { const w = cls.match(/\\b(one|two|three|four|five)\\b/i); if (w) h = (['one','two','three','four','five'].indexOf(w[1].toLowerCase()) + 1) + '/5'; else { const n = cls.match(/(?:star|rating)s?[-_]?(\\d)(?:[-_]?(\\d))?\\b/i); if (n) h = n[1] + (n[2] && n[2] !== '0' ? '.' + n[2] : '') + '/5'; } }
  if (!h || e.closest('[data-aura-hint]')) continue;
  const s = document.createElement('span'); s.setAttribute('data-aura-hint', '1'); s.textContent = ' [rating ' + h + '] '; e.appendChild(s); hints.push(s);
}
const bodyText = document.body ? document.body.innerText : '';
hints.forEach((s) => s.remove());
return JSON.stringify({ url: location.href, title: document.title, text: bodyText.replace(/[ \\t]+/g, ' ').replace(/\\n{3,}/g, '\\n\\n').slice(0, 7000), els: out, boxes });
`;

type BqlResult = { data?: Record<string, unknown>; errors?: { message: string }[] };

/** Session endpoints come back from the browser (via the client) — only ever send our token to Browserless itself. */
export function isBrowserlessEndpoint(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    const own = env("BROWSERLESS_URL") ? new URL(env("BROWSERLESS_URL")).hostname : "";
    return u.protocol === "https:" && (u.hostname.endsWith(".browserless.io") || (!!own && u.hostname === own));
  } catch {
    return false;
  }
}

function withToken(endpoint: string) {
  if (!isBrowserlessEndpoint(endpoint)) throw new Error("Invalid cloud browser session.");
  return `${endpoint}${endpoint.includes("?") ? "&" : "?"}token=${encodeURIComponent(env("BROWSERLESS_API_KEY"))}`;
}

/** BrowserQL call; retries briefly when Browserless is busy (429 / concurrency limit on small plans). */
async function bql(endpoint: string, query: string, variables: Record<string, unknown>): Promise<Record<string, unknown>> {
  for (let k = 0; ; k++) {
    try { return await bqlOnce(endpoint, query, variables); }
    catch (e) {
      const busy = e instanceof Error && /\b429\b|too many|concurren|rate/i.test(e.message);
      if (!busy || k >= 2) throw busy ? new Error("Cloud browser is busy right now (too many tasks at once). Try again in a minute.") : e;
      await new Promise((r) => setTimeout(r, 2500 * (k + 1)));
    }
  }
}

async function bqlOnce(endpoint: string, query: string, variables: Record<string, unknown>): Promise<Record<string, unknown>> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 45_000);
  try {
    const r = await fetch(withToken(endpoint), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
      signal: c.signal,
    });
    const j = (await r.json().catch(() => ({}))) as BqlResult;
    if (!r.ok || !j.data) throw new Error(j.errors?.[0]?.message || `Cloud browser error ${r.status}`);
    if (j.errors?.length && !j.data.snap) throw new Error(j.errors[0].message);
    return j.data;
  } finally {
    clearTimeout(t);
  }
}

/** Browser cookies (server-side only — never sent to the app) so a fresh browser can keep a cart / sign-in. */
export type Jar = { name: string; value: string; domain?: string; path?: string; secure?: boolean; httpOnly?: boolean; sameSite?: string; expires?: number }[];
export type BrowserStep = { endpoint: string; page: OpPage; shot?: string; jar?: Jar };

const TAIL = `snap: evaluate(content: $js, timeout: 15000) { value }
  shot: screenshot(type: jpeg, quality: 35, timeout: 10000) { base64 }
  jar: cookies { cookies { name value domain path secure httpOnly sameSite expires } }
  reconnect(timeout: 120000) { browserQLEndpoint }`;

/** Small plans end a cloud browser after ~2 minutes; this is the error it then returns. */
export const isDeadSession = (e: unknown) => /couldn'?t locate browser|session.*(closed|not found|ended)|target closed|browser has disconnected|error 404/i.test(e instanceof Error ? e.message : String(e));

function finish(d: Record<string, unknown>, fallbackEndpoint: string): BrowserStep {
  const snap = d.snap as { value?: string } | undefined;
  let page: OpPage = { url: "", title: "", text: "", els: [] };
  try { page = JSON.parse(String(snap?.value ?? "{}")) as OpPage; } catch { /* keep empty */ }
  const shot = (d.shot as { base64?: string } | undefined)?.base64;
  const endpoint = (d.reconnect as { browserQLEndpoint?: string } | undefined)?.browserQLEndpoint || fallbackEndpoint;
  const jar = ((d.jar as { cookies?: Jar } | undefined)?.cookies ?? []).filter((c) => c?.name && String(c.value ?? "").length < 4000).slice(0, 80);
  return { endpoint, page: { ...page, els: page.els ?? [] }, shot: shot ? `data:image/jpeg;base64,${shot}` : undefined, jar };
}

const START = () => env("BROWSERLESS_URL") || "https://production-sfo.browserless.io/chromium/bql";

/** Opens a URL — in the existing session when `endpoint` is given, otherwise a fresh browser. */
export async function browserOpen(url: string, endpoint?: string): Promise<BrowserStep> {
  const ep = endpoint || START();
  const d = await bql(ep, `mutation Open($url: String!, $js: String!) {
  goto(url: $url, waitUntil: domContentLoaded, timeout: 25000) { status }
  ${TAIL}
}`, { url, js: SNAPSHOT_JS });
  return finish(d, ep);
}

/**
 * Fresh browser that carries the old one's cookies, then reopens `url` — used when a session hits
 * the plan's time cap mid-task, so long jobs continue with the cart / sign-in usually intact.
 */
export async function browserRevive(url: string, jar: Jar, endpoint?: string): Promise<BrowserStep> {
  if (!jar.length) return browserOpen(url, endpoint);
  // With `endpoint` the cookies are added to that running browser (a kept sign-in for a site opened mid-task).
  const ep = endpoint || START();
  const cookies = jar.map((c) => ({ ...c, sameSite: /^(strict|lax|none)$/i.test(String(c.sameSite)) ? String(c.sameSite)[0].toUpperCase() + String(c.sameSite).slice(1).toLowerCase() : undefined }));
  try {
    const d = await bql(ep, `mutation Revive($c: [CookieInput]!, $url: String!, $js: String!) {
  setJar: cookies(cookies: $c) { time }
  goto(url: $url, waitUntil: domContentLoaded, timeout: 25000) { status }
  ${TAIL}
}`, { c: cookies, url, js: SNAPSHOT_JS });
    return finish(d, ep);
  } catch (e) {
    if (/busy/i.test(e instanceof Error ? e.message : "")) throw e;
    return browserOpen(url, endpoint); // a cookie the browser refused must not block the task
  }
}

const target = (i: number) => `[data-aura-i="${Math.max(0, Math.floor(i))}"]`;
/** In-page lookup of a numbered control that also reaches inside web components, where a plain selector cannot. */
const FIND = `const __find = (s) => { const walk = (r) => { const d = r.querySelector(s); if (d) return d; for (const e of r.querySelectorAll('*')) if (e.shadowRoot) { const x = walk(e.shadowRoot); if (x) return x; } return null; }; return walk(document); };\n`;

/** A click/Enter that opens a new page kills the same-request snapshot; wait, then look at the new page. */
async function settle<T extends BrowserStep>(endpoint: string, run: () => Promise<T>): Promise<T | BrowserStep> {
  try { return await run(); }
  catch (e) {
    if (!(e instanceof Error) || !/navigat|target closed|context was destroyed|detached|closed/i.test(e.message)) throw e;
    await new Promise((r) => setTimeout(r, 1800));
    return browserScript(endpoint, "return 'ok';");
  }
}

export async function browserClick(endpoint: string, index: number): Promise<BrowserStep> {
  return settle(endpoint, () => clickOnce(endpoint, index));
}

async function clickOnce(endpoint: string, index: number): Promise<BrowserStep> {
  const d = await bql(endpoint, `mutation Click($sel: String!, $js: String!) {
  click(selector: $sel, timeout: 8000) { time }
  ${TAIL}
}`, { sel: target(index), js: SNAPSHOT_JS });
  return finish(d, endpoint);
}

export async function browserType(endpoint: string, index: number, text: string, enter: boolean): Promise<BrowserStep> {
  try { return await settle(endpoint, () => typeOnce(endpoint, index, text, enter)); }
  catch (e) { if (isDeadSession(e) || /busy/i.test(e instanceof Error ? e.message : "")) throw e; return typeAlt(endpoint, index, text, enter); }
}

async function typeOnce(endpoint: string, index: number, text: string, enter: boolean): Promise<BrowserStep> {
  const clear = `${FIND}const e = __find(${JSON.stringify(target(index))}); if (e) { e.focus(); if ('value' in e) e.value = ''; } return '1';`;
  const d = await bql(endpoint, `mutation Type($sel: String!, $text: String!, $clear: String!, $js: String!) {
  clear: evaluate(content: $clear) { value }
  type(selector: $sel, text: $text, delay: [20, 60], timeout: 8000) { time }
  ${TAIL}
}`, { sel: target(index), text: enter ? `${text}\n` : text, clear, js: SNAPSHOT_JS });
  return finish(d, endpoint);
}

/** Fills several fields in one step, the way a person would (native setter + input/change events, so React/Vue forms see it). */
export async function browserFill(endpoint: string, fields: { index: number; text: string }[]): Promise<BrowserStep & { filled: number }> {
  const fill = `const fields = ${JSON.stringify(fields.map((f) => ({ sel: target(f.index), text: f.text.slice(0, 300) })))};
let n = 0;
${FIND}for (const f of fields) {
  const e = __find(f.sel); if (!e) continue;
  e.focus();
  if (e.tagName === 'SELECT') {
    const want = f.text.toLowerCase();
    const o = [...e.options].find((x) => x.text.trim().toLowerCase() === want) || [...e.options].find((x) => x.text.toLowerCase().includes(want) || x.value.toLowerCase() === want);
    if (!o) continue; e.value = o.value;
  } else if (e.type === 'checkbox' || e.type === 'radio') {
    const on = !/^(no|false|0|off|uncheck)$/i.test(f.text.trim()); if (e.checked !== on) e.click(); n++; continue;
  } else if (e.isContentEditable) { e.textContent = f.text; }
  else {
    const proto = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const set = Object.getOwnPropertyDescriptor(proto, 'value')?.set; set ? set.call(e, f.text) : (e.value = f.text);
  }
  e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); e.blur(); n++;
}
return String(n);`;
  const d = await bql(endpoint, `mutation Fill($fill: String!, $js: String!) {
  fill: evaluate(content: $fill) { value }
  ${TAIL}
}`, { fill, js: SNAPSHOT_JS });
  return { ...finish(d, endpoint), filled: Number((d.fill as { value?: string } | undefined)?.value ?? 0) };
}

/**
 * Take-over link (same idea as ChatGPT's "take control"): the user drives this exact cloud
 * browser to type passwords, OTPs or payment details. AURA takes no screenshots meanwhile and
 * never sees what is typed. The link lasts as long as the plan allows (≈2 min on free Browserless).
 */
export async function browserTakeover(endpoint: string, instructions: string): Promise<{ endpoint: string; live?: { url: string; expiresAt: number }; liveId?: string }> {
  // Free Browserless sessions last 2 min in total, so the link gets 90s there; paid plans can raise BROWSERLESS_LIVE_MS.
  const ms = Math.min(1_800_000, Math.max(30_000, Number(env("BROWSERLESS_LIVE_MS")) || 90_000));
  try {
    // No Browserless task card: AURA's own take-over screen shows the instructions and the single Done button.
    void instructions;
    const d = await bql(endpoint, `mutation Takeover($ms: Float!) {
  live: liveURL(timeout: $ms, detached: true, interactable: true, quality: 60) { liveURL liveURLId timeout }
  reconnect(timeout: 120000) { browserQLEndpoint }
}`, { ms });
    const live = d.live as { liveURL?: string; liveURLId?: string; timeout?: number } | undefined;
    const next = (d.reconnect as { browserQLEndpoint?: string } | undefined)?.browserQLEndpoint || endpoint;
    if (!live?.liveURL) return { endpoint: next };
    return { endpoint: next, liveId: live.liveURLId, live: { url: live.liveURL, expiresAt: Date.now() + Math.max(20_000, Number(live.timeout ?? ms)) } };
  } catch (e) {
    console.warn("[operator] take-over link failed:", e instanceof Error ? e.message : e);
    return { endpoint };
  }
}

/** Ends the take-over link once the user hands control back (frees the plan's live-view slot). */
export async function closeTakeover(endpoint: string, liveId?: string): Promise<string> {
  if (!liveId) return endpoint;
  try {
    const d = await bqlOnce(endpoint, `mutation CloseLive($id: String!) {
  closeLiveURL(liveURLId: $id) { __typename }
  reconnect(timeout: 120000) { browserQLEndpoint }
}`, { id: liveId });
    return (d.reconnect as { browserQLEndpoint?: string } | undefined)?.browserQLEndpoint || endpoint;
  } catch {
    return endpoint;
  }
}

/** Releases the cloud browser when a task ends (a last query without reconnect lets it close instead of idling). */
export async function browserClose(endpoint: string): Promise<void> {
  if (!endpoint) return;
  // Shrinking the keep-alive to 1s ends the session now instead of holding the plan's browser slot for 2 minutes.
  try { await bqlOnce(endpoint, `mutation Close { title { title } reconnect(timeout: 1000) { browserQLEndpoint } }`, {}); } catch { /* already gone */ }
}

/** Picks a <select> option by visible text (or value). */
export async function browserSelect(endpoint: string, index: number, option: string): Promise<BrowserStep> {
  const pick = `${FIND}const e = __find(${JSON.stringify(target(index))}); const want = ${JSON.stringify(option.toLowerCase())};
if (e && e.options) { const o = [...e.options].find((x) => x.text.trim().toLowerCase() === want) || [...e.options].find((x) => x.text.toLowerCase().includes(want) || x.value.toLowerCase() === want);
  if (o) { e.value = o.value; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return 'ok'; } }
return 'missing';`;
  const d = await bql(endpoint, `mutation Pick($pick: String!, $js: String!) {
  pick: evaluate(content: $pick) { value }
  ${TAIL}
}`, { pick, js: SNAPSHOT_JS });
  return finish(d, endpoint);
}

export async function browserScript(endpoint: string, script: string): Promise<BrowserStep> {
  const d = await bql(endpoint, `mutation Run($run: String!, $js: String!) {
  run: evaluate(content: $run) { value }
  ${TAIL}
}`, { run: script, js: SNAPSHOT_JS });
  return finish(d, endpoint);
}

// ---------------------------------------------------------------- read mode

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&#8377;/g, "₹");

/** Blocks private/internal hosts so the operator can't be pointed at internal services. */
export function isPublicUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) return false;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return false;
    if (/^(10|127|0)\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)) return false;
    if (h.startsWith("[") || h === "::1") return false;
    return h.includes(".");
  } catch {
    return false;
  }
}

/** Fetches a page and turns it into text + numbered links (no JavaScript runs). */
export async function readPage(url: string, ms = 9000): Promise<OpPage> {
  if (!isPublicUrl(url)) throw new Error("That address can't be opened.");
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "en-IN,en;q=0.9" }, signal: c.signal, redirect: "follow" });
    const html = (await r.text()).slice(0, 1_500_000);
    const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim());
    const meta = (name: string) => decode(html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']+)`, "i"))?.[1] ?? "");
    const body = html
      .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ")
      // Star ratings drawn with CSS classes / labels have no text — keep them as "[rating 5/5]".
      .replace(/<[a-z][^>]*>/gi, (tag) => {
        const cls = tag.match(/\bclass=["']([^"']*)["']/i)?.[1] ?? "";
        const lab = tag.match(/\b(?:aria-label|title)=["']([^"']*)["']/i)?.[1] ?? "";
        const h = cls || lab ? ratingHint(cls, lab) : "";
        return h ? `${tag} [rating ${h}] ` : tag;
      })
      .replace(/<(br|p|div|li|tr|h[1-6]|section|article)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " ");
    const ld = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)]
      .map((m) => m[1]).filter((x) => /"price"|"offers"/i.test(x)).join(" ").replace(/\s+/g, " ").slice(0, 1500);
    const prices = [...new Set((body.match(/(₹|Rs\.?|INR|&#8377;)\s?\d[\d,]*(\.\d+)?/g) ?? []).map(decode))].slice(0, 25).join(", ");
    const text = [ld && `STRUCTURED DATA: ${ld}`, prices && `PRICES SEEN: ${prices}`, meta("og:title"), meta("og:description"), meta("product:price:amount") && `Price: ${meta("product:price:amount")} ${meta("product:price:currency")}`]
      .filter(Boolean).join("\n") + "\n" + decode(body).replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
    const els: OpElement[] = [];
    const base = r.url || url;
    for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
      if (els.length >= 60) break;
      const label = decode(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
      if (label.length < 3) continue;
      try { els.push({ i: els.length, tag: "a", t: label.slice(0, 90), href: new URL(m[1], base).toString().slice(0, 200) }); } catch { /* skip */ }
    }
    return { url: base, title, text: text.slice(0, 7000), els };
  } finally {
    clearTimeout(t);
  }
}

// ---------------------------------------------------------------- search

export type OpSearchResult = { title: string; url: string; snippet: string };
/** Same headers a real browser tab sends, so search sites serve normal result pages. */
const SEARCH_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language": "en-IN,en;q=0.9",
  "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "document", "Sec-Fetch-Site": "none", "Upgrade-Insecure-Requests": "1",
};
const strip = (s: string) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** Keyless web search that works from servers (Yahoo results page). */
export async function yahooSearch(q: string, limit = 8): Promise<OpSearchResult[]> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 7000);
  try {
    const r = await fetch(`https://search.yahoo.com/search?p=${encodeURIComponent(q)}`, {
      headers: SEARCH_HEADERS,
      signal: c.signal,
    });
    const html = await r.text();
    const out: OpSearchResult[] = [];
    const re = /<div class="[^"]*compTitle[^"]*"[^>]*>[\s\S]*?<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<div class="[^"]*compText[^"]*"[^>]*>([\s\S]*?)<\/div>/g;
    for (const m of html.matchAll(re)) {
      let url = decode(m[1]);
      const ru = url.match(/\/RU=([^/]+)\//);
      if (ru) url = decodeURIComponent(ru[1]);
      if (!isPublicUrl(url) || /(^|\.)yahoo\.com\//.test(url.replace(/^https?:\/\//, "")) || /bing\.com\/aclick|\/aclk\?|doubleclick\.net/.test(url)) continue;
      const title = strip(m[2]).replace(/^https?:\/\/\S+(\s+›\s+\S+)*\s+/, "");
      if (!title) continue;
      out.push({ title: title.slice(0, 140), url, snippet: strip(m[3]).slice(0, 260) });
      if (out.length >= limit) break;
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}

/** Second keyless engine (Brave results page) so research never depends on one search site. */
export async function braveSearch(q: string, limit = 8): Promise<OpSearchResult[]> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 7000);
  try {
    const r = await fetch(`https://search.brave.com/search?q=${encodeURIComponent(q)}&source=web`, {
      headers: SEARCH_HEADERS,
      signal: c.signal,
    });
    if (!r.ok) return [];
    const html = await r.text();
    const out: OpSearchResult[] = [];
    for (const b of html.split(/<div class="snippet [^"]*" data-pos="\d+" data-type="web"/).slice(1)) {
      const url = decode(b.match(/<a href="(https?:\/\/[^"]+)"/)?.[1] ?? "");
      const title = strip(b.match(/class="title[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "");
      if (!url || !title || !isPublicUrl(url) || /(^|\.)brave\.com\//.test(url.replace(/^https?:\/\//, ""))) continue;
      const snippet = strip(b.match(/class="(?:generic-snippet|snippet-description|content)[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "");
      out.push({ title: title.slice(0, 140), url, snippet: snippet.slice(0, 260) });
      if (out.length >= limit) break;
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}

/** Pixel tap at a screenshot point (% of the viewport): hits canvas/SVG/custom widgets the element list misses. */
export async function browserTapAt(endpoint: string, xPct: number, yPct: number): Promise<BrowserStep> {
  const js = `const x = Math.round(innerWidth * ${Number(xPct) / 100}), y = Math.round(innerHeight * ${Number(yPct) / 100});
const e = document.elementFromPoint(x, y); if (!e) return 'none';
const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window };
for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) e.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, o));
if (typeof e.click === 'function') e.click(); else e.dispatchEvent(new MouseEvent('click', o));
if (e.focus) e.focus(); return (e.tagName || '') + ':' + (e.innerText || e.getAttribute('aria-label') || '').slice(0, 40);`;
  return settle(endpoint, () => browserScript(endpoint, js));
}

/** Second way to press an element when a real click failed or changed nothing: bring it into view and send the full press a person's finger makes, reaching inside web components. */
export async function browserClickAlt(endpoint: string, index: number): Promise<BrowserStep> {
  const js = `${FIND}const e = __find(${JSON.stringify(target(index))}); if (!e) return 'none';
e.scrollIntoView({ block: 'center', inline: 'center' }); const c = e.closest('a,button,[role=button],[onclick],label,summary') || e;
const r = c.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
const o = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, view: window, button: 0 };
for (const t of ['pointerover', 'pointerenter', 'mouseover', 'pointerdown', 'mousedown']) c.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, o));
if (c.focus) c.focus();
for (const t of ['pointerup', 'mouseup']) c.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, o));
c.click(); return 'ok';`;
  return settle(endpoint, () => browserScript(endpoint, js));
}

/** Types into a control the browser's own typing could not reach (inside a web component): sets the value the way frameworks notice, then presses Enter when asked. */
async function typeAlt(endpoint: string, index: number, text: string, enter: boolean): Promise<BrowserStep> {
  const js = `${FIND}const e = __find(${JSON.stringify(target(index))}); if (!e) return 'none';
e.scrollIntoView({ block: 'center' }); e.focus(); const v = ${JSON.stringify(text.slice(0, 600))};
if (e.isContentEditable) e.textContent = v; else { const proto = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; const set = Object.getOwnPropertyDescriptor(proto, 'value'); set && set.set ? set.set.call(e, v) : (e.value = v); }
e.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, data: v, inputType: 'insertText' })); e.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
if (${enter ? "true" : "false"}) { for (const t of ['keydown', 'keypress', 'keyup']) e.dispatchEvent(new KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, composed: true, cancelable: true })); if (e.form) { e.form.requestSubmit ? e.form.requestSubmit() : e.form.submit(); } }
return 'ok';`;
  return settle(endpoint, () => browserScript(endpoint, js));
}

/** What a press can change: the page itself plus every tick box, switch and field value on it. */
export const pressState = (p: Pick<OpPage, "url" | "text" | "els">) => `${pageFingerprint(p)}|${p.els.map((e) => `${e.on ?? ""}${e.v ?? ""}${e.filled ?? ""}`).join(",")}`;

/**
 * Presses a numbered control and makes sure the press landed. A real click first; when the site
 * refuses it (covered, off screen, inside a web component) or the page shows no change at all, the
 * scripted press follows, then a tap at the control's own spot. `how` says which one worked.
 */
export async function browserPress(endpoint: string, index: number, before?: Pick<OpPage, "url" | "text" | "els"> | null): Promise<BrowserStep & { how: "click" | "script" | "tap" | "no change" }> {
  const was = before ? pressState(before) : null;
  let step: BrowserStep;
  let how: "click" | "script" | "tap" | "no change" = "click";
  // A control inside a web component is out of reach of the browser's own click, so it goes straight to the scripted press.
  const inside = !!before?.els.find((e) => e.i === index)?.sh;
  try { if (inside) throw new Error("inside a web component"); step = await browserClick(endpoint, index); }
  catch (e) { if (isDeadSession(e) || /busy/i.test(e instanceof Error ? e.message : "")) throw e; step = await browserClickAlt(endpoint, index); how = "script"; }
  if (was === null || pressState(step.page) !== was) return { ...step, how };
  if (how === "click") {
    step = await browserClickAlt(step.endpoint, index); how = "script";
    if (pressState(step.page) !== was) return { ...step, how };
  }
  const at = boxCentre(step.page.boxes?.[String(index)]);
  if (at) {
    step = await browserTapAt(step.endpoint, at.x, at.y);
    if (pressState(step.page) !== was) return { ...step, how: "tap" };
  }
  return { ...step, how: "no change" };
}
