/**
 * MAX's private cloud computer. Each owner has ONE computer of their own that sleeps between steps and
 * wakes with its files, installed tools and Python memory intact (`ComputerHome`); callers without a
 * home (chat data questions) get a throwaway machine that ends with the run.
 * Plain HTTPS (no SDK) so it runs on Workers; the API key only ever goes to api.e2b.app,
 * and sandbox traffic only to hosts built from E2B's own sandbox id.
 */
import { computerProvider, type CloudBox, type CloudComputerProvider } from "./skycloud/skyCloudProviders.server";

const TEMPLATE = "code-interpreter-v1";
const OUT_DIR = "/home/user/output";
export const IN_DIR = "/home/user/input";
/** The owner's lasting folder on their computer: every step's files are kept here, one folder per task. */
export const DISK_DIR = "/home/user/max";
const MARK = "__MAX_FILES__";
const DISK_MARK = "__MAX_DISK__";
/** How long the owner's computer stays awake after its last use before it goes to sleep by itself. */
const AWAKE_SECS = 240;
/** Where an owner's computer is remembered, and the folder this task's files are kept in on it. */
export type ComputerHome = { load: () => Promise<string | null>; save: (id: string | null) => Promise<void>; folder: string };
export const MAX_FILES = 6;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export type RunFile = { name: string; mime: string; bytes: Uint8Array };
export type RunResult = { stdout: string; stderr: string; error: string | null; charts: Uint8Array[]; files: RunFile[] };
type Box = CloudBox & { provider: CloudComputerProvider };

export const computerAvailable = () => !!computerProvider();

