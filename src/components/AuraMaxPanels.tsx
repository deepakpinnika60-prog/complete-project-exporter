import { useEffect, useState, type ReactNode } from "react";
import {
  Phone,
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
  ChevronLeft,
  Download,
  Ellipsis,
  Fingerprint,
  Folder,
  FolderOpen,
  Globe,
  Heart,
  Info,
  Laptop,
  Layers,
  List,
  Loader2,
  Pencil,
  Share,
  MessageCircle,
  Palette,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { AuraMaxBrand, MaxDancer } from "./AuraMaxBrand";
import { MaxBubble } from "./AuraMaxSettings";
import { MaxSelfPanel } from "./MaxSelfPanel";
import { ApprovalQueue } from "./MaxEmployees";
import { splitHandoffs, employeeLabel } from "@/lib/maxEmployees";
import { isActive } from "@/lib/maxCore";
import {
  goalTasks,
  feedPostReason,
  DEFAULT_FEED_PROMPT,
  DEFAULT_MAX_PREFS,
  DEFAULT_MAX_SOUL,
  MAX_UPLOAD_STEP,
  libraryFiles,
  type AuraMaxTask,
  type MaxCall,
  type MaxObjective,
  type MaxPrefs,
  type MaxRule,
  type MaxTaskLink,
  type WorkspaceRecord,
} from "@/lib/auraMaxWorkspace";
import { supabase } from "@/integrations/supabase/client";
import { MaxFilePlay } from "./MaxMakes";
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
  onDo,
  onHide,
}: {
  task: AuraMaxTask;
  onOpen: (id: string) => void;
  liked?: boolean;
  onLike?: (id: string) => void;
  /** Goes ahead with the next step MAX suggested for this post. */
  onDo?: (id: string, next: string) => void;
  /** Takes a finished post out of the Feed. */
  onHide?: (id: string) => void;
}) {
  const [why, setWhy] = useState(false);
  const next = task.status === "done" ? task.suggestions?.[0] : undefined;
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
          {onDo && next && (
            <button type="button" className="mx-post-do" aria-label={`Let's do it: ${next}`} onClick={() => onDo(task.id, next)}>
              <ArrowRight size={17} strokeWidth={1.8} />
              Let's do it
            </button>
          )}
          <small>
            {task.artifacts.length ? `${task.artifacts.length} files · ` : ""}
            {postAge(task.updated_at)}
          </small>
          <button type="button" className="mx-post-info" aria-label={`Why ${label} is in your feed`} aria-expanded={why} onClick={() => setWhy((v) => !v)}>
            <Info size={17} strokeWidth={1.8} />
          </button>
        </div>
        {why && (
          <div className="mx-post-why" role="note">
            <strong>Why this is in your feed</strong>
            <span>{feedPostReason(task, !!liked)}</span>
            {next && <span>Suggested next: {next}</span>}
            {onHide && task.status === "done" && (
              <button type="button" onClick={() => onHide(task.id)}>
                <Trash2 size={15} />
                Remove from feed
              </button>
            )}
          </div>
        )}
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
/** A finished voice call, shown in the chat as the words that were said. */
export function MaxCallLog({ call, onDelete }: { call: MaxCall; onDelete?: (id: string) => void }) {
  const minutes = Math.max(1, Math.round(call.seconds / 60));
  return (
    <div className="mx-call-log" role="group" aria-label="Voice call">
      <p className="mx-chat-caption">
        <Phone size={13} />
        Voice call · {minutes} min ·{" "}
        {new Date(call.created_at).toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
        })}
        {onDelete && (
          <button type="button" aria-label="Delete this call from the chat" onClick={() => onDelete(call.id)}>
            <Trash2 size={13} />
          </button>
        )}
      </p>
      {call.turns.map((turn, i) => (
        <div key={i} className={`mx-bubble ${turn.who === "you" ? "mx-bubble-user" : "mx-bubble-agent"}`}>
          <p>{turn.text}</p>
        </div>
      ))}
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
  prompt,
  onPrompt,
  hidden,
  onHide,
  onDo,
}: {
  /** Finished posts the owner removed from the Feed. */
  hidden?: string[];
  onHide?: (id: string) => void;
  onDo?: (id: string, next: string) => void;
  likes?: string[];
  onLike?: (id: string) => void;
  /** What the brief asks for, and how the owner rewrites it. */
  prompt?: string;
  onPrompt?: (text: string) => Promise<boolean>;
  tasks: AuraMaxTask[];
  onOpen: (id: string) => void;
  onBrief: () => void;
  goals: MaxObjective[];
  links: MaxTaskLink[];
  onGoals: () => void;
  loaded: boolean;
}) {
  const { live, done: finished, attention, upcoming, objectives } = maxFeedPulse(tasks, goals, links, new Date());
  const done = finished.filter((t) => !hidden?.includes(t.id));
  const post = (t: AuraMaxTask) => (
    <MaxFeedPost key={t.id} task={t} onOpen={onOpen} liked={likes?.includes(t.id)} onLike={onLike} onDo={onDo} onHide={onHide} />
  );
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const brief = prompt?.trim() || DEFAULT_FEED_PROMPT;
  return (
    <>
      <MaxSectionTitle title="Feed" />
      <div className="mx-card mx-brief-card">
        <h2>Today at a glance</h2>
        {draft === null ? (
          <>
            <p>{brief}</p>
            <div className="mx-brief-actions">
              <Button onClick={onBrief}>Create my brief</Button>
              {onPrompt && (
                <Button variant="secondary" aria-label="Edit feed prompt" onClick={() => setDraft(brief)}>
                  Edit
                </Button>
              )}
            </div>
          </>
        ) : (
          <>
            <textarea
              aria-label="Feed prompt"
              rows={3}
              maxLength={400}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="What should your brief cover?"
            />
            <div className="mx-brief-actions">
              <Button
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    const text = draft.trim();
                    if (await onPrompt?.(text === DEFAULT_FEED_PROMPT ? "" : text)) setDraft(null);
                    else toast.error("Couldn't save your feed prompt. Try again.");
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                Save
              </Button>
              <Button variant="secondary" onClick={() => setDraft(null)}>
                Cancel
              </Button>
            </div>
          </>
        )}
      </div>
      <div className="mx-feed-stats">
        {[
          [Activity, "In progress", live.length],
          [Check, "Completed", finished.length],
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
        <h2>Goals due</h2>
        {objectives.map(({ goal, overdue, tasks: linked }) => <div className="mx-upcoming" key={goal.id}>
          <Target size={20} /><div><strong>{goal.title}</strong><small>{overdue ? "Past target date" : "Target today"} · {goal.target} · {linked.filter((t) => t.status === "done").length} completed linked tasks · goal completion is your decision</small></div>
          <Button variant="ghost" onClick={onGoals}>Review goal<ArrowRight size={15} /></Button>
        </div>)}
      </section>}
      {upcoming.length > 0 && <section className="mx-panel-section" aria-label="Scheduled work">
        <h2>Scheduled</h2>
        {upcoming.map((t) => <div className="mx-upcoming" key={t.id}><CalendarDays size={20} /><div><strong>{employeeLabel(t.goal)}</strong><small>{t.repeat}{t.next_run_at ? ` · ${new Date(t.next_run_at).toLocaleString()}` : ""}</small></div><Button variant="ghost" aria-label={`Review scheduled task ${employeeLabel(t.goal)}`} onClick={() => onOpen(t.id)}>Review<ArrowRight size={15} /></Button></div>)}
      </section>}
      {live.length > 0 && (
        <section className="mx-panel-section">
          <h2>
            In progress <span>{live.length}</span>
          </h2>
          {live.map(post)}
        </section>
      )}
      {attention.length > 0 && (
        <section className="mx-panel-section">
          <h2>Waiting on you</h2>
          {attention.map(post)}
        </section>
      )}
      <section className="mx-panel-section">
        <h2>Finished work</h2>
        {done.length ? (
          done.map(post)
        ) : (
          <MaxEmpty
            title={loaded ? "Your feed starts with your first task" : "Your saved feed needs an account"}
            text={loaded ? "Finished work appears here. A morning brief runs only when you ask or schedule it." : "Sign in to load your saved work. Nothing has been removed."}
          />
        )}
      </section>
    </>
  );
}
/** Starting points offered when a goal is created from a category. */
const GOAL_IDEAS: Record<string, string[]> = {
  Health: ["Walk 8,000 steps a day", "Sleep 7 hours a night", "Cook at home five days a week"],
  Relationships: ["Call family every Sunday", "Plan one outing with friends a month", "Remember every birthday"],
  Finance: ["Save 20% of my income", "Clear my credit card dues", "Track every expense for 3 months"],
  Career: ["Get ready for a promotion", "Learn a new skill in 90 days", "Update my resume and portfolio"],
  Interests: ["Read 12 books this year", "Learn to play the guitar", "Plan a trip I keep postponing"],
  Productivity: ["Reach inbox zero every Friday", "Plan each week on Sunday", "Finish one side project"],
};
export function MaxGoals({
  goals,
  tasks,
  links,
  onSave,
  onDelete,
  onStart,
  onOpen,
  view = DEFAULT_MAX_PREFS.goalView,
  onView,
}: {
  /** How the Goals screen is laid out, and how the owner changes it. */
  view?: MaxPrefs["goalView"];
  onView?: (view: MaxPrefs["goalView"]) => void;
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
  const [category, setCategory] = useState<string | null>(null);
  function edit(g: MaxObjective | null) {
    setCategory(null);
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
  const shown = goals.filter((g) => (g.status === "done") === view.completed);
  return (
    <div className="mx-goals" data-order={view.trackingFirst ? "tracking" : "goals"} data-subtitles={view.subtitles}>
      <MaxSectionTitle title="Goals">
        {onView && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="mx-circle" aria-label="Goals options">
                <Ellipsis size={20} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-workspace mx-pop">
              <DropdownMenuItem onSelect={() => onView({ ...view, subtitles: !view.subtitles })}>
                {view.subtitles ? "Hide subtitles" : "Show subtitles"}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onView({ ...view, trackingFirst: !view.trackingFirst })}>
                {view.trackingFirst ? "Show goals first" : "Show tracking first"}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onView({ ...view, completed: !view.completed })}>
                {view.completed ? "Goals in progress" : "Completed goals"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </MaxSectionTitle>
      <section className="mx-goal-block" aria-label="Tracked goals">
        <h2>{view.completed ? "Completed" : "Tracking"}</h2>
        {!shown.length ? (
          <p>{view.completed ? "No completed goals yet" : "Nothing is being tracked yet"}</p>
        ) : (
          <div className="mx-goal-list">
            {shown.map((g) => {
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
                  <p className="mx-goal-sub">{g.notes || "Add context to guide the next task."}</p>
                  <small className="mx-goal-sub">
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
              setCategory(name);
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
          {!editing && category && (
            <div className="mx-goal-ideas" aria-label={`${category} goal ideas`}>
              {(GOAL_IDEAS[category] ?? []).map((idea) => (
                <button type="button" key={idea} aria-pressed={title === idea} onClick={() => setTitle(idea)}>
                  {idea}
                </button>
              ))}
            </div>
          )}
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
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}Save goal
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
export type MaxSystemFile = {
  folder: string;
  name: string;
  size: number;
  date: string;
  /** Kept in storage, or generated from what MAX has saved. */
  path?: string;
  text?: string;
};
export function MaxLibrary({
  tasks,
  query,
  type,
  onQuery,
  onType,
  onOpen,
  system = [],
  agentName = "MAX",
}: {
  tasks: AuraMaxTask[];
  query: string;
  type: string;
  onQuery: (v: string) => void;
  onType: (v: string) => void;
  onOpen: (id: string) => void;
  /** Text files MAX keeps about itself, shown under System files. */
  system?: MaxSystemFile[];
  agentName?: string;
}) {
  const [systemOpen, setSystemOpen] = useState(false);
  const [folder, setFolder] = useState<string | null>(null);
  const [sort, setSort] = useState<"name" | "type" | "date">("name");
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
  function saveText(name: string, text: string) {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  if (systemOpen) {
    const seen = new Set<string>();
    const stored: MaxSystemFile[] = [];
    for (const t of tasks)
      for (const f of [...(t.artifacts ?? []), ...(t.inputs ?? [])]) {
        if (seen.has(f.path)) continue;
        seen.add(f.path);
        stored.push({ folder: "workspace", name: f.name, path: f.path, size: f.size, date: t.created_at });
      }
    const all = [...system, ...stored];
    const ext = (n: string) => (n.includes(".") ? (n.split(".").pop() ?? "") : "");
    const files = all
      .filter((f) => f.folder === folder)
      .sort((a, b) =>
        sort === "date"
          ? b.date.localeCompare(a.date)
          : sort === "type"
            ? ext(a.name).localeCompare(ext(b.name)) || a.name.localeCompare(b.name)
            : a.name.localeCompare(b.name),
      );
    return (
      <>
        <div className="mx-system-head">
          <button
            type="button"
            className="mx-circle"
            aria-label={folder ? "Back to System files" : "Back to Library"}
            onClick={() => (folder ? setFolder(null) : setSystemOpen(false))}
          >
            <ChevronLeft />
          </button>
          <h2>{folder ?? "System files"}</h2>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="mx-circle" aria-label="Sort files">
                <List />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-workspace mx-pop">
              {(["name", "type", "date"] as const).map((v) => (
                <DropdownMenuItem key={v} onSelect={() => setSort(v)}>
                  {sort === v ? <Check size={16} /> : <span className="w-4" />}
                  Sort by {v}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <p className="mx-footnote">
          {folder
            ? `Files ${agentName} keeps in ${folder}.`
            : `The folders ${agentName} works from: what it remembers, how it is set up, and the files from your tasks.`}
        </p>
        <div className="mx-system-list">
          {folder === null
            ? ["memory", "config", "workspace"].map((name) => (
                <button type="button" key={name} aria-label={`Open ${name} folder`} onClick={() => setFolder(name)}>
                  <Folder size={22} strokeWidth={1.8} />
                  <span>
                    <strong>{name}</strong>
                    <small>
                      {all.filter((f) => f.folder === name).length}{" "}
                      {all.filter((f) => f.folder === name).length === 1 ? "file" : "files"}
                    </small>
                  </span>
                  <ChevronRight size={18} />
                </button>
              ))
            : files.map((f) => (
                <button
                  type="button"
                  key={f.path ?? f.name}
                  aria-label={`Download ${f.name}`}
                  disabled={busy === f.path}
                  onClick={() =>
                    f.path ? void download(f.path, f.name) : saveText(f.name, f.text ?? "")
                  }
                >
                  <FileText size={22} strokeWidth={1.8} />
                  <span>
                    <strong>{f.name}</strong>
                    <small>
                      {Math.max(1, Math.round(f.size / 1024))} KB
                      {f.date
                        ? ` · ${new Date(f.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
                        : ""}
                    </small>
                  </span>
                  {busy === f.path ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                </button>
              ))}
          {folder !== null && !files.length && <p className="mx-footnote">This folder is empty.</p>}
        </div>
      </>
    );
  }
  return (
    <>
      <div className="mx-library-toolbar">
        <div className="mx-segment" aria-label="File type">
          {[
            ["files", "Files"],
            ["media", "Media"],
          ].map(([t, label]) => (
            <button type="button" key={t} aria-pressed={type === t} onClick={() => onType(t!)}>
              {label}
            </button>
          ))}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="mx-circle" aria-label="Library options">
              <Ellipsis />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-workspace mx-pop">
            <DropdownMenuItem
              onSelect={() => {
                setFolder(null);
                setSystemOpen(true);
              }}
            >
              <Folder size={16} />
              System files
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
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
                {file.step === MAX_UPLOAD_STEP ? "Your upload · " : ""}
                {Math.max(1, Math.round(file.size / 1024))} KB ·{" "}
                {new Date(task.created_at).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}
              </small>
              <div>
                <MaxFilePlay file={file} compact />
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy === file.path}
                  onClick={() => void download(file.path, file.name)}
                >
                  {busy === file.path ? <Loader2 size={14} className="animate-spin" /> : <FolderOpen size={14} />}Download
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
              : type === "media"
                ? `Images and videos ${agentName} creates for you will appear here.`
                : `Documents, spreadsheets and dashboards ${agentName} creates for you will appear here.`
          }
        />
      )}
      {type !== "media" && written.length > 0 && (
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
  { id: "computer", label: "Computer", Icon: Laptop },
  { id: "upcoming", label: "Scheduled tasks", Icon: CalendarClock },
  { id: "identity", label: "Identity", Icon: Fingerprint },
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
  onBrowser,
  soul = "",
  onSoul,
  avatarBg,
}: {
  onBrowser?: () => void;
  soul?: string;
  onSoul?: (text: string) => Promise<boolean>;
  avatarBg?: string;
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
  const [file, setFile] = useState<"soul" | "memory" | null>(null);
  const [soulDraft, setSoulDraft] = useState<string | null>(null);
  const [find, setFind] = useState<string | null>(null);
  useEffect(() => {
    if (!open) {
      setFile(null);
      setSoulDraft(null);
      setFind(null);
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
  const persona = soul.trim() || DEFAULT_MAX_SOUL;
  const fileText =
    file === "soul"
      ? `# SOUL.md\n\n${persona}\n`
      : `# MEMORY.md\n\n## Preferences\n${rules.map((r) => `- ${r.text}`).join("\n") || "(none yet)"}\n\n## Commitments\n${repeats.map((t) => `- ${employeeLabel(t.goal)} (${t.repeat})`).join("\n") || "(none yet)"}\n`;
  const fileName = file === "soul" ? "SOUL.md" : "MEMORY.md";
  const hit = (text: string) => !find?.trim() || text.toLowerCase().includes(find.trim().toLowerCase());
  function downloadFile() {
    const url = URL.createObjectURL(new Blob([fileText], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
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
          <span className="mx-avatar-bg" style={avatarBg ? { background: avatarBg } : undefined}>
            <MaxDancer size={96} name={name} />
          </span>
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
        {file && (
          <div className="mx-file-view">
            <div className="mx-file-bar">
              <button
                type="button"
                className="mx-circle"
                aria-label="Close file"
                onClick={() => {
                  setFile(null);
                  setSoulDraft(null);
                  setFind(null);
                }}
              >
                <ChevronLeft />
              </button>
              <strong>{fileName}</strong>
              {file === "soul" && onSoul && soulDraft === null && (
                <button type="button" className="mx-circle" aria-label="Edit file" onClick={() => setSoulDraft(persona)}>
                  <Pencil />
                </button>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className="mx-circle" aria-label="File options">
                    <Ellipsis />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="max-workspace mx-pop">
                  <DropdownMenuItem onSelect={() => setFind(find === null ? "" : null)}>
                    <Search size={16} />
                    Search in file
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={downloadFile}>
                    <Download size={16} />
                    Download
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => {
                      if (typeof navigator.share === "function")
                        void navigator.share({ title: fileName, text: fileText }).catch(() => undefined);
                      else
                        void navigator.clipboard
                          .writeText(fileText)
                          .then(() => toast.success("Copied."))
                          .catch(() => toast.error("Couldn't copy this file."));
                    }}
                  >
                    <Share size={16} />
                    Share file
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <div className="mx-hub-scroll">
              {find !== null && (
                <label className="mx-search">
                  <Search size={18} />
                  <input
                    autoFocus
                    aria-label="Search in file"
                    value={find}
                    onChange={(e) => setFind(e.target.value)}
                    placeholder="Find a word"
                  />
                </label>
              )}
              <p className="mx-file-about">
                {file === "soul"
                  ? `${name}'s persona: the values and habits it follows in every task. You can rewrite it. This note is not part of the file.`
                  : `What ${name} remembers about how you like things done, and what it has promised to keep doing. This note is not part of the file.`}
              </p>
              {file === "soul" ? (
                soulDraft === null ? (
                  <ul className="mx-file-lines">
                    {persona.split("\n").filter((l) => l.trim() && hit(l)).map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                ) : (
                  <form
                    className="mx-file-edit"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        const next = soulDraft.trim() === DEFAULT_MAX_SOUL ? "" : soulDraft.trim();
                        if (await onSoul?.(next)) setSoulDraft(null);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <textarea
                      aria-label="SOUL.md text"
                      rows={12}
                      maxLength={3000}
                      value={soulDraft}
                      onChange={(e) => setSoulDraft(e.target.value)}
                    />
                    <div className="mx-rule-actions">
                      <Button size="sm" type="submit" disabled={busy || !soulDraft.trim()}>
                        {busy ? <Loader2 size={14} /> : <Check size={14} />}Save
                      </Button>
                      <Button size="sm" type="button" variant="ghost" onClick={() => setSoulDraft(DEFAULT_MAX_SOUL)}>
                        Restore default
                      </Button>
                      <Button size="sm" type="button" variant="ghost" onClick={() => setSoulDraft(null)}>
                        Cancel
                      </Button>
                    </div>
                  </form>
                )
              ) : (
                <>
                  <h3 className="mx-file-heading">Preferences</h3>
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
                  {rules.filter((r) => hit(r.text)).map((r) => (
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
                  {!rules.length && <p className="mx-footnote">Nothing saved yet.</p>}
                  <h3 className="mx-file-heading">Commitments</h3>
                  {repeats.filter((t) => hit(t.goal)).map((t) => (
                    <div className="mx-rule" key={t.id}>
                      <CalendarClock size={16} />
                      <span>
                        {employeeLabel(t.goal)} · {t.repeat}
                      </span>
                    </div>
                  ))}
                  {!repeats.length && (
                    <p className="mx-footnote">Tasks {name} runs on a schedule for you show here.</p>
                  )}
                </>
              )}
            </div>
          </div>
        )}
        <div className="mx-hub-scroll" hidden={!!file}>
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
          {tab === "computer" && (
            <div className="mx-computer">
              <div className="mx-computer-screen" aria-hidden="true">
                <Globe size={30} strokeWidth={1.6} />
              </div>
              <strong>{name}'s browser</strong>
              <p>
                The cloud browser {name} uses to open websites and work for you. Open it to watch,
                or to take over when a site needs you.
              </p>
              {onBrowser && (
                <Button
                  onClick={() => {
                    onClose();
                    onBrowser();
                  }}
                >
                  Open browser
                </Button>
              )}
            </div>
          )}
          {tab === "identity" && (
            <>
              <div className="mx-identity">
                <button type="button" onClick={() => setDraftName(name)} disabled={!onRename}>
                  <span>
                    <strong>Name</strong>
                    <small>{name}</small>
                  </span>
                  <Pencil size={17} />
                </button>
                <button type="button" aria-label="Open SOUL.md" onClick={() => setFile("soul")}>
                  <span>
                    <strong>Soul</strong>
                    <small>SOUL.md · the persona {name} follows</small>
                  </span>
                  <ChevronRight size={18} />
                </button>
                <button type="button" aria-label="Open MEMORY.md" onClick={() => setFile("memory")}>
                  <span>
                    <strong>Memory</strong>
                    <small>
                      MEMORY.md · {rules.length} {rules.length === 1 ? "preference" : "preferences"}
                    </small>
                  </span>
                  <ChevronRight size={18} />
                </button>
              </div>
              <MaxSelfPanel onStart={onStart} />
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
