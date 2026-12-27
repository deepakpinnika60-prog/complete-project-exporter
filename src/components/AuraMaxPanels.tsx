import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowRight,
  Brain,
  Building2,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronRight,
  Circle,
  CircleDot,
  DollarSign,
  FileText,
  Fingerprint,
  FolderOpen,
  Heart,
  Laptop,
  Layers,
  List,
  Loader2,
  Pencil,
  Share,
  MessageCircle,
  Palette,
  Plug,
  Plus,
  Search,
  ShieldCheck,
  Target,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { AuraMaxConnectors } from "./AuraMaxConnectors";
import { AuraMaxBrand } from "./AuraMaxBrand";
import { MaxBubble } from "./AuraMaxSettings";
import { MaxSelfPanel } from "./MaxSelfPanel";
import { ApprovalQueue } from "./MaxEmployees";
import { splitHandoffs, employeeLabel } from "@/lib/maxEmployees";
import { isActive } from "@/lib/maxCore";
import {
  goalTasks,
  libraryFiles,
  type AuraMaxTask,
  type MaxObjective,
  type MaxRule,
  type MaxTaskLink,
  type WorkspaceRecord,
} from "@/lib/auraMaxWorkspace";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { maxFeedPulse, maxScheduledTasks } from "@/lib/auraMaxFeed";