const MIME: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", svg: "image/svg+xml", csv: "text/csv", txt: "text/plain", md: "text/markdown",
  json: "application/json", html: "text/html", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", pdf: "application/pdf", wav: "audio/wav", mp3: "audio/mpeg", webp: "image/webp",
};
export const mimeFor = (name: string) => MIME[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";

/** Only plain file names (no folders, no tricks) from the output folder are collected. */
export function safeFileName(n: string): string | null {
  const s = n.trim();
  return /^[\w][\w .\-]{0,80}\.[a-z0-9]{1,5}$/i.test(s) && !s.includes("..") ? s : null;
}

/** The script MAX runs: user code first, then a manifest of the files it saved. On the owner's own computer the output folder starts empty and its files are also kept in the task's lasting folder. */
export function wrapCode(code: string, folder?: string): string {
  const keep = folder && /^[\w-]{1,60}$/.test(folder) ? `${DISK_DIR}/${folder}` : "";
  const head = keep
    ? `import os, shutil\nshutil.rmtree(${JSON.stringify(OUT_DIR)}, ignore_errors=True)\nos.makedirs(${JSON.stringify(keep)}, exist_ok=True)\n`
    : "import os\n";
  const tail = keep ? `\nimport shutil as _s\n_s.copytree(${JSON.stringify(OUT_DIR)}, ${JSON.stringify(keep)}, dirs_exist_ok=True)` : "";
  return `${head}os.makedirs(${JSON.stringify(OUT_DIR)}, exist_ok=True)\nos.chdir(${JSON.stringify(OUT_DIR)})\n${code}\n
import json as _j, os as _o
print(${JSON.stringify(MARK)} + _j.dumps([f for f in sorted(_o.listdir(${JSON.stringify(OUT_DIR)})) if _o.path.isfile(_o.path.join(${JSON.stringify(OUT_DIR)}, f))]))${tail}`;
}

/** Lists what is already on the owner's computer (newest first, at most 40 files) so the code can build on it. */
const LIST_DISK = `import os, json
_r = ${JSON.stringify(DISK_DIR)}; _f = []
for _d, _, _n in os.walk(_r):
    for _x in _n:
        _p = os.path.join(_d, _x)
        try: _f.append((os.path.getmtime(_p), os.path.relpath(_p, _r), os.path.getsize(_p)))
        except OSError: pass
_f.sort(reverse=True)
print(${JSON.stringify(DISK_MARK)} + json.dumps([[p, s] for _, p, s in _f[:40]]))`;

/** Reads that listing back: "task/file.csv (12 KB)" lines. */
export function parseDisk(stdout: string): string[] {
  const at = stdout.indexOf(DISK_MARK);
  if (at < 0) return [];
  try {
    const rows = JSON.parse(stdout.slice(at + DISK_MARK.length).trim().split("\n")[0] ?? "[]") as [string, number][];
    return rows.filter((r) => typeof r[0] === "string" && !r[0].includes("..")).map(([p, n]) => `${p} (${n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`})`);
  } catch { return []; }
}

// The machine itself comes from whichever cloud computer provider is set up (src/lib/skycloud/skyCloudProviders.server.ts).
async function start(): Promise<Box> {
  const provider = computerProvider();
  if (!provider) throw new Error("MAX's computer isn't set up yet.");
  return { ...(await provider.create({ timeoutSecs: 240, template: TEMPLATE })), provider };
}

/** The owner's own computer: woken when it exists, set up once when it does not. `kept` is false when the provider cannot keep machines. */
async function startHome(home: ComputerHome, fresh = false): Promise<Box & { kept: boolean }> {
  const provider = computerProvider();
  if (!provider) throw new Error("MAX's computer isn't set up yet.");
  if (!provider.wake || !provider.createKept) return { ...(await start()), kept: false };
  const id = fresh ? null : await home.load().catch(() => null);
  if (id) {
    const box = await provider.wake(id, AWAKE_SECS).catch(() => null);
    if (box) return { ...box, provider, kept: true };
  }
  const box = await provider.createKept({ timeoutSecs: AWAKE_SECS, template: TEMPLATE });
  await home.save(box.id).catch(() => undefined);
  return { ...box, provider, kept: true };
}

async function stop(box: Box) {
  await box.provider.destroy(box.id);
}

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function execute(box: Box, code: string, ms = 90_000, signal?: AbortSignal, folder?: string, raw = false) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(`${box.host(49999)}/execute`, {
      method: "POST", signal: signal ? AbortSignal.any([signal, c.signal]) : c.signal, headers: { ...box.headers, "Content-Type": "application/json" },
      body: JSON.stringify({ code: raw ? code : wrapCode(code, folder), language: "python" }),
    });
    if (!r.ok) throw new Error(`Code run failed [${r.status}]: ${(await r.text()).slice(0, 160)}`);
    return parseExecution(await r.text());
  } finally { clearTimeout(t); }
}

/** Reads the computer's line-by-line run log into output, error, inline charts and the saved-file list. */
export function parseExecution(text: string) {
  let stdout = "", stderr = "", error: string | null = null, names: string[] = [];
  const charts: string[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    let m: { type?: string; text?: string; png?: string; name?: string; value?: string; traceback?: string };
    try { m = JSON.parse(line); } catch { continue; }
    if (m.type === "stdout") {
      const s = String(m.text ?? "");
      const at = s.indexOf(MARK);
      if (at >= 0) { try { names = JSON.parse(s.slice(at + MARK.length).trim()); } catch { names = []; } stdout += s.slice(0, at); }
      else stdout += s;
    } else if (m.type === "stderr") stderr += String(m.text ?? "");
    else if (m.type === "result" && m.png) charts.push(m.png);
    else if (m.type === "error") error = `${m.name ?? "Error"}: ${m.value ?? ""}\n${String(m.traceback ?? "").replace(/\x1b\[[0-9;]*m/g, "").slice(-1500)}`;
  }
  return { stdout: stdout.slice(-6000), stderr: stderr.slice(-2000), error, charts, names: names.map(String).map(safeFileName).filter((x): x is string => !!x).slice(0, MAX_FILES) };
}

async function readFile(box: Box, name: string): Promise<Uint8Array | null> {
  const r = await fetch(`${box.host(49983)}/files?path=${encodeURIComponent(`${OUT_DIR}/${name}`)}`, { headers: box.headers }).catch(() => null);
  if (!r?.ok) return null;
  const buf = new Uint8Array(await r.arrayBuffer());
  return buf.byteLength > 0 && buf.byteLength <= MAX_FILE_BYTES ? buf : null;
}

/**
 * Runs Python on MAX's computer. With a `home` it is the owner's own machine: `code` may be a function
 * that first gets the list of files already on it. When the code crashes, `fix` gets the traceback and
 * may return corrected code for one more try on the same machine (self-healing).
 */
export async function runOnComputer(
  code: string | ((disk: string[]) => Promise<string>), fix?: (err: string) => Promise<string | null>,
  inputs: { name: string; bytes: Uint8Array }[] = [], signal?: AbortSignal, home?: ComputerHome,
): Promise<RunResult & { code: string; kept: boolean; disk: string[] }> {
  let box: Box & { kept: boolean } = home ? await startHome(home) : { ...(await start()), kept: false };
  const folder = box.kept ? home?.folder : undefined;
  try {
    signal?.throwIfAborted();
    let disk: string[] = [];
    if (box.kept) {
      // A machine that was removed while asleep answers with an error: start a new one once instead of failing the step.
      try { disk = parseDisk((await execute(box, LIST_DISK, 20_000, signal, undefined, true)).stdout); }
      catch (e) { if (signal?.aborted || !home) throw e; box = await startHome(home, true); }
    }
    let script = typeof code === "string" ? code : await code(disk);
    if (script.trim().length < 10) throw new Error("no code written");
    if (inputs.length) await execute(box, `import os\nos.makedirs(${JSON.stringify(IN_DIR)}, exist_ok=True)`, 15_000, signal, undefined, true);
    for (const f of inputs) {
      const name = safeFileName(f.name);
      if (!name) continue;
      const fd = new FormData();
      fd.append("file", new Blob([f.bytes as BlobPart]), name);
      const r = await fetch(`${box.host(49983)}/files?path=${encodeURIComponent(`${IN_DIR}/${name}`)}`, { method: "POST", signal, headers: box.headers, body: fd });
      if (!r.ok) throw new Error(`Couldn't copy your file to MAX's computer [${r.status}]`);
    }
    let run = await execute(box, script, signal ? 45_000 : 90_000, signal, folder);
    if (run.error && fix) {
      const next = await fix(run.error).catch(() => null);
      if (next && next.trim() !== script.trim()) { script = next; run = await execute(box, script, signal ? 45_000 : 90_000, signal, folder); }
    }
    const files: RunFile[] = [];
    for (const name of run.names) {
      const bytes = await readFile(box, name);
      if (bytes) files.push({ name, mime: mimeFor(name), bytes });
    }
    // Inline charts only when the code didn't save them as files itself.
    const charts = files.some((f) => f.mime.startsWith("image/")) ? [] : run.charts.slice(0, 3).map(b64);
    return { code: script, stdout: run.stdout, stderr: run.stderr, error: run.error, charts, files, kept: box.kept, disk };
  } finally {
    // The owner's computer is left to fall asleep by itself (another step of theirs may be using it); a throwaway one ends now.
    if (!box.kept) await stop(box);
  }
}

/** Pulls the Python out of a model answer (```python fences or bare code). */
export function extractPython(raw: string): string {
  const m = raw.match(/```(?:python|py)?\s*\n([\s\S]*?)```/i);
  return (m ? m[1] : raw).trim().slice(0, 12000);
}
