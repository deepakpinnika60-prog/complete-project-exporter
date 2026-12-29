/**
 * MAX does a website job itself on the cloud browser: open, read, fill, click, verify, recover.
 * It stops (never presses) at final submit/pay/book and at password/OTP — those stay in the approval queue.
 * A look-up (`read`) only searches and reads: it never signs in, submits or pays, and has nothing to resume.
 * With `userId`, a site the owner chose to stay signed in on opens already signed in.
 */
import { parseAction, formState, unfilledFields, pageFingerprint, isSecretField, type OpPage } from "@/lib/operatorCore";
import { judgeAction, proofOf } from "@/lib/maxWebExec";
import { excerpt } from "@/lib/maxCore";
import { siteKey } from "@/lib/maxSessions";

const PLANNER = `You are AURA MAX doing a website job for the user. Each turn you get the JOB, HISTORY and the CURRENT PAGE (text, numbered ELEMENTS, form state).
Return ONLY JSON: {"thought":"short","action":"open|click|type|fill|select|scroll|back|done", ...}
open {"url"}, click {"index"}, type {"index","text","enter"}, fill {"fields":[{"index","text"}]}, select {"index","text"}, done {"text":"what was done + evidence"}.
Fill every field the job gives. Never invent personal data. If the next needed press is the final Submit/Pay/Book, reply done and say it is ready for the user's approval.`;

const READER = `You are AURA MAX looking something up on a website for the user, in a real browser. Each turn you get the JOB, HISTORY and the CURRENT PAGE (text, numbered ELEMENTS, form state).
Return ONLY JSON: {"thought":"short","action":"open|click|type|fill|select|scroll|back|done", ...}
open {"url"}, click {"index"}, type {"index","text","enter"}, fill {"fields":[{"index","text"}]}, select {"index","text"}, done {"text":"the facts found"}.
This is a LOOK-UP: search, filter, choose dates, open results and read. Never sign in, never create an account, never enter personal data, and never press a button that books, orders, pays, applies or sends. As soon as the page shows what the job asks for, reply done and copy the facts exactly as the page shows them (names, prices, times, availability, dates). If the site blocks you or wants a sign-in first, reply done and say that plainly.`;

export type WebRun = { status: "done" | "waiting" | "unverified" | "failed"; summary: string; url: string; proof?: string; /** What the page showed (look-ups). */ text?: string; resume?: { endpoint: string; url: string; history: string[]; secret?: boolean } };