export function MaxSectionTitle({
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mx-page-title">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  );
}
export function MaxEmpty({
  Icon = FolderOpen,
  title,
  text,
  children,
}: {
  Icon?: typeof FolderOpen;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="mx-empty">
      <Icon size={26} />
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}
export function MaxTaskCard({ task, onOpen }: { task: AuraMaxTask; onOpen: (id: string) => void }) {
  const live = isActive(task.status);
  const completed = task.plan.filter((s) => s.status === "done").length;
  return (
    <button type="button" className="mx-task-card" onClick={() => onOpen(task.id)}>
      <span className={`mx-task-icon ${live ? "mx-live" : ""}`}>
        {live ? (
          <Loader2 size={18} />
        ) : task.status === "done" ? (
          <Check size={18} />
        ) : (
          <Circle size={18} />
        )}
      </span>
      <span className="mx-task-copy">
        <strong>{employeeLabel(task.goal)}</strong>
        <small>
          {task.status === "done"
            ? "Completed"
            : task.status === "cancelled"
              ? "Stopped"
              : task.status === "failed"
                ? "Needs attention"
                : "In progress"}{" "}
          ·{" "}
          {new Date(task.created_at).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
          })}
          {task.artifacts.length ? ` · ${task.artifacts.length} files` : ""}
        </small>
        {live && task.plan.length > 0 && (
          <span className="mx-track">
            <span style={{ width: `${(completed / task.plan.length) * 100}%` }} />
          </span>
        )}
      </span>
      <ChevronRight size={18} />
    </button>
  );
}
/** A short plain-text taste of a result: its opening sentences, never headings or table rows. */
export function maxResultPreview(result: string): string {
  const clean = (text: string) =>
    text
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[#*_`>|]+|-{2,}/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 260);
  const prose = result
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !/^(#|\||[-=*_]{3,}$)/.test(line))
    .slice(0, 3)
    .join(" ");
  return clean(prose) || clean(result);
}
const postAge = (iso: string) => {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};
/** One task in the Feed, laid out as a post: what it is, a taste of the result, then Discuss. */
export function MaxFeedPost({
  task,
  onOpen,
  liked,
  onLike,
}: {
  task: AuraMaxTask;
  onOpen: (id: string) => void;
  liked?: boolean;
  onLike?: (id: string) => void;
}) {
  const live = isActive(task.status);
  const completed = task.plan.filter((s) => s.status === "done").length;
  const label = employeeLabel(task.goal);
  const body =
    maxResultPreview(task.result ?? "") ||
    (live
      ? "MAX is working on this now. Open it to follow each step or change direction."
      : task.status === "failed"
        ? "This one needs your attention before MAX can finish it."
        : task.status === "cancelled"
          ? "You stopped this task."
          : "");
  return (
    <article className="mx-post">
      <span className={`mx-post-icon ${live ? "mx-live" : ""}`}>
        {live ? (
          <Loader2 size={17} />
        ) : task.status === "done" ? (
          <Check size={17} />
        ) : (
          <Circle size={17} />
        )}
      </span>
      <div>
        <button type="button" className="mx-post-title" onClick={() => onOpen(task.id)}>
          {label}
        </button>
        {body && <p>{body}</p>}
        {live && task.plan.length > 0 && (
          <span className="mx-track">
            <span style={{ width: `${(completed / task.plan.length) * 100}%` }} />
          </span>
        )}
        <div className="mx-post-actions">
          <button type="button" aria-label={`Discuss ${label}`} onClick={() => onOpen(task.id)}>
            <MessageCircle size={18} strokeWidth={1.8} />
            Discuss
          </button>
          {onLike && (
            <button
              type="button"
              className={liked ? "mx-liked" : ""}
              aria-label={`${liked ? "Unlike" : "Like"} ${label}`}
              aria-pressed={!!liked}
              onClick={() => onLike(task.id)}
            >
              <Heart size={18} strokeWidth={1.8} fill={liked ? "currentColor" : "none"} />
            </button>
          )}
          <small>
            {task.artifacts.length ? `${task.artifacts.length} files · ` : ""}
            {postAge(task.updated_at)}
          </small>
        </div>
      </div>
    </article>
  );
}
const statusText = (task: AuraMaxTask) =>
  task.status === "done"
    ? "Done"
    : task.status === "cancelled"
      ? "Stopped"
      : task.status === "failed"
        ? "Needs attention"
        : "Working on it";
/** One exchange in the conversation: what you asked on the right, MAX's reply on the left. */
export function MaxChatTurn({
  task,
  onOpen,
  reactions = {},
  onReact,
  onReply,
}: {
  task: AuraMaxTask;
  onOpen: (id: string) => void;
  reactions?: Record<string, string>;
  onReact?: (key: string, emoji: string) => void;
  onReply?: (text: string) => void;
}) {
  const live = isActive(task.status);
  const completed = task.plan.filter((s) => s.status === "done").length;
  const label = employeeLabel(task.goal);
  const preview = maxResultPreview(task.result ?? "");
  return (
    <div className="mx-turn">
      <time className="mx-turn-time" dateTime={task.created_at}>
        {new Date(task.created_at).toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
        })}
      </time>
      <MaxBubble
        className="mx-bubble mx-bubble-user"
        label={`Your message: ${label}`}
        text={task.goal}
        reaction={reactions[`${task.id}:u`]}
        onReact={(emoji) => onReact?.(`${task.id}:u`, emoji)}
        onReply={() => onReply?.(label)}
      >
        {label}
      </MaxBubble>
      <MaxBubble
        className="mx-bubble mx-bubble-agent mx-turn-reply"
        label={`Open task ${label}`}
        text={task.result || preview || statusText(task)}
        reaction={reactions[`${task.id}:a`]}
        onReact={(emoji) => onReact?.(`${task.id}:a`, emoji)}
        onReply={() => onReply?.(preview || label)}
        onOpen={() => onOpen(task.id)}
      >
        <span className="mx-turn-status">
          {live ? (
            <Loader2 size={15} />
          ) : task.status === "done" ? (
            <Check size={15} className="mx-ok" />
          ) : (
            <Circle size={15} />
          )}
          {statusText(task)}
          {task.artifacts.length ? ` · ${task.artifacts.length} files` : ""}
        </span>
        {live && task.plan.length > 0 && (
          <span className="mx-track">
            <span style={{ width: `${(completed / task.plan.length) * 100}%` }} />
          </span>
        )}
        {preview && <span className="mx-turn-preview">{preview}</span>}
        <span className="mx-turn-open">
          Open
          <ChevronRight size={16} />
        </span>
      </MaxBubble>
    </div>
  );
}
export function MaxFeed({
  tasks,
  onOpen,
  onBrief,
  goals,
  links,
  onGoals,
  loaded,
  likes,
  onLike,
}: {
  likes?: string[];
  onLike?: (id: string) => void;
  tasks: AuraMaxTask[];
  onOpen: (id: string) => void;
  onBrief: () => void;
  goals: MaxObjective[];
  links: MaxTaskLink[];
  onGoals: () => void;
  loaded: boolean;
}) {
  const { live, done, attention, upcoming, objectives } = maxFeedPulse(tasks, goals, links, new Date());
  return (
    <>
      <MaxSectionTitle title="Feed" />
      <div className="mx-card mx-brief-card">
        <h2>Your morning, sorted.</h2>
        <p>Ask MAX to bring together your calendar, important email and next steps.</p>
        <Button onClick={onBrief}>Create my brief</Button>
      </div>
      <div className="mx-feed-stats">
        {[
          [Activity, "In progress", live.length],
          [Check, "Completed", done.length],
          [ShieldCheck, "To review", attention.length],
        ].map(([I, label, value]) => {
          const Icon = I as typeof Activity;
          return (
            <div key={String(label)}>
              <Icon size={16} />
              <span>{String(label)}</span>
              <strong>{loaded ? String(value) : "—"}</strong>
            </div>
          );
        })}
      </div>
      {!loaded && <p className="mx-footnote" role="status">Saved activity isn't available yet. Counts are not a claim that your workspace is empty.</p>}
      {objectives.length > 0 && <section className="mx-panel-section" aria-label="Goals needing attention">
        <h2>Keep your goals moving</h2>
        {objectives.map(({ goal, overdue, tasks: linked }) => <div className="mx-upcoming" key={goal.id}>
          <Target size={20} /><div><strong>{goal.title}</strong><small>{overdue ? "Past target date" : "Target today"} · {goal.target} · {linked.filter((t) => t.status === "done").length} completed linked tasks · goal completion is your decision</small></div>
          <Button variant="ghost" onClick={onGoals}>Review goal<ArrowRight size={15} /></Button>
        </div>)}
      </section>}
      {upcoming.length > 0 && <section className="mx-panel-section" aria-label="Scheduled work">
        <h2>Coming back for you</h2>
        {upcoming.map((t) => <div className="mx-upcoming" key={t.id}><CalendarDays size={20} /><div><strong>{employeeLabel(t.goal)}</strong><small>{t.repeat} · {new Date(t.next_run_at ?? "").toLocaleString()} · requires active Cloud</small></div><Button variant="ghost" aria-label={`Review scheduled task ${employeeLabel(t.goal)}`} onClick={() => onOpen(t.id)}>Review<ArrowRight size={15} /></Button></div>)}
      </section>}
      {live.length > 0 && (
        <section className="mx-panel-section">
          <h2>
            Working for you <span>{live.length}</span>
          </h2>
          {live.map((t) => (
            <MaxFeedPost key={t.id} task={t} onOpen={onOpen} liked={likes?.includes(t.id)} onLike={onLike} />
          ))}
        </section>
      )}
      {attention.length > 0 && (
        <section className="mx-panel-section">
          <h2>Needs your attention</h2>
          {attention.map((t) => (
            <MaxFeedPost key={t.id} task={t} onOpen={onOpen} liked={likes?.includes(t.id)} onLike={onLike} />
          ))}
        </section>
      )}
      <section className="mx-panel-section">
        <h2>Fresh from MAX</h2>
        {done.length ? (
          done.map((t) => <MaxFeedPost key={t.id} task={t} onOpen={onOpen} liked={likes?.includes(t.id)} onLike={onLike} />)
        ) : (
          <MaxEmpty
            title={loaded ? "Your feed starts with your first task" : "Your saved feed needs an account"}
            text={loaded ? "Finished work appears here. A morning brief runs only when you ask or schedule it." : "Sign in with a verified account when Cloud is active to load your saved work. Nothing has been removed."}
          />
        )}
      </section>
    </>
  );
}
export function MaxGoals({
  goals,
  tasks,
  links,
  onSave,
  onDelete,
  onStart,
  onOpen,
}: {
  goals: MaxObjective[];
  tasks: AuraMaxTask[];
  links: MaxTaskLink[];
  onSave: (record: WorkspaceRecord, id?: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onStart: (goal: MaxObjective) => void;
  onOpen: (id: string) => void;
}) {
  const [editing, setEditing] = useState<MaxObjective | null | undefined>();
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  function edit(g: MaxObjective | null) {
    setEditing(g);
    setTitle(g?.title ?? "");
    setNotes(g?.notes ?? "");
    setTarget(g?.target ?? "");
  }
  async function save() {
    setBusy(true);
    try {
      if (
        await onSave(
          { kind: "goal", title, notes, target, status: editing?.status ?? "active" },
          editing?.id,
        )
      )
        setEditing(undefined);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <MaxSectionTitle title="Goals" />
      <section className="mx-goal-block" aria-label="Tracked goals">
        <h2>Tracking</h2>
        {!goals.length ? (
          <p>Nothing is being tracked yet</p>
        ) : (
          <div className="mx-goal-list">
            {goals.map((g) => {
              const work = goalTasks(tasks, links, g.id);
              const done = work.filter((t) => t.status === "done").length;
              return (
                <article key={g.id} className="mx-goal-card">
                  <div className="mx-goal-top">
                    <span className={`mx-badge ${g.status === "done" ? "mx-success" : ""}`}>
                      {g.status}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete goal ${g.title}`}
                      onClick={async () => {
                        if (window.confirm("Delete this goal? Its tasks and files will be kept."))
                          await onDelete(g.id);
                      }}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                  <h2>{g.title}</h2>
                  <p>{g.notes || "Add context to guide the next task."}</p>
                  <small>
                    {g.target
                      ? `Target · ${new Date(g.target + "T12:00:00").toLocaleDateString("en-IN", { dateStyle: "medium" })}`
                      : "No target date"}
                  </small>
                  <div className="mx-track">
                    <span style={{ width: work.length ? `${(done / work.length) * 100}%` : "0%" }} />
                  </div>
                  <small>
                    {done} of {work.length} linked tasks complete · goal completion is your decision
                  </small>
                  {work.slice(0, 2).map((t) => (
                    <button
                      type="button"
                      className="mx-goal-task"
                      key={t.id}
                      onClick={() => onOpen(t.id)}
                    >
                      <FileText size={15} />
                      <span>{employeeLabel(t.goal)}</span>
                      <ChevronRight size={15} />
                    </button>
                  ))}
                  <div className="mx-goal-actions">
                    <Button size="sm" disabled={g.status !== "active"} onClick={() => onStart(g)}>
                      Work on this
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => edit(g)}>
                      Edit
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        void onSave(
                          {
                            kind: "goal",
                            title: g.title,
                            notes: g.notes,
                            target: g.target,
                            status: g.status === "done" ? "active" : "done",
                          },
                          g.id,
                        )
                      }
                    >
                      {g.status === "done" ? "Reopen" : "Complete"}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      <section className="mx-goal-categories" aria-label="Goal categories">
        <h2>Create a goal</h2>
        <p>
          Pick a category, tell MAX a little about what you're after, and work on a plan that
          evolves with you.
        </p>
        {[
          { name: "Health", Icon: Heart },
          { name: "Relationships", Icon: Users },
          { name: "Finance", Icon: DollarSign },
          { name: "Career", Icon: Building2 },
          { name: "Interests", Icon: Palette },
          { name: "Productivity", Icon: Laptop },
        ].map(({ name, Icon }) => (
          <button
            type="button"
            key={name}
            onClick={() => {
              edit(null);
              setTitle(`${name} goal`);
            }}
          >
            <Icon size={22} strokeWidth={1.7} />
            <span>{name}</span>
            <Plus size={20} strokeWidth={1.7} />
          </button>
        ))}
        <button type="button" onClick={() => edit(null)}>
          <CircleDot size={22} strokeWidth={1.7} />
          <span>Something else</span>
          <Plus size={20} strokeWidth={1.7} />
        </button>
      </section>
      <Dialog
        open={editing !== undefined}
        onOpenChange={(v) => {
          if (!v) setEditing(undefined);
        }}
      >
        <DialogContent className="max-workspace mx-dialog">
          <DialogTitle>{editing ? "Edit goal" : "A goal worth working on"}</DialogTitle>
          <DialogDescription>
            Saved privately in your MAX workspace. A date is a target, not a guaranteed
            notification.
          </DialogDescription>
          <label className="mx-field">
            Goal title
            <input
              aria-label="Goal title"
              value={title}
              maxLength={200}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What would you like to achieve?"
            />
          </label>
          <label className="mx-field">
            Context & success criteria
            <textarea
              aria-label="Goal context"
              rows={4}
              value={notes}
              maxLength={2000}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What matters? What would a good outcome look like?"
            />
          </label>
          <label className="mx-field">
            Target date (optional)
            <input
              aria-label="Goal target date"
              type="date"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </label>
          {editing && (
            <label className="mx-field">
              Status
              <div className="mx-segment">
                {(["active", "paused", "done"] as const).map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant="ghost"
                    aria-pressed={editing.status === status}
                    onClick={() => setEditing({ ...editing, status })}
                  >
                    {status}
                  </Button>
                ))}
              </div>
            </label>
          )}
          <Button disabled={!title.trim() || busy} onClick={() => void save()}>
            {busy ? <Loader2 size={16} /> : <Check size={16} />}Save goal
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
export function MaxLibrary({
  tasks,
  query,
  type,
  onQuery,
  onType,
  onOpen,
}: {
  tasks: AuraMaxTask[];
  query: string;
  type: string;
  onQuery: (v: string) => void;
  onType: (v: string) => void;
  onOpen: (id: string) => void;
}) {
  const entries = libraryFiles(tasks, query, type);
  const written = tasks.filter(
    (t) => t.status === "done" && t.result && t.goal.toLowerCase().includes(query.toLowerCase()),
  );
  const [busy, setBusy] = useState<string | null>(null);
  async function download(path: string, name: string) {
    setBusy(path);
    try {
      const { data, error } = await supabase.storage.from("max-artifacts").download(path);
      if (error || !data) throw new Error();
      const url = URL.createObjectURL(data);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      toast.error("Couldn't download that file. Try again.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <>
      <div className="mx-library-toolbar">
        <div className="mx-segment" aria-label="File type">
          {["all", "documents", "data", "images"].map((t) => (
            <button type="button" key={t} aria-pressed={type === t} onClick={() => onType(t)}>
              {t}
            </button>
          ))}
        </div>
        <label className="mx-search">
          <Search size={18} />
          <input
            aria-label="Search library"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search"
          />
        </label>
      </div>
      {entries.length ? (
        <div className="mx-file-grid">
          {entries.map(({ file, task }) => (
            <article key={file.path} className="mx-file-card">
              <div className="mx-file-art">
                <FileText size={22} />
                <span>{file.name.split(".").pop()?.toUpperCase()}</span>
              </div>
              <h3>{file.name}</h3>
              <p>{employeeLabel(task.goal)}</p>
              <small>
                {Math.max(1, Math.round(file.size / 1024))} KB ·{" "}
                {new Date(task.created_at).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}
              </small>
              <div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy === file.path}
                  onClick={() => void download(file.path, file.name)}
                >
                  {busy === file.path ? <Loader2 size={14} /> : <FolderOpen size={14} />}Download
                </Button>
                <Button variant="ghost" size="sm" onClick={() => onOpen(task.id)}>
                  View task
                  <ArrowRight size={14} />
                </Button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <MaxEmpty
          Icon={Layers}
          title={query ? "No matching files" : "Nothing created yet"}
          text={
            query
              ? "Try another search or file type."
              : "When MAX creates something like a document, a chart or a spreadsheet, it will appear here."
          }
        />
      )}
      {written.length > 0 && (
        <section className="mx-panel-section">
          <h2>Written results</h2>
          {written.map((t) => (
            <MaxTaskCard key={t.id} task={t} onOpen={onOpen} />
          ))}
        </section>
      )}
    </>
  );
}
const HUB_TABS = [
  { id: "activity", label: "Activity", Icon: List },
  { id: "approvals", label: "Approvals", Icon: ShieldCheck },
  { id: "upcoming", label: "Upcoming", Icon: CalendarClock },
  { id: "memory", label: "Memory", Icon: Fingerprint },
  { id: "apps", label: "Connectors", Icon: Plug },
];
export function MaxStatusHub({
  open,
  onClose,
  tab,
  onTab,
  tasks,
  goals,
  rules,
  onSaveRule,
  onDelete,
  onOpen,
  onStart,
  activity,
  reminderPanel,
  name = "MAX",
  onRename,
  onShare,
}: {
  name?: string;
  onRename?: (name: string) => Promise<boolean>;
  onShare?: () => void;
  open: boolean;
  onClose: () => void;
  tab: string;
  onTab: (v: string) => void;
  tasks: AuraMaxTask[];
  goals: MaxObjective[];
  rules: MaxRule[];
  onSaveRule: (text: string, id?: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onOpen: (id: string) => void;
  onStart: (g: string) => void;
  activity: ReactNode;
  reminderPanel?: ReactNode;
}) {
  const [text, setText] = useState("");
  const [id, setId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [draftName, setDraftName] = useState<string | null>(null);
  useEffect(() => {
    if (!open) {
      setDraftName(null);
      setText("");
      setId(undefined);
    }
  }, [open]);
  const queued = tasks.filter(
    (t) => t.status === "done" && splitHandoffs(t.result ?? "").actions.length > 0,
  );
  const repeats = maxScheduledTasks(tasks);
  const working = tasks.filter((t) => isActive(t.status)).length;
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent className="max-workspace mx-dialog mx-hub">
        <DialogTitle className="sr-only">Behind the work</DialogTitle>
        <DialogDescription className="sr-only">
          Your activity, decisions and what MAX remembers. Always in your control.
        </DialogDescription>
        <div className="mx-hub-head">
          {onShare && (
            <button type="button" className="mx-circle mx-hub-share" aria-label="Invite friends" onClick={onShare}>
              <Share />
            </button>
          )}
          <AuraMaxBrand size={96} />
          {draftName === null ? (
            <strong>
              {name}
              {onRename && (
                <button type="button" aria-label="Edit name" onClick={() => setDraftName(name)}>
                  <Pencil size={15} />
                </button>
              )}
            </strong>
          ) : (
            <form
              className="mx-hub-rename"
              onSubmit={async (e) => {
                e.preventDefault();
                const next = draftName.trim();
                if (!next) return;
                if (next === name || (await onRename?.(next))) setDraftName(null);
              }}
            >
              <input
                autoFocus
                aria-label="Agent name"
                maxLength={24}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
              />
              <button type="submit" disabled={!draftName.trim()}>
                Save
              </button>
            </form>
          )}
          <span>
            <i>
              <Zap size={11} fill="currentColor" />
            </i>
            {working ? `${working} ${working === 1 ? "task" : "tasks"} in progress` : "Ready"}
          </span>
        </div>
        <div className="mx-hub-tabs">
          {HUB_TABS.map(({ id, label, Icon }) => (
            <button
              type="button"
              key={id}
              aria-pressed={tab === id}
              aria-label={label}
              title={label}
              onClick={() => onTab(id)}
            >
              <Icon size={21} strokeWidth={1.8} />
            </button>
          ))}
        </div>
        <div className="mx-hub-scroll">
          <h3 className="mx-hub-label">
            {HUB_TABS.find((t) => t.id === tab)?.label ?? "Activity"}
          </h3>
          {tab === "activity" && activity}
          {tab === "approvals" && (
            <>
              {queued.length ? (
                queued.map((t) => (
                  <div className="mx-hub-item" key={t.id}>
                    <Button variant="ghost" onClick={() => onOpen(t.id)}>
                      {employeeLabel(t.goal)}
                      <ArrowRight size={15} />
                    </Button>
                    <ApprovalQueue taskId={t.id} actions={splitHandoffs(t.result ?? "").actions} />
                  </div>
                ))
              ) : (
                <MaxEmpty
                  Icon={ShieldCheck}
                  title="Nothing waiting on you"
                  text="When MAX proposes an action, you'll review its details here before approving it."
                />
              )}
              <p className="mx-footnote">
                Approvals apply to the displayed action only. Payment, final submission and
                sensitive sign-in remain under your control.
              </p>
            </>
          )}
          {tab === "upcoming" && (
            <>
              {reminderPanel}
              {repeats.length ? (
                repeats.map((t) => (
                  <div key={t.id} className="mx-upcoming">
                    <CalendarDays size={20} />
                    <div>
                      <strong>{employeeLabel(t.goal)}</strong>
                      <small>
                        {t.repeat} ·{" "}
                        {new Date(t.next_run_at ?? "").toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </small>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Open repeat ${employeeLabel(t.goal)}`}
                      onClick={() => onOpen(t.id)}
                    >
                      <ArrowRight size={16} />
                    </Button>
                  </div>
                ))
              ) : (
                <MaxEmpty
                  Icon={CalendarDays}
                  title="A little breathing room"
                  text="Schedule daily or weekly reruns from a completed task. They'll appear here."
                />
              )}
              {goals
                .filter((g) => g.target && g.status !== "done")
                .map((g) => (
                  <div className="mx-upcoming" key={g.id}>
                    <Target size={19} />
                    <div>
                      <strong>{g.title}</strong>
                      <small>Goal target · {g.target} · not a timed reminder</small>
                    </div>
                  </div>
                ))}
            </>
          )}
          {tab === "memory" && (
            <>
              <h3>Your working preferences</h3>
              <p className="mx-footnote">
                Add useful context, preferred language or output formats. MAX uses relevant rules
                for future tasks; rules cannot override safety.
              </p>
              <label className="mx-field">
                <textarea
                  aria-label="MAX working rule"
                  value={text}
                  maxLength={1000}
                  onChange={(e) => setText(e.target.value)}
                  rows={3}
                  placeholder="e.g. Use Telugu for summaries and include source links."
                />
              </label>
              <div className="mx-rule-actions">
                <Button
                  size="sm"
                  disabled={!text.trim() || busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      if (await onSaveRule(text, id)) {
                        setText("");
                        setId(undefined);
                      }
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {busy ? <Loader2 size={14} /> : <Plus size={14} />}Save preference
                </Button>
                {id && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setId(undefined);
                      setText("");
                    }}
                  >
                    Cancel edit
                  </Button>
                )}
              </div>
              {rules.map((r) => (
                <div className="mx-rule" key={r.id}>
                  <Brain size={16} />
                  <span>{r.text}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setId(r.id);
                      setText(r.text);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Forget preference ${r.text}`}
                    onClick={() => void onDelete(r.id)}
                  >
                    <Trash2 size={15} />
                  </Button>
                </div>
              ))}
              <MaxSelfPanel onStart={onStart} />
            </>
          )}
          {tab === "apps" && <AuraMaxConnectors />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
