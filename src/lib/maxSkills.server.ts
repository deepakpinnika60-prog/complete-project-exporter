/**
 * What MAX makes besides documents: a two-host podcast episode, pictures and a small working app.
 * Each maker returns the text the rest of the team sees plus the files to save.
 */
import { clock, fileSlug, htmlFromReply, parseScript, pcmToWav, picturePrompts, PODCAST_HOSTS, PODCAST_MAX_WORDS, scriptText, wavSeconds } from "./maxMakes";

export type MadeFile = { name: string; mime: string; bytes: Uint8Array };
export type Made = { output: string; files: MadeFile[] };
type Write = (system: string, user: string) => Promise<string>;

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

const BUILDER = `You build ONE small working app for AURA MAX as a single self-contained HTML file (inline <style> and <script>, no external files, fonts, images or network calls — the page runs offline in a locked frame).
What to build: exactly the tracker, dashboard, calculator, planner, quiz or mini-game the GOAL asks for, complete and usable on a phone first: it must fit a 300px wide screen with no sideways scrolling (rows of inputs wrap or stack, box-sizing:border-box everywhere, min 44px touch targets) and grow up to desktop. When the NOTES hold real facts or numbers for it, start the app with them filled in; never invent data — leave it empty with a friendly first-use hint instead.
Look: clean blue and white (page #f6f9fc, cards #ffffff, text #142033, accent #3b78d8, soft borders #dce6f2, 14px radius, system-ui font), dark mode via prefers-color-scheme (page #0d1420, cards #16202f, accent #6ba6ff).
Saving: anything the user adds must survive closing the app. Use ONLY this async storage (localStorage and cookies do not exist here): await window.maxStore.get("state") returns the saved value or null; await window.maxStore.set("state", value) saves any JSON value. Load once at start, save after every change, and keep working in memory when window.maxStore is missing.
No alert()/prompt()/confirm(). No placeholder buttons — every control works. Put a clear <title>.
Reply with only the page in a \`\`\`html block.`;

export async function makeMiniApp(writeCode: Write, goal: string, title: string, brief: string, notes: string): Promise<Made> {
  const ask = `GOAL: ${goal}\nYOUR STEP: ${title} — ${brief}\nNOTES:\n${notes}`;
  let html = htmlFromReply(await writeCode(BUILDER, ask));
  if (!html) html = htmlFromReply(await writeCode(BUILDER, `${ask}\n\nYour last reply was not one complete HTML page with a script. Return the full page.`));
  if (!html) throw new Error("no working app was written");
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
