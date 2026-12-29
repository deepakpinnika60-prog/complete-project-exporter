/**
 * What MAX makes besides documents: a two-host podcast episode, pictures and a small working app.
 * Each maker returns the text the rest of the team sees plus the files to save.
 */
import { clock, fileSlug, htmlFromReply, parseScript, pcmToWav, picturePrompts, PODCAST_HOSTS, PODCAST_MAX_WORDS, scriptText, wavSeconds } from "./maxMakes";
import { APP_BUILDER_DIRECTIVE } from "./appBuilder";
import { APP_KIT_GUIDE } from "./appKitGuide";

export type MadeFile = { name: string; mime: string; bytes: Uint8Array };
export type Made = { output: string; files: MadeFile[] };
type Write = (system: string, user: string, big?: boolean) => Promise<string>;

const text = (s: string) => new TextEncoder().encode(s);
const fromB64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

const PODCAST = `You write the script of a short two-host podcast episode for AURA MAX. Hosts: Maya (warm, curious, leads) and Arjun (sharp, explains, adds the numbers).
Rules: use ONLY facts from the NOTES and the GOAL — never invent news, numbers or quotes; when the notes are thin, say what is known and stop. Open with a one-line welcome naming the topic, cover the 3-5 most important points as a natural back-and-forth (short turns, plain spoken words, no lists, no links, no markdown), end with one takeaway and a goodbye. At most ${PODCAST_MAX_WORDS - 60} words in total. Speak the language the GOAL is written in (Telugu, Hindi or English), numbers written as people say them.
Reply with ONLY lines in this exact form:
MAYA: ...
ARJUN: ...`;

const TTS_MODELS = ["gemini-2.5-flash-preview-tts", "gemini-2.5-flash-tts", "gemini-2.5-pro-preview-tts"];

/** One call speaks the whole conversation in two voices; null when no voice service answers. */
async function speak(script: string): Promise<Uint8Array | null> {
  const key = process.env["GEMINI_API_KEY"]?.trim();
  if (!key) return null;
  for (const model of TTS_MODELS) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", signal: AbortSignal.timeout(150_000), redirect: "error",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Read this podcast conversation naturally, like two friendly radio hosts:\n${script}` }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { multiSpeakerVoiceConfig: { speakerVoiceConfigs: [
              { speaker: PODCAST_HOSTS[0], voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } },
              { speaker: PODCAST_HOSTS[1], voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } } },
            ] } },
          },
        }),
      });
      if (!res.ok) { console.warn(`[max] podcast voice ${model} failed (${res.status})`); continue; }
      const data = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] } }[] };
      const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (!part?.inlineData?.data) continue;
      const rate = Number(part.inlineData.mimeType?.match(/rate=(\d+)/)?.[1] ?? 24000) || 24000;
      const pcm = fromB64(part.inlineData.data);
      if (pcm.length > 48_000) return pcmToWav(pcm, rate);
    } catch (e) { console.warn(`[max] podcast voice ${model} error`, e instanceof Error ? e.message : e); }
  }
  return null;
}

export async function makePodcast(compose: Write, goal: string, title: string, notes: string): Promise<Made> {
  const lines = parseScript(await compose(PODCAST, `GOAL: ${goal}\nEPISODE: ${title}\nNOTES:\n${notes}`));
  if (lines.length < 4) throw new Error("no podcast script written");
  const script = scriptText(lines);
  const slug = fileSlug(title.replace(/^record (the )?podcast:?/i, "") || goal, "episode");
  const files: MadeFile[] = [{ name: `podcast-${slug}-script.md`, mime: "text/markdown", bytes: text(script) }];
  const wav = await speak(script);
  if (wav) files.unshift({ name: `podcast-${slug}.wav`, mime: "audio/wav", bytes: wav });
  return {
    files,
    output: `${wav
      ? `Recorded a ${clock(wavSeconds(wav.length))} two-host episode (${files[0]?.name}); it plays under Files and in the Library.`
      : `Wrote the two-host episode script (${files[0]?.name}). The recording voice was unavailable, so MAX plays it with the device's own voices — say this plainly, do not claim an audio file exists.`}\nSCRIPT:\n${script}`,
  };
}

async function gemImage(prompt: string): Promise<MadeFile | null> {
  const key = process.env["GEMINI_API_KEY"]?.trim();
  if (!key) return null;
  for (const model of ["gemini-2.5-flash-image", "gemini-3.1-flash-image"]) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", signal: AbortSignal.timeout(60_000), redirect: "error",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ parts: [{ text: `Generate an image: ${prompt}` }] }] }),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] } }[] };
      const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (part?.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? "image/png";
        return { name: "", mime, bytes: fromB64(part.inlineData.data) };
      }
    } catch { /* next model */ }
  }
  return null;
}

