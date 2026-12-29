import { z } from "zod";
import type { MaxArtifact, MaxInput, MaxLog, MaxNote, MaxStep } from "./maxCore";

export const MAX_WORKSPACE_PREFIX = "[MAX Workspace] ";
/** The voices MAX can speak with on a call. */
export const MAX_VOICE_IDS = ["Charon", "Puck", "Kore", "Aoede", "Leda", "Fenrir", "Orus", "Zephyr"] as const;
export const MAX_RULE_PREFIX = "[MAX Rule] ";
export const workspaceRecordSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("conversation"), title: z.string().trim().min(1).max(120) }),
  z.object({
    kind: z.literal("employee"),
    employeeId: z.enum(["ecommerce", "recruitment", "support", "sdr", "finance", "travel", "marketing", "logistics"]),
    config: z.object({
      business: z.string().max(200), systems: z.string().max(200),
      limit: z.string().max(200), rules: z.string().max(200), autopilot: z.boolean(),
    }),
  }),
  z.object({
    kind: z.literal("reminder"),
    title: z.string().trim().min(1).max(200),
    dueAt: z.string().datetime(),
    status: z.enum(["scheduled", "due", "done", "cancelled"]),
  }),
  z.object({
    kind: z.literal("goal"),
    title: z.string().trim().min(1).max(200),
    notes: z.string().max(2000),
    status: z.enum(["active", "paused", "done"]),
    target: z
      .string()
      .refine(
        (v) =>
          !v ||
          (/^\d{4}-\d{2}-\d{2}$/.test(v) &&
            !Number.isNaN(Date.parse(v)) &&
            new Date(v).toISOString().slice(0, 10) === v),
        "Choose a valid date",
      ),
  }),
  z.object({
    kind: z.literal("prefs"),
    agentName: z.string().trim().min(1).max(24),
    theme: z.enum(["clay", "blue", "sky", "black", "sand", "periwinkle", "lilac", "pink", "peach"]),
    notify: z.boolean(),
    reactions: z
      .record(z.string().max(60), z.string().max(8))
      .refine((v) => Object.keys(v).length <= 300, "Too many reactions"),
    likes: z.array(z.string().uuid()).max(300),
    hidden: z.array(z.string().uuid()).max(300).default([]),
    goalView: z
      .object({ subtitles: z.boolean(), trackingFirst: z.boolean(), completed: z.boolean() })
      .default({ subtitles: true, trackingFirst: true, completed: false }),
    mode: z.enum(["system", "light", "dark"]).default("system"),
    avatarSize: z.enum(["small", "medium", "large"]).default("medium"),
    avatarBg: z.enum(["none", "blue", "mint", "peach", "lilac", "sand"]).default("none"),
    askAlways: z.boolean().default(false),
    appPerms: z
      .record(
        z.string().max(80),
        z.object({ read: z.enum(["allow", "deny"]), write: z.enum(["ask", "deny"]) }),
      )
      .refine((v) => Object.keys(v).length <= 100, "Too many app permissions")
      .default({}),
    soul: z.string().max(3000).default(""),
    feedPrompt: z.string().max(400).default(""),
    voice: z.enum(MAX_VOICE_IDS).default("Charon"),
    liveAvatar: z.boolean().default(true),
    callView: z.enum(["voice", "beside", "full"]).default("beside"),
    voiceIntro: z.boolean().default(false),
    keepSignins: z.boolean().default(false),
  }),
  z.object({
    kind: z.literal("call"),
    conversationId: z.string().uuid().nullable(),
    seconds: z.number().int().min(0).max(86400),
    turns: z
      .array(z.object({ who: z.enum(["you", "max"]), text: z.string().min(1).max(700) }))
      .min(1)
      .max(80),
  }),
  // The three kinds below are written by the server only (see SERVER_ONLY_KINDS).
  z.object({
    kind: z.literal("secret"),
    type: z.enum(["login", "traveller", "note"]),
    label: z.string().trim().min(1).max(80),
    site: z.string().trim().max(200),
    username: z.string().trim().max(200),
    sealed: z.string().min(1).max(2400),
  }),
  z.object({ kind: z.literal("invite"), code: z.string().regex(/^[A-Z2-9]{8}$/) }),
  z.object({ kind: z.literal("referral"), code: z.string().regex(/^[A-Z2-9]{8}$/) }),
  z.object({
    kind: z.literal("link"),
    taskId: z.string().uuid(),
    conversationId: z.string().uuid().nullable(),
    goalId: z.string().uuid().nullable(),
  }),
]);
export type WorkspaceRecord = z.infer<typeof workspaceRecordSchema>;
export type WorkspaceRow = WorkspaceRecord & { id: string; created_at: string };
export type MaxConversation = Extract<WorkspaceRow, { kind: "conversation" }>;
export type MaxObjective = Extract<WorkspaceRow, { kind: "goal" }>;
export type MaxReminder = Extract<WorkspaceRow, { kind: "reminder" }>;
export type MaxEmployeeSetup = Extract<WorkspaceRow, { kind: "employee" }>;
export type MaxPrefs = Extract<WorkspaceRecord, { kind: "prefs" }>;
/** What was said on one voice call, kept in the chat as text. */
export type MaxCall = Extract<WorkspaceRow, { kind: "call" }>;
export type MaxCallTurn = MaxCall["turns"][number];
/** Trims a call to what is stored: non-empty lines, each cut to size, the newest 80. */
export function callTurns(turns: { who: "you" | "max"; text: string }[]): MaxCallTurn[] {
  return turns
    .map((t) => ({ who: t.who, text: t.text.trim().slice(0, 700) }))
    .filter((t) => t.text)
    .slice(-80);
}
/** A saved login or detail. `sealed` is ciphertext; only the server can open it, for its owner. */
export type MaxSecret = Extract<WorkspaceRow, { kind: "secret" }>;
/** Records a screen may never write directly: the server encrypts, issues or checks them. */
export const SERVER_ONLY_KINDS: readonly WorkspaceRecord["kind"][] = ["link", "secret", "invite", "referral"];
export const MAX_SECRET_LIMIT = 50;
export type MaxTheme = MaxPrefs["theme"];
/** One row per account: the agent's name, chat colour, alerts, reactions and liked posts. */
export const DEFAULT_MAX_PREFS: MaxPrefs = {
  kind: "prefs",
  agentName: "MAX",
  theme: "clay",
  notify: false,
  reactions: {},
  likes: [],
  hidden: [],
  goalView: { subtitles: true, trackingFirst: true, completed: false },
  mode: "system",
  avatarSize: "medium",
  avatarBg: "none",
  askAlways: false,
  appPerms: {},
  soul: "",
  feedPrompt: "",
  voice: "Charon",
  liveAvatar: true,
  callView: "beside",
  voiceIntro: false,
  keepSignins: false,
};
/** What the morning brief asks for until the owner rewrites it. */
export const DEFAULT_FEED_PROMPT =
  "Bring together today's calendar, the emails that need me and my next steps in one short brief";