export async function runWebJob(job: string, maxSteps = 8, opts: { userId?: string; read?: boolean } = {}): Promise<WebRun> {
  const cb = await import("@/lib/cloudBrowser.server");
  if (!cb.hasCloudBrowser()) return { status: "failed", summary: "The cloud browser is not set up, so this stays in your approval list.", url: "" };
  const { operatorLLM } = await import("@/lib/operatorBrain.server");
  const read = opts.read === true;
  const uid = opts.userId;
  const sessions = uid ? await import("@/lib/maxSessions.server") : null;
  // Sites whose kept sign-in is in this browser; each site is looked up once.
  const kept = new Set<string>(); const asked = new Set<string>();
  const keptJar = async (url: string) => {
    const k = siteKey(url);
    if (!sessions || !uid || !k || asked.has(k)) return null;
    asked.add(k);
    const j = await sessions.loadSiteSession(uid, url).catch(() => null);
    if (j) kept.add(k);
    return j;
  };
  const first = job.match(/https?:\/\/[^\s)]+/)?.[0] ?? `https://duckduckgo.com/html/?q=${encodeURIComponent(job.slice(0, 120))}`;
  const j0 = await keptJar(first);
  let step = j0 ? await cb.browserRevive(first, j0) : await cb.browserOpen(first);
  let ep = step.endpoint; let page: OpPage = step.page; let jar = step.jar ?? [];
  const history: string[] = [j0 ? `opened ${first} with the owner's kept sign-in for this site` : `opened ${first}`]; const seen: string[] = [];
  let result: WebRun = { status: "failed", summary: "Ran out of steps.", url: page.url };
  let settled = false;
  try {
    for (let n = 0; n < maxSteps; n++) {
      const els = JSON.stringify(page.els.slice(0, 90).map((e) => ({ i: e.i, tag: e.tag, type: e.type, t: e.t, l: e.l, v: e.v, ...(e.on !== undefined ? { on: e.on } : {}), ...(e.secret ? { secret: 1 } : {}) })));
      const raw = await operatorLLM("plan", read ? READER : PLANNER, `JOB: ${job}\nHISTORY:\n${history.slice(-12).join("\n")}\nCURRENT PAGE: ${page.url}\n${page.title}\nTEXT: ${page.text.slice(0, 2500)}\nFORM: ${formState(page.els)}\nELEMENTS: ${els.slice(0, 6500)}`, { maxWaitMs: 15_000 }).catch(() => "");
      const a = parseAction(raw);
      if (a.invalid) { history.push("reply unreadable — asked again"); continue; }
      if (a.action === "done" && read) {
        // A look-up ends with what was read; the page's own words travel with it so the next step can check them.
        result = { status: "done", summary: (a.text ?? "").trim().slice(0, 1500) || "MAX read the page.", url: page.url, text: excerpt(page.text, job, 1800) };
        settled = true; break;
      }
      if (a.action === "done") { const proof = proofOf(page.text) ?? undefined; const wait = /approv|ready/i.test(a.text ?? "");
        settled = true;
        // "Done" only with proof on the page (confirmation words / reference number); otherwise the user checks it.
        if (!wait && !proof) { result = { status: "unverified", summary: `${a.text ?? "Finished"} — but the page shows no confirmation, so please check it.`, url: page.url, resume: { endpoint: ep, url: page.url, history: history.slice(-12) } }; break; }
        // A job that stops for approval has not pressed the last button, whatever wording the model chose.
        const said = a.text ?? "Finished.";
        result = { status: wait ? "waiting" : "done", summary: wait && /\b(submitted|booked|paid|ordered|sent|placed)\b/i.test(said) ? "Everything is filled in; the final button is waiting for your approval." : said, url: page.url, ...(proof ? { proof } : {}), ...(wait ? { resume: { endpoint: ep, url: page.url, history: history.slice(-12) } } : {}) }; break; }
      const v = judgeAction(a, page);
      if (read && v === "stop-approval") { history.push("that button books, pays or submits — not allowed in a look-up; read the page or use another control"); continue; }
      if (read && v === "stop-secret") {
        result = { status: "waiting", summary: "This site asks for a sign-in before it shows this. Sign in there once yourself in MAX's browser with “Stay signed in on websites” turned on, and MAX can read it next time.", url: page.url, text: excerpt(page.text, job, 1200) };
        settled = true; break;
      }
      if (v === "stop-approval") { settled = true; result = { status: "waiting", summary: "Everything is filled; the final button needs your approval.", url: page.url, resume: { endpoint: ep, url: page.url, history: history.slice(-12) } }; break; }
      if (v === "stop-secret" && a.action === "fill") {
        // Fill what MAX may type (name, email, user name) before stopping, so the owner only has to add the private part.
        const open = (a.fields ?? []).filter((f) => !isSecretField(page.els.find((e) => e.i === f.index)));
        if (open.length) { try { step = await cb.browserFill(ep, open); ep = step.endpoint; page = step.page; history.push(`filled ${open.length} field(s); left the private one(s) for the owner`); } catch { /* the owner fills these too */ } }
      }
      if (v === "stop-secret") { settled = true; result = { status: "waiting", summary: "The site asks for a password/OTP — please take control for that part.", url: page.url, resume: { endpoint: ep, url: page.url, history: history.slice(-12), secret: true } }; break; }
      if (v === "bad") { history.push(`${a.action} not allowed here`); continue; }
      let note = "";
      try {
        if (a.action === "open" && a.url && cb.isPublicUrl(a.url)) {
          // A site opened mid-job gets the owner's kept sign-in added to this same browser.
          const j = await keptJar(a.url);
          step = j ? await cb.browserRevive(a.url, j, ep) : await cb.browserOpen(a.url, ep);
          if (j) note = "ok, with the owner's kept sign-in";
        }
        else if (a.action === "click") { const pr = await cb.browserPress(ep, a.index ?? -1, page); step = pr; if (pr.how === "no change") note = "the press changed nothing on the page — pick another control or scroll"; else if (pr.how !== "click") note = `pressed with the backup way (${pr.how})`; }
        else if (a.action === "type") step = await cb.browserType(ep, a.index ?? -1, a.text ?? "", !!a.enter);
        else if (a.action === "select") step = await cb.browserSelect(ep, a.index ?? -1, a.text ?? "");
        else if (a.action === "fill") {
          const want = a.fields ?? []; step = await cb.browserFill(ep, want);
          const miss = unfilledFields(want, step.page); if (miss.length) history.push(`still empty after fill: ${miss.join(", ")}`);
        } else if (a.action === "scroll") step = await cb.browserScript(ep, "window.scrollBy(0, innerHeight*0.8); return 'ok';");
        else if (a.action === "back") step = await cb.browserScript(ep, "history.back(); return 'ok';");
        else continue;
        ep = step.endpoint; page = step.page; if (step.jar?.length) jar = step.jar;
        history.push(`${a.action}${a.index !== undefined ? ` #${a.index}` : ""} ${note || "ok"} → ${page.url}`);
        const fp = pageFingerprint(page); if (seen.filter((s) => s === fp).length >= 2) history.push("page did not change — try another way"); seen.push(fp);
      } catch (e) {
        if (cb.isDeadSession(e)) { step = await cb.browserRevive(page.url || first, jar); ep = step.endpoint; page = step.page; history.push("browser restarted with same cookies"); }
        else history.push(`${a.action} failed: ${(e instanceof Error ? e.message : "error").slice(0, 80)}`);
      }
    }
    // A look-up that used all its steps still hands over what the last page shows, marked as not confirmed.
    if (read && !settled && page.text.trim().length > 200) result = { status: "unverified", summary: "MAX did not reach a clear answer in the steps it had; this is what the last page it opened shows.", url: page.url, text: excerpt(page.text, job, 1800) };
  } finally {
    // A kept sign-in is refreshed with the cookies the site handed out during this visit.
    if (sessions && uid && kept.size && jar.length) for (const k of kept) await sessions.saveSiteSession(uid, `https://${k}/`, jar).catch(() => null);
    if (!result.resume) await cb.browserClose(ep).catch(() => {}); // a waiting job keeps its browser so the user resumes the same page
  }
  return result;
}