/** FLUX on the owner's Cloudflare account: the main picture maker when the Gemini image quota is used up. */
async function fluxImage(prompt: string): Promise<MadeFile | null> {
  const acct = process.env["CLOUDFLARE_ACCOUNT_ID"]?.trim();
  const token = process.env["CLOUDFLARE_API_TOKEN"]?.trim();
  if (!acct || !token) return null;
  for (const model of ["flux-2-dev", "flux-2-klein-9b", "flux-1-schnell"]) {
    try {
      const base = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(acct)}/ai/run/@cf/black-forest-labs/${model}`;
      let res: Response;
      if (model === "flux-1-schnell") {
        res = await fetch(base, { method: "POST", signal: AbortSignal.timeout(60_000), redirect: "error", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ prompt, steps: 8 }) });
      } else {
        const fd = new FormData();
        fd.append("prompt", prompt); fd.append("width", "1024"); fd.append("height", "1024");
        res = await fetch(base, { method: "POST", signal: AbortSignal.timeout(90_000), redirect: "error", headers: { Authorization: `Bearer ${token}` }, body: fd });
      }
      if (!res.ok) continue;
      const data = (await res.json()) as { result?: { image?: string } };
      if (data.result?.image) return { name: "", mime: "image/jpeg", bytes: fromB64(data.result.image) };
    } catch { /* next model */ }
  }
  return null;
}

/** Keyless backup so a picture request never ends empty-handed. */
async function openImage(prompt: string, seed: number): Promise<MadeFile | null> {
  try {
    const res = await fetch(`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 500))}?width=1024&height=1024&nologo=true&model=flux&seed=${seed}`, { signal: AbortSignal.timeout(70_000) });
    const mime = res.headers.get("content-type") ?? "";
    if (!res.ok || !mime.startsWith("image/")) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    return bytes.length > 2000 ? { name: "", mime: mime.split(";")[0] ?? "image/jpeg", bytes } : null;
  } catch { return null; }
}

export async function makePictures(brief: string, stepId: string): Promise<Made> {
  const prompts = picturePrompts(brief);
  const made = await Promise.all(prompts.map(async (p, k) => (await gemImage(p)) ?? (await fluxImage(p)) ?? (await openImage(p, k + 1))));
  const files = made.flatMap((f, k) => (f ? [{ ...f, name: `picture-${stepId}-${k + 1}.${f.mime.includes("png") ? "png" : f.mime.includes("webp") ? "webp" : "jpg"}` }] : []));
  if (!files.length) throw new Error("the picture services were busy");
  return { files, output: `Made ${files.length} picture${files.length > 1 ? "s" : ""} (${files.map((f) => f.name).join(", ")}) for: ${prompts.join(" | ").slice(0, 600)}. They are shown to the user under Files.` };
}

/** The parts of AURA's app-building brief that apply inside MAX, taken from the one source so the two builders cannot drift. */
function builderBrief(): string {
  const keep = ["SCOPE:", "DESIGN:", "PRODUCT JUDGMENT:", "IMPLEMENTATION:", "MOTION:", "GAMES:", "RESPONSIVE:"];
  return APP_BUILDER_DIRECTIVE.split("\n\n").filter((p) => keep.some((k) => p.startsWith(k))).join("\n\n");
}
/** The App Kit guide without what a no-network frame cannot use (photos, web fonts), and with MAX's own starting look. */
function kitGuide(): string {
  return APP_KIT_GUIDE.split("\n\n").filter((p) => !p.startsWith("PICTURES:")).join("\n\n")
    .replace('data-theme="dark" style="--h:265"', 'data-theme="light" style="--h:215"')
    .replace(/ For typography you may load up to two Google Fonts families[^\n]*?system fallback\./, "")
    .replace(/, \.k-tile \(clickable picture card\), \.k-img \([^)]*\)[^,]*, \.k-hero \([^)]*\)/, "");
}
const BUILDER = () => `MAX APP BUILDER — you are a senior product engineer and designer shipping ONE polished, complete app for the user of AURA MAX as a single HTML file.
OUTPUT: only ONE complete \`\`\`html fence containing <!doctype html>, <head> with <meta name="viewport" content="width=device-width,initial-scale=1"> and a clear <title>, all CSS in <style>, all JS in <script>. The <html> tag carries data-aura-kit (see AURA APP KIT below). No placeholders, no "TODO", no lorem ipsum, no dead buttons. Never truncate: finish every function and close every tag.

WHERE IT RUNS: inside MAX in a locked frame with NO network at all. So: no external scripts, styles, fonts or images, no fetch, no Google Fonts link, no data-photo pictures, no kit.photo, no window.aura — draw every picture, chart and illustration yourself in inline SVG or Canvas, and use the system font stack through the kit's tokens. Native alert(), confirm() and prompt() do not work: use kit.toast, kit.confirm, kit.ask and kit.dialog.
SAVING: everything the user adds or changes must still be there when they open the app again. Save with kit.store('name', initial) (or localStorage directly): here it is kept in the user's MAX account. Load at start, save after every change, and never overwrite what the user saved with starting content.
CONTENT: when the NOTES hold real facts or numbers for the app, start it with them. Never invent the user's personal data (their weights, expenses, names): start those lists empty with a designed first-use state that shows how to add the first entry. Reference content that is general knowledge (exercise names, quiz questions, recipes) should be rich and real.
LOOK: MAX is blue and white, so unless the product clearly calls for another character use data-theme="light" with style="--h:215" and follow the device with a dark variant where the kit provides it. It must look like a finished product from a design studio on a 360px phone first: one clear dominant element per screen, generous even spacing, real hierarchy, designed empty states, and feedback on every press. Phones are the main screen: the kit's bottom tab bar, large touch targets, and nothing wider than the screen at 300px: card grids use repeat(auto-fill, minmax(min(100%, 150px), 1fr)), rows of buttons and inputs wrap, long labels wrap instead of being cut. Where a card would show a photo, draw a small inline SVG illustration or icon tile in the brand colours instead.

${builderBrief()}

${kitGuide()}

QUALITY BAR: before you answer, trace the main flows in your head (first open with no data, add, edit, delete, reopen with saved data, every tab, the smallest phone) and repair what would break. A smaller complete app beats a larger broken one.`;