export type MaxAppPerm = MaxPrefs["appPerms"][string];
export const DEFAULT_APP_PERM: MaxAppPerm = { read: "allow", write: "ask" };
/** What a task may do in one connected app. "Always ask" stops background tasks reading any app;
 * a change is never made without the owner's approval, so the only stricter choice is to block it. */
export function appAllowed(
  prefs: Pick<MaxPrefs, "askAlways" | "appPerms">,
  key: string,
  kind: "read" | "write",
): boolean {
  const perm = prefs.appPerms[key] ?? DEFAULT_APP_PERM;
  return kind === "read" ? !prefs.askAlways && perm.read !== "deny" : perm.write !== "deny";
}
/** The persona MAX follows until the owner rewrites it. */
export const DEFAULT_MAX_SOUL = [
  "Be genuinely helpful, not performatively helpful. Skip the filler and get to the work.",
  "Have opinions. When one option is clearly better, say so and say why.",
  "Be resourceful before asking. Read, search and check first; ask only what only the owner knows.",
  "Earn trust through accuracy. Give sources, say what was not checked, never invent a fact.",
  "Respect the owner's accounts. Read freely, and ask before sending, creating or changing anything.",
].join("\n");
/** Tapping the same emoji again removes it; the oldest reactions drop off past the stored limit. */
export function withReaction(prefs: MaxPrefs, key: string, emoji: string): MaxPrefs {
  const reactions = { ...prefs.reactions };
  if (reactions[key] === emoji) delete reactions[key];
  else {
    delete reactions[key];
    reactions[key] = emoji;
  }
  const keys = Object.keys(reactions);
  for (const old of keys.slice(0, Math.max(0, keys.length - 300))) delete reactions[old];
  return { ...prefs, reactions };
}
export function withLike(prefs: MaxPrefs, taskId: string): MaxPrefs {
  const likes = prefs.likes.includes(taskId)
    ? prefs.likes.filter((id) => id !== taskId)
    : [...prefs.likes, taskId].slice(-300);
  return { ...prefs, likes };
}
/** Takes a finished post out of the Feed. The task and its files stay in the chat and the Library. */
export function withHidden(prefs: MaxPrefs, taskId: string): MaxPrefs {
  return prefs.hidden.includes(taskId) ? prefs : { ...prefs, hidden: [...prefs.hidden, taskId].slice(-300) };
}
/** Why a post is in the Feed, in one plain sentence. */
export function feedPostReason(task: Pick<AuraMaxTask, "status" | "repeat" | "parent_id">, liked: boolean): string {
  const from = task.repeat ? `a ${task.repeat} task you scheduled` : task.parent_id ? "a follow-up you asked for" : "a task you gave MAX";
  const state =
    task.status === "done"
      ? "finished"
      : task.status === "failed"
        ? "needs your attention"
        : task.status === "cancelled"
          ? "was stopped"
          : "is running now";
  return `This is ${from}, and it ${state}.${liked ? " You liked it." : ""}`;
}
export type MaxTaskLink = Extract<WorkspaceRow, { kind: "link" }>;
export type MaxRule = { id: string; text: string; created_at: string };
export type MaxWorkspaceData = { records: WorkspaceRow[]; rules: MaxRule[]; hasMore: boolean };
export type AuraMaxTask = {
  id: string;
  goal: string;
  status: string;
  plan: MaxStep[];
  log: MaxLog[];
  result: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
  parent_id: string | null;
  artifacts: MaxArtifact[];
  notes: MaxNote[];
  inputs: MaxInput[];
  suggestions: string[];
  repeat: "daily" | "weekly" | null;
  next_run_at: string | null;
  share_id: string | null;
  lease_until?: string | null;
};
export const workspaceBodySchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("links"), taskIds: z.array(z.string().uuid()).max(40) }),
  z.object({ op: z.literal("list"), offset: z.number().int().min(0).max(100000).default(0) }),
  z.object({
    op: z.literal("save"),
    id: z.string().uuid().optional(),
    record: workspaceRecordSchema,
  }),
  z.object({ op: z.literal("delete"), id: z.string().uuid() }),
  z.object({ op: z.literal("reset"), confirm: z.literal("RESET") }),
  z.object({
    op: z.literal("secret_save"),
    type: z.enum(["login", "traveller", "note"]),
    label: z.string().trim().min(1).max(80),
    site: z.string().trim().max(200).default(""),
    username: z.string().trim().max(200).default(""),
    secret: z.string().min(1).max(500),
  }),
  z.object({ op: z.literal("secret_reveal"), id: z.string().uuid() }),
  z.object({ op: z.literal("invite") }),
  z.object({ op: z.literal("redeem"), code: z.string().trim().toUpperCase().regex(/^[A-Z2-9]{8}$/) }),
  z.object({
    op: z.literal("rule"),
    id: z.string().uuid().optional(),
    text: z.string().trim().min(1).max(1000),
  }),
]);
export function encodeWorkspace(record: WorkspaceRecord) {
  const parsed = workspaceRecordSchema.parse(record);
  if (parsed.kind === "reminder") {
    const { dueAt, ...rest } = parsed;
    return MAX_WORKSPACE_PREFIX + JSON.stringify({ dueAt: new Date(dueAt).toISOString(), ...rest });
  }
  return MAX_WORKSPACE_PREFIX + JSON.stringify(parsed);
}
export function decodeWorkspace(row: {
  id: string;
  content: string;
  created_at: string;
}): WorkspaceRow | null {
  if (!row.content.startsWith(MAX_WORKSPACE_PREFIX)) return null;
  try {
    const record = workspaceRecordSchema.safeParse(
      JSON.parse(row.content.slice(MAX_WORKSPACE_PREFIX.length)),
    );
    return record.success ? { ...record.data, id: row.id, created_at: row.created_at } : null;
  } catch {
    return null;
  }
}
/** Follow-up/rerun tasks inherit the nearest stored link. A broken or cyclic chain terminates safely. */
export function taskLink(
  task: AuraMaxTask,
  tasks: AuraMaxTask[],
  links: MaxTaskLink[],
): MaxTaskLink | null {
  const visited = new Set<string>();
  let item: AuraMaxTask | undefined = task;
  while (item && !visited.has(item.id)) {
    visited.add(item.id);
    const found = links.find((x) => x.taskId === item?.id);
    if (found) return found;
    item = tasks.find((x) => x.id === item?.parent_id);
  }
  return null;
}
export function conversationTasks(
  tasks: AuraMaxTask[],
  links: MaxTaskLink[],
  conversationId: string | null,
) {
  return tasks
    .filter((t) => (taskLink(t, tasks, links)?.conversationId ?? null) === conversationId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}
export function goalTasks(tasks: AuraMaxTask[], links: MaxTaskLink[], goalId: string) {
  return tasks.filter((t) => taskLink(t, tasks, links)?.goalId === goalId);
}
export const MAX_UPLOAD_STEP = "your-upload";
export function libraryFiles(tasks: AuraMaxTask[], query: string, type: string) {
  const seen = new Set<string>();
  const entries: { task: AuraMaxTask; file: MaxArtifact }[] = [];
  for (const task of tasks)
    for (const file of [
      ...(task.artifacts ?? []),
      // Files the owner attached sit beside the ones MAX made.
      ...(task.inputs ?? []).map((f) => ({ ...f, step: MAX_UPLOAD_STEP })),
    ]) {
      if (seen.has(file.path)) continue;
      seen.add(file.path);
      const category = file.mime.startsWith("image/")
        ? "images"
        : /spreadsheet|csv|excel/.test(file.mime) || /\.(xlsx?|csv)$/i.test(file.name)
          ? "data"
          : "documents";
      const media = category === "images" || file.mime.startsWith("video/") || file.mime.startsWith("audio/");
      if (
        (type === "all" ||
          type === category ||
          (type === "media" && media) ||
          (type === "files" && !media)) &&
        `${file.name} ${task.goal}`.toLowerCase().includes(query.toLowerCase())
      )
        entries.push({ task, file });
    }
  return entries;
}

/** A continuous conversation uses only its own most recent task; a fresh task starts without ancestry. */
export function conversationParent(
  tasks: AuraMaxTask[],
  links: MaxTaskLink[],
  chat: string | null,
  fresh: boolean,
): AuraMaxTask | null {
  if (fresh) return null;
  return conversationTasks(tasks, links, chat).at(-1) ?? null;
}