/** True when the page is a whole app: it ends properly and its script is not cut off mid-way. */
export function completeApp(html: string): boolean {
  if (!/<\/html>\s*$/i.test(html.trim()) || !/<\/script>/i.test(html)) return false;
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1] ?? "").join("\n");
  let depth = 0;
  // Rough balance check outside strings is enough to catch an answer that stopped in the middle of a function.
  for (const ch of scripts.replace(/(["'`])(?:\\[\s\S]|(?!\1)[^\\])*\1/g, "").replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "")) {
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
  }
  return scripts.trim().length > 200 && Math.abs(depth) <= 1;
}

export async function makeMiniApp(writeCode: Write, goal: string, title: string, brief: string, notes: string): Promise<Made> {
  const ask = `GOAL: ${goal}\nYOUR STEP: ${title} — ${brief}\nNOTES:\n${notes}`;
  const system = BUILDER();
  let html = htmlFromReply(await writeCode(system, ask, true).catch((e) => { console.warn("[max] app build failed once", e instanceof Error ? e.message : e); return ""; }));
  if (!html || !completeApp(html)) html = htmlFromReply(await writeCode(system, `${ask}\n\nYour last reply was not one complete, finished HTML page (it was missing, cut off, or its script did not close). Build a slightly smaller app this time and return the full page, finished to the last closing tag.`, true));
  if (!html || !completeApp(html)) throw new Error("no working app was written");
  const name = html.match(/<title>([^<]{2,80})<\/title>/i)?.[1]?.trim() ?? title;
  const file = `${fileSlug(name, "mini-app")}.html`;
  return { files: [{ name: file, mime: "text/html", bytes: text(html) }], output: `Built "${name}" — a working mini app saved as ${file}. The user opens it from Files or the Library with one tap and what they enter is kept. Do not paste its code in the report.` };
}

const LOOK = "You are MAX's eyes. Describe exactly what this picture shows for the task below: every food and drink with a rough portion, or every line of text, number, table row, label, product and price that is visible. Be precise and literal, never guess what is not visible, and say so when something is unclear. Plain text, under 180 words.";

/** Reads the user's attached pictures once so every later step knows what is in them. */
export async function lookAtPictures(sb: { storage: { from: (b: string) => { download: (p: string) => Promise<{ data: Blob | null }> } } }, inputs: { name: string; path: string; mime: string; size: number }[], goal: string): Promise<string> {
  const pics = inputs.filter((f) => /^image\/(png|jpe?g|webp)$/i.test(f.mime) && f.size < 6_000_000).slice(0, 3);
  if (!pics.length) return "";
  const { visionLook } = await import("./operatorBrain.server");
  const out: string[] = [];
  for (const f of pics) {
    try {
      const { data } = await sb.storage.from("max-artifacts").download(f.path);
      if (!data) continue;
      const bytes = new Uint8Array(await data.arrayBuffer());
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const seen = await visionLook(`data:${f.mime};base64,${btoa(bin)}`, LOOK, `TASK: ${goal.slice(0, 600)}`, { maxTokens: 600 });
      if (seen) out.push(`### ${f.name}\n${seen}`);
    } catch (e) { console.warn("[max] picture look failed", e instanceof Error ? e.message : e); }
  }
  return out.join("\n\n");
}
