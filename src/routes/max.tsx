import { createFileRoute, Link } from "@tanstack/react-router";
import { maxScheduledTasks } from "@/lib/auraMaxFeed";
import { z } from "zod";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  MaxCallLog,
  MaxChatTurn,
  MaxFeed,
  MaxGoals,
  MaxLibrary,
  MaxStatusHub,
  MaxSectionTitle,
  MaxTaskCard,
} from "@/components/AuraMaxPanels";
import {
  type MaxCall,
  type AuraMaxTask,
  DEFAULT_FEED_PROMPT,
  type MaxSecret,
  conversationTasks,
  conversationParent,
  taskLink,
  type MaxConversation,
  type MaxObjective,
  type MaxReminder,
  type MaxTaskLink,
  type MaxWorkspaceData,
  type WorkspaceRecord,
  type WorkspaceRow,
  type MaxRule,
} from "@/lib/auraMaxWorkspace";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  MessageSquare,
  MessageCircle,
  Lightbulb,
  SquareCheck,
  Plug,
  SquarePlus,
  Settings,
  SquarePen,
  Ellipsis,
  Equal,
  Link2,
  Menu,
  ChevronRight,
  Target,
  Activity,
  Bell,
  Phone,
  ArrowRight,
  Briefcase,
  Cpu,
  FlaskConical,
  Layers,
  LayoutGrid,
  Mail,
  CalendarDays,
  FolderSearch,
  Search,
  Pause,
  Play,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  History,
  BarChart3,
  Blocks,
  Share2,
  Check,
  ChevronDown,
  Copy,
  CornerDownRight,
  Download,
  FileText,
  Globe,
  ListChecks,
  Loader2,
  Navigation,
  Paperclip,
  PenLine,
  Plus,
  Repeat,
  ShieldCheck,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { madeKind, MaxFilePlay, MaxForYou, MaxFoundPosts, useMaxDiscover } from "@/components/MaxMakes";
import { MaxNoticed, useMaxWatch } from "@/components/MaxWatch";
import { supabase } from "@/integrations/supabase/client";
import { authHeaders, requireAccountHeaders } from "@/lib/authHeaders";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DictationMic } from "@/components/DictationMic";
import { AuraMaxConnectors } from "@/components/AuraMaxConnectors";
import { AuraMaxBrowser } from "@/components/AuraMaxBrowser";
import { AuraMaxBrand, MaxFeedIcon, MaxLibraryIcon } from "@/components/AuraMaxBrand";
import { AuraMaxOpening, AuraMaxWelcome } from "@/components/AuraMaxWelcome";
import {
  MAX_AVATAR_PX,
  MaxInvite,
  MaxSettings,
  maxAvatarBg,
  maxTheme,
} from "@/components/AuraMaxSettings";
import { Camera, Image as ImageIcon, UserPlus } from "lucide-react";
import { DEFAULT_MAX_PREFS, DEFAULT_MAX_SOUL, withHidden, withLike, withReaction, type MaxPrefs } from "@/lib/auraMaxWorkspace";
import { AuraMaxAppIcon } from "@/components/AuraMaxAppIcon";
import { AuraMaxVoice } from "@/components/AuraMaxVoice";
import { AuraMaxReminders } from "@/components/AuraMaxReminders";
import { MaxIdeaArtwork } from "@/components/MaxIdeaArtwork";
import { RichAnswer } from "@/components/RichAnswer";
import { FactCheckCard, SourceCards } from "@/components/MaxSources";
import { GoogleApps, SendTo } from "@/components/MaxExtras";
import { MaxSelfPanel } from "@/components/MaxSelfPanel";
import { MaxProcess } from "@/components/ChatProcess";
import { AuraMaxUpgrade, type MaxUpgradeAsk } from "@/components/AuraMaxUpgrade";
import { MaxBell, MaxNotesSheet, refreshMaxNotes, useMaxNotes } from "@/components/MaxNotifications";
import { noteTarget, type MaxAlert } from "@/lib/maxNotes";
import { CONNECT_NOTE } from "@/lib/connectReturn";
import { shareUrl } from "@/lib/siteUrl";
import { maxPhases } from "@/lib/maxPhases";
import { ApprovalQueue, EmployeeBanner } from "@/components/MaxEmployees";
import { employeeLabel, employeeOf, splitHandoffs } from "@/lib/maxEmployees";
import { mdTables, tablesCsv } from "@/lib/maxTables";
import {
  evaluateTasks,
  factCheck,
  isActive,
  isPaused,
  modeOf,
  ROLE_LABEL,
  mdToDoc,
  sourceLinks,
  MAX_GOAL_MIN,
  MAX_INPUT_BYTES,
  MAX_INPUTS,
  type MaxArtifact,
  type MaxInput,
  type MaxLog,
  type MaxNote,
  type MaxRole,
  type MaxStep,
} from "@/lib/maxCore";

export const Route = createFileRoute("/max")({
  validateSearch: z.object({
    tab: z.string().optional(),
    task: z.string().optional(),
    chat: z.string().optional(),
    detail: z.string().optional(),
    q: z.string().optional(),
    type: z.string().optional(),
    category: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "MAX by Neuron — your AI worker" },
      {
        name: "description",
        content:
          "Give MAX a task. It plans, searches the web, runs real code on its own cloud computer, makes charts and files, and writes the result in the background.",
      },
      { property: "og:title", content: "MAX by Neuron — your AI worker" },
      {
        property: "og:description",
        content: "Autonomous background tasks with live progress and a finished report.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "theme-color", content: "#f5f8fc", media: "(prefers-color-scheme: light)" },
      { name: "theme-color", content: "#0c131f", media: "(prefers-color-scheme: dark)" },
      { name: "apple-mobile-web-app-title", content: "MAX" },
    ],
    links: [
      { rel: "icon", type: "image/png", href: "/max-favicon.png" },
      { rel: "manifest", href: "/max.webmanifest" },
      { rel: "apple-touch-icon", href: "/max-icon-192.png" },
    ],
  }),
  component: MaxPage,
});

type Task = {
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

/** What MAX is doing, in plain words (the internal roles stay behind the scenes). */
const ACTION: Record<MaxRole, { label: string; Icon: typeof Globe }> = {
  lead: { label: "Planning", Icon: ListChecks },
  researcher: { label: "Searching the web", Icon: Globe },
  app: { label: "Reading your app", Icon: Blocks },
  browser: { label: "Using a website", Icon: Globe },
  analyst: { label: "Analysing", Icon: BarChart3 },
  coder: { label: "Running code on MAX's computer", Icon: Terminal },
  writer: { label: "Writing", Icon: PenLine },
  reviewer: { label: "Checking facts", Icon: ShieldCheck },
  podcast: { label: "Recording the podcast", Icon: Sparkles },
  image: { label: "Making pictures", Icon: Sparkles },
  builder: { label: "Building your mini app", Icon: Terminal },
};
const IDEAS = [
  {
    t: "Inbox brief",
    g: "Check my unread emails from the last 2 days, summarize what matters and draft replies for the important ones",
  },
  {
    t: "My day",
    g: "What's on my calendar this week? Find clashes and suggest free slots for focused work",
  },
  {
    t: "Drive finder",
    g: "Search my Google Drive for my latest documents and give me a summary of each",
  },
  {
    t: "Morning brief",
    g: "Give me my morning brief: today's calendar events, urgent unread emails, and what I should follow up on after each meeting. Draft follow-up emails for meetings that already ended.",
  },
  {
    t: "Price check",
    g: "Find the current best price for the product I name across Amazon, Flipkart and official stores in India, with links, and tell me if it's a good time to buy",
  },
  {
    t: "Deep compare",
    g: "Do a deep comparison of the options I name: research each from several sources, cross-check numbers, show a comparison table and give a clear winner with reasons, plus a Word report and chart",
  },
  {
    t: "Executive report",
    g: "Research the topic I name and create a polished executive report: Word document with summary, sections and tables, plus charts and an Excel sheet of the key numbers",
  },
  {
    t: "Phone deal hunt",
    g: "Compare the best 5G phones under ₹25,000 this month and recommend one",
  },
  { t: "Trip plan", g: "Plan a 3-day Hyderabad to Goa trip on a student budget with costs" },
  { t: "Market brief", g: "Research the top 5 AI tools for teachers and write a short guide" },
  {
    t: "Budget + chart",
    g: "Make a monthly budget for a ₹35,000 salary in Hyderabad with a pie chart and an Excel sheet",
  },
  {
    t: "Data compare",
    g: "Compare petrol vs EV running cost for 1,200 km a month over 5 years, with a chart",
  },
  {
    t: "Simulation Lab",
    g: "[Simulate] Should I open a small cafe in Hyderabad or start a cloud kitchen with ₹8 lakh? Simulate both with risks and pick one",
  },
  {
    t: "Agent Swarm",
    g: "[Swarm] Build a full launch plan for a Telugu edtech app: market, pricing, marketing, tech and finance agents working together",
  },
  {
    t: "Project Brain",
    g: "[Project: My App] Remember this project: goals, features and decisions so far are — ",
  },
  {
    t: "Engineer",
    g: "[Engineer] Build and test a Python expense tracker with categories, monthly totals and CSV export",
  },
  {
    t: "Adversarial Review",
    g: "[Verify] Is it true that electric scooters are cheaper than petrol scooters over 5 years in India? Challenge every claim",
  },
  {
    t: "Desktop Workflow",
    g: "[Desktop] Collect this month's expense mails from my Gmail, build an Excel summary with a pie chart, export a PDF report and draft an email to my accountant with it",
  },
  {
    t: "Data Intelligence",
    g: "[Data] Analyse my attached sales file: find patterns, anomalies, forecast next 3 months, cluster customers and build an interactive dashboard",
  },
  {
    t: "Weekend weather",
    g: "Hyderabad lo ee weekend weather ela untundi, outdoor plan suggestions ivvu",
  },
];

const GROUPS = [
  { name: "DIGITAL EMPLOYEES", Icon: Briefcase, items: [] as string[] },
  {
    name: "DEEP RESEARCH",
    Icon: Globe,
    items: ["Deep compare", "Executive report", "Market brief", "Trip plan"],
  },
  {
    name: "MONEY & NUMBERS",
    Icon: BarChart3,
    items: ["Price check", "Phone deal hunt", "Budget + chart", "Data compare"],
  },
  {
    name: "YOUR APPS",
    Icon: Mail,
    items: ["Morning brief", "Inbox brief", "My day", "Drive finder"],
  },
  {
    name: "ADVANCED MODES",
    Icon: Sparkles,
    items: [
      "Simulation Lab",
      "Agent Swarm",
      "Project Brain",
      "Engineer",
      "Adversarial Review",
      "Data Intelligence",
    ],
  },
];

/** Plain names and one-line explanations for each ready-made job group. */
const GROUP_INFO: Record<string, { label: string; desc: string }> = {
  "DIGITAL EMPLOYEES": {
    label: "Digital employees",
    desc: "Give a whole job to a trained role — it follows a fixed checklist, double-checks every figure and asks before anything leaves AURA.",
  },
  "DEEP RESEARCH": {
    label: "Research & reports",
    desc: "MAX reads many websites, compares them and writes a report with tables, charts and files.",
  },
  "MONEY & NUMBERS": {
    label: "Money & numbers",
    desc: "Prices, budgets and calculations — worked out with real code, with a chart and a spreadsheet.",
  },
  "YOUR APPS": {
    label: "Email & calendar",
    desc: "MAX reads your connected Gmail, Calendar and Drive. It never sends or changes anything without your OK.",
  },
  "ADVANCED MODES": {
    label: "Expert modes",
    desc: "Special ways of working: simulate options, a team of agents, build code, or challenge every claim.",
  },
};

const IDEA_SUBTITLE: Record<string, string> = {
  "Inbox brief": "Important emails & draft replies",
  "My day": "Meetings, clashes & focus time",
  "Drive finder": "Find the documents that matter",
  "Morning brief": "Today's priorities, all in one place",
  "Price check": "Compare stores & current prices",
  "Deep compare": "Evidence, trade-offs & a clear verdict",
  "Executive report": "A researched report with charts",
  "Phone deal hunt": "The best phones for your budget",
  "Trip plan": "An itinerary with a realistic budget",
  "Market brief": "Research a market or industry",
  "Budget + chart": "A monthly plan with a spreadsheet",
  "Data compare": "Put the numbers side by side",
  "Simulation Lab": "Scenarios, uncertainty & risk",
  "Agent Swarm": "Explore a problem from every angle",
  "Project Brain": "Continue with your project context",
  Engineer: "Build, run & check real code",
  "Adversarial Review": "Challenge claims & examine evidence",
  "Data Intelligence": "Patterns, anomalies & forecasts",
};

const ago = (iso: string) => {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return s < 60
    ? `${s}s`
    : s < 3600
      ? `${Math.round(s / 60)}m`
      : s < 86400
        ? `${Math.round(s / 3600)}h`
        : `${Math.round(s / 86400)}d`;
};
const statusWord = (s: string) =>
  s === "queued"
    ? "Starting"
    : s === "running"
      ? "Working"
      : s === "done"
        ? "Done"
        : s === "cancelled"
          ? "Stopped"
          : "Couldn't finish";

async function api(body: object) {
  return fetch("/api/max", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify(body),
  });
}

const MAX_NAV = [
  { id: "chat", label: "Main chat", Icon: MessageCircle },
  { id: "feed", label: "Feed", Icon: MaxFeedIcon },
  { id: "ideas", label: "Ideas", Icon: Lightbulb },
  { id: "goals", label: "Goals", Icon: SquareCheck },
  { id: "library", label: "Library", Icon: MaxLibraryIcon },
];
const IDEA_ICON: Record<string, typeof Globe> = {
  "Inbox brief": Mail,
  "My day": CalendarDays,
  "Drive finder": FolderSearch,
  "Morning brief": Bell,
  "Price check": Search,
  "Deep compare": Layers,
  "Executive report": FileText,
  "Phone deal hunt": Phone,
  "Trip plan": Navigation,
  "Market brief": Globe,
  "Budget + chart": BarChart3,
  "Data compare": Activity,
  "Simulation Lab": FlaskConical,
  "Agent Swarm": Blocks,
  "Project Brain": Cpu,
  Engineer: Terminal,
  "Adversarial Review": ShieldCheck,
  "Data Intelligence": Sparkles,
};
type InstallPrompt = Event & { prompt: () => Promise<void> };
function MaxPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const pane = [...MAX_NAV.map((x) => x.id), "connectors", "browser"].includes(search.tab ?? "chat")
    ? (search.tab ?? "chat")
    : "chat";
  const sel = search.task ?? null;
  const conversationId = search.chat ?? null;
  const detail = ["simple", "steps", "logs"].includes(search.detail ?? "")
    ? (search.detail ?? "simple")
    : "simple";
  const query = search.q ?? "";
  const fileType = search.type === "media" ? "media" : "files";
  const setPane = (tab: string) => {
    void navigate({ to: ".", search: (prev) => ({ ...prev, tab }) });
  };
  const setSel = (task: string | null) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, task: task ?? undefined }) });
  const setConversationId = (chat: string | null) =>
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, chat: chat ?? undefined, task: undefined }),
    });
  const setDetail = (detail: string) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, detail }) });
  const setQuery = (q: string) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, q: q || undefined }), replace: true });
  const setFileType = (type: string) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, type }) });
  const [records, setRecords] = useState<WorkspaceRow[]>([]);
  const [rules, setRules] = useState<MaxRule[]>([]);
  const [workspaceMore, setWorkspaceMore] = useState(false);
  const workspaceOffset = useRef(0);
  const [workspaceError, setWorkspaceError] = useState("");
  const [groupingError, setGroupingError] = useState(false);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [linksReady, setLinksReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [hasMoreTasks, setHasMoreTasks] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const olderLoaded = useRef(false);
  const [goalId, setGoalId] = useState<string | null>(null);
  const [fresh, setFresh] = useState(false);
  const [hub, setHub] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [browserGoal, setBrowserGoal] = useState("");
  const [browserVisited, setBrowserVisited] = useState(false);
  useEffect(() => {
    if (pane === "browser") setBrowserVisited(true);
  }, [pane]);
  const openBrowser = (value = "") => {
    setBrowserGoal(value);
    setBrowserVisited(true);
    setPane("browser");
    setShowList(false);
  };
  const [hubTab, setHubTab] = useState("activity");
  const [conversationDialog, setConversationDialog] = useState(false);
  const [conversationTitle, setConversationTitle] = useState("");
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [prefsLocal, setPrefsLocal] = useState<MaxPrefs | null>(null);
  const prefsId = useRef<string | undefined>(undefined);
  const prefsQueue = useRef<Promise<boolean>>(Promise.resolve(true));
  const notifyRef = useRef(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    // Back from connecting an app in this same tab (popups blocked) or in the phone's browser: say how it went.
    try {
      const raw = sessionStorage.getItem(CONNECT_NOTE);
      if (raw) {
        sessionStorage.removeItem(CONNECT_NOTE);
        const note = JSON.parse(raw) as { name?: unknown; ok?: unknown };
        const name = typeof note.name === "string" ? note.name.slice(0, 40) : "App";
        if (note.ok === true) toast.success(`${name} connected.`);
        else toast.error(`${name} was not connected. Try again.`);
      }
    } catch {
      /* storage blocked */
    }
    const done = (e: Event) => {
      const d = (e as CustomEvent<{ ok?: boolean }>).detail;
      if (d && d.ok === false) toast.error("The app was not connected. Try again.");
    };
    window.addEventListener("max-connect-done", done);
    return () => window.removeEventListener("max-connect-done", done);
  }, []);
  useEffect(() => {
    const listener = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", listener);
    return () => window.removeEventListener("beforeinstallprompt", listener);
  }, []);
  const workspace = useCallback(
    async (body: object): Promise<MaxWorkspaceData & { record?: WorkspaceRow; rule?: MaxRule }> => {
      const headers = await requireAccountHeaders().catch((error: Error) => {
        toast.info(error.message);
        throw error;
      });
      const r = await fetch("/api/max-workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
      });
      const j = await r.json();
      if (!r.ok) {
        toast.error(j.error ?? "MAX workspace unavailable.");
        throw new Error(j.error ?? "MAX workspace unavailable.");
      }
      return j;
    },
    [],
  );
  const loadWorkspace = useCallback(
    async (reset = true) => {
      try {
        const offset = reset ? 0 : workspaceOffset.current;
        const j = await workspace({ op: "list", offset });
        setRecords((r) =>
          reset
            ? [...j.records, ...r.filter((x) => x.kind === "link")]
            : [...r, ...j.records.filter((x) => !r.some((y) => y.id === x.id))],
        );
        setRules((r) =>
          reset ? j.rules : [...r, ...j.rules.filter((x) => !r.some((y) => y.id === x.id))],
        );
        workspaceOffset.current = offset + 50;
        setWorkspaceMore(j.hasMore);
        setWorkspaceReady(true);
        setWorkspaceError("");
      } catch {
        setWorkspaceError("Your saved workspace couldn't be loaded. Nothing has been changed.");
      }
    },
    [workspace],
  );
  const loadLinks = useCallback(
    async (ids: string[]) => {
      try {
        const j = await workspace({ op: "links", taskIds: ids });
        setGroupingError(false);
        setLinksReady(true);
        setRecords((r) => [
          ...r.filter((x) => x.kind !== "link" || !ids.includes(x.taskId)),
          ...j.records,
        ]);
      } catch {
        setGroupingError(true);
      }
    },
    [workspace],
  );
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [goal, setGoal] = useState("");
  const [sending, setSending] = useState(false);
  // Why MAX's upgrade sheet is open: a free limit was reached, or the person tapped Upgrade. Null keeps it closed.
  const [upgrade, setUpgrade] = useState<MaxUpgradeAsk | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [settingsPage, setSettingsPage] = useState<"notifications" | undefined>(undefined);
  const upgradeOpen = upgrade !== null;
  const [ultra, setUltra] = useState(true);
  useEffect(() => {
    if (signedIn !== true) return;
    void supabase
      .from("aura_subscriptions")
      .select("id")
      .eq("status", "active")
      .in("plan", ["ultra", "flash"])
      .gt("current_period_end", new Date().toISOString())
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setUltra(!!data));
    // Checked again when the sheet closes, so a plan approved meanwhile shows without a reload.
  }, [signedIn, upgradeOpen]);
  const [need, setNeed] = useState<string[]>([]);
  const [files, setFiles] = useState<MaxInput[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [, setNow] = useState(0);
  const ticking = useRef(false);
  const seen = useRef(new Map<string, string>());
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // True while the chat is scrolled well above its newest message: offers "Jump to latest".
  const [away, setAway] = useState(false);
  const [wide, setWide] = useState(false);
  const [showList, setShowList] = useState(false);
  const group = GROUPS.some((g) => g.name === search.category)
    ? (search.category ?? "DIGITAL EMPLOYEES")
    : "DIGITAL EMPLOYEES";
  const setGroup = (category: string) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, category }) });
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("max_tasks")
      .select(
        "id,goal,status,plan,log,result,error,created_at,updated_at,parent_id,artifacts,notes,inputs,suggestions,repeat,next_run_at,share_id,lease_until",
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(40);
    if (error) {
      setLoadError("Your tasks couldn’t be loaded. Your saved work has not been changed.");
      return;
    }
    setLoadError("");
    const next = (data as unknown as Task[]) ?? [];
    // Tell the user when a task they watched start finishes while the page is open.
    for (const t of next) {
      const was = seen.current.get(t.id);
      if (was && isActive(was) && !isActive(t.status)) {
        // The notification list announces it (toast, bell, and a device alert when MAX is in the background).
        refreshMaxNotes();
      }
      seen.current.set(t.id, t.status);
    }
    setTasks((old) => [...next, ...old.filter((t) => !next.some((n) => n.id === t.id))]);
    if (!olderLoaded.current) setHasMoreTasks(next.length === 40);
    await loadLinks(next.map((t) => t.id));
  }, [loadLinks]);
  async function loadMoreTasks() {
    setLoadingMore(true);
    try {
      const { data, error } = await supabase
        .from("max_tasks")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(tasks.length, tasks.length + 39);
      if (error) {
        toast.error("Couldn’t load older tasks.");
        return;
      }
      const next = (data ?? []) as unknown as Task[];
      setTasks((old) => [...old, ...next.filter((t) => !old.some((x) => x.id === t.id))]);
      setHasMoreTasks(next.length === 40);
      olderLoaded.current = true;
      await loadLinks(next.map((t) => t.id));
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => {
        authed.current = !!data.session;
        setSignedIn(!!data.session);
        setEmail(data.session?.user.email ?? "");
        if (data.session) {
          void load();
          void loadWorkspace(true);
        } else {
          setWorkspaceReady(true);
          setLinksReady(true);
        }
      })
      .catch(() => {
        setSignedIn(false);
        setWorkspaceReady(true);
        setLinksReady(true);
      });
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, [load, loadWorkspace]);

  // Signing in or out on the welcome screen must open or close MAX at once, without a reload.
  const authed = useRef<boolean | null>(null);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION" || !!session === authed.current) return;
      authed.current = !!session;
      setSignedIn(!!session);
      setEmail(session?.user.email ?? "");
      if (session) {
        // Deferred: the auth client must finish its own work before more requests start from this callback.
        setTimeout(() => {
          void load();
          void loadWorkspace(true);
        }, 0);
      } else {
        setWorkspaceReady(true);
        setLinksReady(true);
      }
    });
    return () => data.subscription.unsubscribe();
  }, [load, loadWorkspace]);

  useEffect(() => {
    if (!sel || signedIn !== true || tasks.some((t) => t.id === sel)) return;
    let off = false;
    void supabase
      .from("max_tasks")
      .select("*")
      .eq("id", sel)
      .maybeSingle()
      .then(({ data, error }) => {
        if (off) return;
        if (error) {
          setLoadError("This task couldn’t be loaded. Try again.");
          return;
        }
        if (data) {
          setTasks((old) =>
            old.some((t) => t.id === sel) ? old : [...old, data as unknown as Task],
          );
          void loadLinks([sel]);
        }
      });
    return () => {
      off = true;
    };
  }, [sel, signedIn, tasks, loadLinks]);
  const current = tasks.find((t) => t.id === sel) ?? null;
  // While open, help the visible (or newest) running task along; background runners cover the rest.
  const driveId =
    (current && isActive(current.status) && !isPaused(current)
      ? current.id
      : tasks.find((t) => isActive(t.status) && !isPaused(t))?.id) ?? null;
  useEffect(() => {
    if (!driveId) return;
    let stop = false;
    const tick = async () => {
      if (stop || ticking.current) return;
      ticking.current = true;
      try {
        await api({ action: "tick", id: driveId });
      } catch {
        /* background continues */
      } finally {
        ticking.current = false;
      }
      if (!stop) load();
    };
    tick();
    const poll = setInterval(() => {
      void tick();
    }, 2000);
    return () => {
      stop = true;
      clearInterval(poll);
    };
  }, [driveId, load]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
    // The box is hidden on other tabs, so measure again when the chat comes back.
  }, [goal, pane]);

  // Like a messaging app, the conversation opens at its newest message.
  const turnCount = tasks.length + records.filter((r) => r.kind === "call").length;
  useEffect(() => {
    if (pane !== "chat" || sel || !turnCount) return;
    const el = contentRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [pane, sel, turnCount, conversationId, linksReady]);
  // Every other screen, and an opened task, starts from its top instead of the last screen's scroll position.
  // The router puts the old position back right after a tab change, so the reset is repeated on the next frame.
  useEffect(() => {
    if (pane === "chat" && !sel) return;
    const toTop = () => {
      if (contentRef.current) contentRef.current.scrollTop = 0;
    };
    toTop();
    const frame = requestAnimationFrame(toTop);
    return () => cancelAnimationFrame(frame);
  }, [pane, sel]);

  const steering = !!current && isActive(current.status);
  async function send() {
    if (signedIn !== true) {
      toast.info("Sign in with your AURA account to start MAX tasks.");
      return;
    }
    if (loadError || workspaceError || groupingError || !workspaceReady || !linksReady) {
      toast.error("Wait for your workspace to load, or retry its connection.");
      return;
    }
    const g = goal.trim();
    if (g.length < (steering ? 2 : MAX_GOAL_MIN)) {
      toast.error("Tell MAX a little more about the task.");
      return;
    }
    setSending(true);
    try {
      if (steering && current) {
        // Change direction while MAX is still working — later steps follow it.
        const r = await api({ action: "steer", id: current.id, text: g });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) {
          toast.error(j.error ?? "Couldn't send that to MAX.");
          return;
        }
        setGoal("");
        toast.success("MAX got it — adjusting the next steps.");
        await load();
        return;
      }
      const metadata = records.filter((r): r is MaxTaskLink => r.kind === "link");
      const parent = current ?? conversationParent(tasks, metadata, conversationId, fresh);
      const linkedGoal = goalId ?? (parent ? taskLink(parent, tasks, metadata)?.goalId : null);
      const r = await api({
        action: "create",
        goal: g,
        ...(parent ? { parentId: parent.id } : {}),
        ...(conversationId ? { conversationId } : {}),
        ...(linkedGoal ? { goalId: linkedGoal } : {}),
        ...(files.length ? { inputs: files } : {}),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 409 && Array.isArray(j.needApps)) {
        setNeed(j.needApps);
        return;
      }
      // Only a used-up free allowance opens the upgrade sheet; any other refusal is just a message.
      if (j.limit) {
        setUpgrade({ reason: j.error, limit: true });
        return;
      }
      if (!r.ok) {
        toast.error(j.error ?? "Couldn't start MAX.");
        return;
      }
      setNeed([]);
      setGoal("");
      setFiles([]);
      setSel(j.task.id);
      setFresh(false);
      await load();
    } catch {
      toast.error("Couldn’t reach MAX. Your message is still here — try again.");
    } finally {
      setSending(false);
    }
  }
  /** A task MAX starts during a voice call. The sentence returned is what MAX is told, so it never claims a start that failed. */
  async function startVoiceTask(g: string): Promise<string> {
    if (signedIn !== true) return "The user is not signed in, so no task was started.";
    if (g.length < MAX_GOAL_MIN) return "The task was too short. Ask the user for more detail.";
    try {
      const r = await api({ action: "create", goal: g, ...(conversationId ? { conversationId } : {}) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 409 && Array.isArray(j.needApps)) {
        setNeed(j.needApps);
        return "Not started: this task needs one of the user's apps connected first. Tell them to connect it on the screen, then ask again.";
      }
      if (j.limit) {
        setUpgrade({ reason: j.error, limit: true });
        return `Not started: ${j.error ?? "the user's task limit is used up."}`;
      }
      if (!r.ok) return `Not started: ${j.error ?? "MAX could not start the task."}`;
      setFresh(false);
      await load();
      return "started";
    } catch {
      return "Not started: MAX could not be reached. Ask the user to try again.";
    }
  }
  async function attach(list: FileList | null) {
    if (!list?.length) return;
    const { data } = await supabase.auth.getUser();
    const uid = data.user?.id;
    if (!uid) return;
    setUploading(true);
    try {
      for (const f of Array.from(list).slice(0, MAX_INPUTS - files.length)) {
        if (f.size > MAX_INPUT_BYTES) {
          toast.error(`${f.name} is bigger than 10 MB.`);
          continue;
        }
        const name =
          f.name
            .replace(/[^\w .-]+/g, "_")
            .replace(/^[^\w]+/, "")
            .slice(-80) || "file.txt";
        const path = `${uid}/inputs/${crypto.randomUUID()}-${name}`;
        const { error } = await supabase.storage
          .from("max-artifacts")
          .upload(path, f, { contentType: f.type || "application/octet-stream" });
        if (error) {
          toast.error(`Couldn't attach ${f.name}.`);
          continue;
        }
        setFiles((x) => [
          ...x,
          { name, path, mime: f.type || "application/octet-stream", size: f.size },
        ]);
      }
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  async function setRepeat(id: string, repeat: "daily" | "weekly" | null) {
    try {
      const r = await api({ action: "repeat", id, repeat });
      if (r.ok) {
        toast.success(
          repeat ? `MAX will redo this ${repeat} and tell you what changed.` : "Repeat turned off.",
        );
        load();
      } else toast.error("Couldn't change the repeat.");
    } catch {
      toast.error("Couldn’t reach MAX to change the repeat.");
    }
  }
  async function shareLink(t: Task): Promise<string | null> {
    let shareId = t.share_id;
    if (!shareId) {
      const r = await api({ action: "share", id: t.id, on: true });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.shareId) {
        toast.error(j.error ?? "Couldn't make a share link.");
        return null;
      }
      shareId = j.shareId as string;
      load();
    }
    return shareUrl(`/max/share/${shareId}`);
  }
  async function share(t: Task) {
    const url = await shareLink(t);
    if (!url) return;
    try {
      if (navigator.share && !wide)
        await navigator.share({
          title: "MAX result",
          text: employeeLabel(t.goal).slice(0, 100),
          url,
        });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Share link copied — anyone with it can read this result.");
      }
    } catch {
      /* closed the share sheet */
    }
  }
  async function taskAction(
    action: "pause" | "resume" | "cancel" | "steer",
    id: string,
    text?: string,
  ) {
    try {
      const r = await api({ action, id, ...(text ? { text } : {}) });
      if (!r.ok) {
        const j = await r.json();
        toast.error(j.error ?? "Couldn’t change this task.");
        return;
      }
      toast.success(
        action === "pause"
          ? "Paused."
          : action === "resume"
            ? "Resumed."
            : action === "cancel"
              ? "Stopped."
              : "MAX got the new direction.",
      );
      await load();
    } catch {
      toast.error("Couldn’t reach MAX. Try again.");
    }
  }
  async function stop(id: string) {
    await taskAction("cancel", id);
  }
  async function remove(id: string) {
    const files = tasks.find((x) => x.id === id)?.artifacts ?? [];
    const { error } = await supabase.from("max_tasks").delete().eq("id", id);
    if (error) {
      toast.error("Couldn’t remove that task.");
      return;
    }
    if (files.length) {
      const { error: storageError } = await supabase.storage
        .from("max-artifacts")
        .remove(files.map((f) => f.path));
      if (storageError) toast.error("The task was deleted, but some files could not be removed.");
    }
    setTasks((t) => t.filter((x) => x.id !== id));
    if (sel === id) setSel(null);
  }

  const hint = steering
    ? "New instruction for MAX"
    : current
      ? "Follow-up"
      : goal.length > 1500
        ? `${goal.length} / 2000`
        : "";
  const composer = (
    <div>
      {need.length > 0 && (
        <div className="mx-need">
          <p>
            This task needs your{" "}
            {need
              .map((n) =>
                n === "google_mail"
                  ? "Gmail"
                  : n === "google_calendar"
                    ? "Google Calendar"
                    : "Google Drive",
              )
              .join(" & ")}
            . Connect once — MAX reads it, and asks you before sending or creating anything.
          </p>
          <GoogleApps
            only={need}
            onConnected={(left) => {
              setNeed(left);
              if (!left.length) {
                toast.success("Connected — starting your task.");
                void send();
              }
            }}
          />
        </div>
      )}
      {hint && <p className="mx-composer-hint">{hint}</p>}
      <div className="max-composer">
        {files.length > 0 && (
          <div className="mx-composer-files">
            {files.map((f) => (
              <span key={f.path}>
                <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="max-w-[140px] truncate">{f.name}</span>
                <Button
                  variant="ghost"
                  type="button"
                  aria-label={`Remove ${f.name}`}
                  onClick={() => setFiles((x) => x.filter((y) => y.path !== f.path))}
                  className="h-6 w-6 rounded-full p-0"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </span>
            ))}
          </div>
        )}
        <div className="mx-composer-row">
          {steering ? (
            <span className="w-3 shrink-0" />
          ) : (
            <>
              <input
                ref={fileRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => attach(e.target.files)}
                accept=".csv,.xlsx,.xls,.json,.txt,.md,.pdf,.docx,.pptx,.png,.jpg,.jpeg"
              />
              <input
                ref={cameraRef}
                type="file"
                className="hidden"
                accept="image/png,image/jpeg"
                capture="environment"
                onChange={(e) => attach(e.target.files)}
              />
              <input
                ref={photoRef}
                type="file"
                multiple
                className="hidden"
                accept="image/png,image/jpeg"
                onChange={(e) => attach(e.target.files)}
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    type="button"
                    disabled={uploading || files.length >= MAX_INPUTS}
                    aria-label="Attach files"
                    className="mx-composer-plus"
                  >
                    {uploading ? <Loader2 className="animate-spin" /> : <Plus strokeWidth={1.8} />}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" side="top" className="max-workspace mx-pop">
                  <DropdownMenuItem onSelect={() => cameraRef.current?.click()}>
                    <Camera size={18} />
                    Take a photo
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => photoRef.current?.click()}>
                    <ImageIcon size={18} />
                    Photos
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => fileRef.current?.click()}>
                    <Paperclip size={18} />
                    Add files
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
          <textarea
            ref={inputRef}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            rows={1}
            maxLength={2000}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                window.matchMedia("(min-width: 1024px)").matches
              ) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={
              steering ? "Change direction or add details…" : current ? "Ask a follow-up…" : "Message"
            }
            aria-label="Task for MAX"
          />
          <span className="mx-composer-mic">
            <DictationMic value={goal} onChange={setGoal} />
          </span>
          {(goal.trim().length > 0 || sending) && (
            <Button
              variant="ghost"
              type="button"
              onClick={send}
              disabled={
                signedIn !== true ||
                !!loadError ||
                !!workspaceError ||
                groupingError ||
                !workspaceReady ||
                !linksReady ||
                sending ||
                uploading ||
                goal.trim().length < (steering ? 2 : MAX_GOAL_MIN)
              }
              aria-label={steering ? "Send instruction" : "Start task"}
              className="max-send disabled:opacity-40"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : steering ? (
                <Navigation className="h-4 w-4" />
              ) : (
                <ArrowUp className="h-5 w-5" />
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  const newTask = () => {
    setFresh(true);
    void navigate({ to: ".", search: (prev) => ({ ...prev, task: undefined, tab: "chat" }) });
    setShowList(false);
    setGoal("");
    setGoalId(null);
    inputRef.current?.focus();
  };
  const pickIdea = (g: string) => {
    setFresh(true);
    setGoalId(null);
    void navigate({ to: ".", search: (prev) => ({ ...prev, task: undefined, tab: "chat" }) });
    setGoal(g);
    setHub(false);
    setShowList(false);
  };
  const openTask = (id: string) => {
    setFresh(false);
    const t = tasks.find((t) => t.id === id);
    const chat = t
      ? (taskLink(
          t,
          tasks,
          records.filter((r): r is MaxTaskLink => r.kind === "link"),
        )?.conversationId ?? null)
      : null;
    void navigate({
      to: ".",
      search: (prev) => ({ ...prev, chat: chat ?? undefined, task: id, tab: "chat" }),
    });
    setShowList(false);
    setHub(false);
  };

  const conversations = records.filter((r): r is MaxConversation => r.kind === "conversation");
  const objectives = records.filter((r): r is MaxObjective => r.kind === "goal");
  const links = records.filter((r): r is MaxTaskLink => r.kind === "link");
  const visibleTasks =
    groupingError || !linksReady ? [] : conversationTasks(tasks, links, conversationId);
  // Oldest first, newest at the bottom like any chat; voice calls sit between the tasks by when they happened.
  const chatTimeline: (AuraMaxTask | MaxCall)[] = [
    ...visibleTasks,
    ...records.filter((r): r is MaxCall => r.kind === "call" && r.conversationId === conversationId),
  ]
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const active = tasks.filter((t) => isActive(t.status));
  const finished = tasks.filter((t) => t.status === "done");
  const upcoming = maxScheduledTasks(tasks);
  const openHub = (tab: string) => {
    if (tab === "apps") {
      setPane("connectors");
      setShowList(false);
      return;
    }
    setHubTab(tab);
    setHub(true);
  };
  const openNote = (n: MaxAlert) => {
    setNotesOpen(false);
    void notes.read(n.id);
    const to = noteTarget(n.path);
    if (to.task) openTask(to.task);
    else {
      setPane(to.tab ?? "feed");
      setHub(false);
      setShowList(false);
    }
  };
  const notes = useMaxNotes(signedIn === true, notifyRef.current, (n) => openNote(n));
  const title = conversations.find((c) => c.id === conversationId)?.title ?? "Main conversation";
  async function createConversation() {
    setFresh(false);
    const title = conversationTitle.trim();
    if (!title) return;
    setWorkspaceBusy(true);
    try {
      const j = await workspace({ op: "save", record: { kind: "conversation", title } });
      if (j.record) {
        setRecords((r) => [j.record!, ...r]);
        void navigate({
          to: ".",
          search: (prev) => ({ ...prev, chat: j.record!.id, task: undefined, tab: "chat" }),
        });
        setConversationDialog(false);
        setConversationTitle("");
        setShowList(false);
      }
    } catch {
      /* The workspace request already shows its error. Keep the name for retry. */
    } finally {
      setWorkspaceBusy(false);
    }
  }
  async function saveRecord(record: WorkspaceRecord, id?: string) {
    try {
      const j = await workspace({ op: "save", record, ...(id ? { id } : {}) });
      if (!j.record) return false;
      setRecords((r) => [j.record!, ...r.filter((x) => x.id !== j.record!.id)]);
      return true;
    } catch {
      return false;
    }
  }
  async function deleteRecord(id: string) {
    try {
      await workspace({ op: "delete", id });
      setRecords((r) =>
        r
          .filter((x) => x.id !== id)
          .map((x) =>
            x.kind === "link"
              ? {
                  ...x,
                  conversationId: x.conversationId === id ? null : x.conversationId,
                  goalId: x.goalId === id ? null : x.goalId,
                }
              : x,
          ),
      );
      setRules((r) => r.filter((x) => x.id !== id));
      if (goalId === id) setGoalId(null);
      if (conversationId === id) {
        setConversationId(null);
        setSel(null);
      }
      return true;
    } catch {
      return false;
    }
  }
  async function saveRule(text: string, id?: string) {
    try {
      const j = await workspace({ op: "rule", text, ...(id ? { id } : {}) });
      if (!j.rule) return false;
      setRules((r) => [j.rule!, ...r.filter((x) => x.id !== j.rule!.id)]);
      return true;
    } catch {
      return false;
    }
  }
  const prefsRow = records.find((r) => r.kind === "prefs");
  if (prefsRow) prefsId.current = prefsRow.id;
  const prefs: MaxPrefs =
    prefsLocal ??
    (prefsRow
      ? (({ id: _id, created_at: _at, ...saved }) => saved)(prefsRow)
      : DEFAULT_MAX_PREFS);
  const discover = useMaxDiscover(signedIn === true && (pane === "feed" || pane === "ideas"), prefs.feedPrompt.trim());
  const watch = useMaxWatch(signedIn === true && pane === "feed");
  const agentName = prefs.agentName;
  // Light, dark or the device's own setting. The class sits on <html> so MAX's popups follow it too,
  // and it is removed on leaving MAX so AURA keeps its own look.
  const mode = prefs.mode;
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      document.documentElement.classList.toggle(
        "mx-dark",
        mode === "dark" || (mode === "system" && media.matches),
      );
    apply();
    media.addEventListener("change", apply);
    return () => {
      media.removeEventListener("change", apply);
      document.documentElement.classList.remove("mx-dark");
    };
  }, [mode]);
  const theme = maxTheme(prefs.theme);
  // Saves run one after another so two quick taps never create two preference rows.
  function savePrefs(next: MaxPrefs) {
    setPrefsLocal(next);
    const run = prefsQueue.current.then(async () => {
      try {
        const j = await workspace({
          op: "save",
          record: next,
          ...(prefsId.current ? { id: prefsId.current } : {}),
        });
        if (!j.record) throw new Error("not saved");
        prefsId.current = j.record.id;
        setRecords((r) => [j.record!, ...r.filter((x) => x.kind !== "prefs")]);
        return true;
      } catch {
        setPrefsLocal(null);
        return false;
      }
    });
    prefsQueue.current = run;
    return run;
  }
  async function exportData() {
    try {
      const all: unknown[] = [];
      for (let from = 0; ; from += 200) {
        const { data, error } = await supabase
          .from("max_tasks")
          .select("*")
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(from, from + 199);
        if (error) throw error;
        all.push(...(data ?? []));
        if (!data || data.length < 200) break;
      }
      const saved: unknown[] = [];
      const preferences: unknown[] = [];
      for (let offset = 0; ; offset += 50) {
        const j = await workspace({ op: "list", offset });
        saved.push(...j.records);
        preferences.push(...j.rules);
        if (!j.hasMore) break;
      }
      const blob = new Blob(
        [JSON.stringify({ exportedAt: new Date().toISOString(), tasks: all, workspace: saved, preferences }, null, 2)],
        { type: "application/json" },
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `max-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast.success(`Downloaded ${all.length} tasks and ${saved.length} saved items.`);
    } catch {
      toast.error("Your data couldn't be downloaded. Nothing was changed. Try again.");
    }
  }
  /** Each pasted line becomes one remembered preference; duplicates and empty lines are skipped. */
  async function importMemory(text: string) {
    const lines = [
      ...new Set(
        text
          .split("\n")
          .map((l) => l.replace(/^[\s\-*•\d.)]+/, "").trim().slice(0, 1000))
          .filter((l) => l.length > 2 && !rules.some((r) => r.text === l)),
      ),
    ].slice(0, 20);
    if (!lines.length) {
      toast.info("Nothing new to import.");
      return 0;
    }
    let saved = 0;
    for (const line of lines) if (await saveRule(line)) saved++;
    if (saved < lines.length) toast.error("Some lines couldn't be saved. Try again.");
    return saved;
  }
  async function resetMax() {
    try {
      await workspace({ op: "reset", confirm: "RESET" });
      window.location.href = "/max";
      return true;
    } catch {
      toast.error("MAX couldn't be reset. Try again.");
      return false;
    }
  }
  const textFile = (folder: string, name: string, text: string) => ({
    folder,
    name,
    text,
    size: new Blob([text]).size,
    date: prefsRow?.created_at ?? "",
  });
  const systemFiles = [
    textFile("memory", "SOUL.md", `# SOUL.md\n\n${prefs.soul.trim() || DEFAULT_MAX_SOUL}\n`),
    textFile(
      "memory",
      "MEMORY.md",
      `# MEMORY.md\n\n## Preferences\n${rules.map((r) => `- ${r.text}`).join("\n") || "(none yet)"}\n`,
    ),
    textFile(
      "config",
      "settings.json",
      JSON.stringify(
        {
          agentName: prefs.agentName,
          theme: prefs.theme,
          mode: prefs.mode,
          avatarSize: prefs.avatarSize,
          avatarBg: prefs.avatarBg,
          notify: prefs.notify,
          askAlways: prefs.askAlways,
          appPermissions: prefs.appPerms,
        },
        null,
        2,
      ),
    ),
  ];
  notifyRef.current = prefs.notify;
  const navigatePane = (value: string) => {
    setPane(value);
    setShowList(false);
  };
  const closeMenu = () => setShowList(false);
  const navigation = (bar: boolean) => (
    <nav aria-label="MAX navigation" className={bar ? "mx-tabbar" : "mx-navigation"}>
      {MAX_NAV.map(({ id, label, Icon }) => (
        <Link
          key={id}
          to="/max"
          search={(prev) => ({ ...prev, tab: id })}
          className={pane === id ? "mx-nav-active" : ""}
          aria-current={pane === id ? "page" : undefined}
          aria-label={label}
          title={label}
          onClick={() => setShowList(false)}
        >
          <Icon size={bar ? 24 : 22} strokeWidth={1.8} />
          <span>{label}</span>
          {id === "feed" && active.length > 0 && <small>{active.length}</small>}
        </Link>
      ))}
    </nav>
  );
  const rail = (
    <>
      <div className="mx-rail-scroll">
      <Link to="/max" search={{ tab: "chat" }} className="mx-rail-title" onClick={closeMenu}>
        {agentName}
      </Link>
      <span className="mx-rail-caption mx-rail-tabs">TABS</span>
      {navigation(false)}
      <div className="mx-rail-divider mx-rail-tabs" />
      <span className="mx-rail-caption">MORE</span>
      <button
        type="button"
        className={`mx-rail-item ${pane === "connectors" ? "mx-nav-active" : ""}`}
        onClick={() => openHub("apps")}
      >
        <Plug size={22} strokeWidth={1.8} />
        Connectors
      </button>
      <button
        type="button"
        className={`mx-rail-item ${pane === "browser" ? "mx-nav-active" : ""}`}
        onClick={() => openBrowser()}
      >
        <Globe size={22} strokeWidth={1.8} />
        Open browser
      </button>
      <button
        type="button"
        className="mx-rail-item"
        onClick={() => {
          setShowList(false);
          openHub("upcoming");
        }}
      >
        <Bell size={22} strokeWidth={1.8} />
        Reminders
      </button>
      <button type="button" className="mx-rail-item" onClick={newTask}>
        <Plus size={22} strokeWidth={1.8} />
        New task
      </button>
      <button
        type="button"
        className="mx-rail-item"
        onClick={() => {
          setConversationDialog(true);
          setShowList(false);
        }}
      >
        <SquarePlus size={22} strokeWidth={1.8} />
        Create a space
      </button>
      <p className="mx-rail-help">
        Make MAX yours. Add a space for anything that you care about.
      </p>
      <div className="mx-rail-divider" />
      <span className="mx-rail-caption">SIDE CHATS</span>
      <button
        type="button"
        className={`mx-conversation ${!conversationId ? "mx-current" : ""}`}
        onClick={() => {
          void navigate({
            to: ".",
            search: (prev) => ({ ...prev, chat: undefined, task: undefined, tab: "chat" }),
          });
          setShowList(false);
          setFresh(false);
          setGoalId(null);
          setGoal("");
          setFiles([]);
        }}
      >
        <MessageCircle size={17} />
        <span>Main conversation</span>
      </button>
      <div className="mx-conversations">
        {conversations.length === 0 && (
          <p className="mx-rail-empty">Side chats will appear here if you start one</p>
        )}
        {conversations.map((c) => (
          <div key={c.id} className="mx-conversation-row">
            <button
              type="button"
              className={`mx-conversation ${conversationId === c.id ? "mx-current" : ""}`}
              onClick={() => {
                void navigate({
                  to: ".",
                  search: (prev) => ({ ...prev, chat: c.id, task: undefined, tab: "chat" }),
                });
                setFresh(false);
                setGoalId(null);
                setGoal("");
                setFiles([]);
                setShowList(false);
              }}
            >
              <MessageCircle size={17} />
              <span>{c.title}</span>
            </button>
            <button
              type="button"
              aria-label={`Delete conversation ${c.title}`}
              onClick={() => {
                if (
                  window.confirm(
                    "Remove this side chat? Its tasks and files will stay in your main conversation.",
                  )
                )
                  void deleteRecord(c.id);
              }}
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
      </div>
      <div className="mx-rail-foot">
      <div className="mx-rail-bottom">
        <button
          type="button"
          className="mx-circle"
          aria-label="Settings"
          onClick={() => {
            setShowList(false);
            setSettingsOpen(true);
          }}
        >
          <Settings />
        </button>
        <button type="button" className="mx-rail-search" onClick={() => navigatePane("library")}>
          <Search size={17} />
          Search
        </button>
        <button
          type="button"
          className="mx-circle"
          aria-label="New side chat"
          onClick={() => {
            setConversationDialog(true);
            setShowList(false);
          }}
        >
          <SquarePen />
        </button>
      </div>
      <Link to="/" className="mx-back">
        <ArrowLeft size={14} />
        AURA account
      </Link>
      </div>
    </>
  );
  if (signedIn === null) return <AuraMaxOpening />;
  if (signedIn === false) return <AuraMaxWelcome />;
  return (
    <div
      className="max-workspace mx-app"
      data-pane={pane}
      style={{ "--mx-user": theme.bubble, "--mx-user-ink": theme.ink } as CSSProperties}
    >
      <AuraMaxUpgrade ask={upgrade} onClose={() => setUpgrade(null)} />
      <aside className="mx-sidebar">{rail}</aside>
      <main className="mx-main">
        <header className="mx-header">
          <Button
            variant="ghost"
            size="icon"
            className="mx-circle mx-menu-button"
            aria-label="Open MAX menu"
            onClick={() => setShowList(true)}
          >
            <Equal />
          </Button>
          <button
            type="button"
            className="mx-agent-status"
            aria-label="Open MAX status"
            onClick={() => {
              setHubTab("activity");
              setHub(true);
            }}
          >
            <span className="mx-avatar-bg" style={{ background: maxAvatarBg(prefs.avatarBg) }}>
              <AuraMaxBrand size={MAX_AVATAR_PX[prefs.avatarSize]} />
            </span>
            <span>
              {agentName}
              <small className={active.length > 0 ? "mx-busy" : undefined}>
                {active.length > 0 ? `${active.length} working` : "Ready"}
              </small>
            </span>
          </button>
          <div className="mx-header-actions">
            <MaxBell unread={notes.unread} onClick={() => setNotesOpen(true)} />
            <Button
              variant="ghost"
              size="icon"
              className="mx-circle"
              aria-label="Talk to MAX"
              onClick={() => setVoiceOpen(true)}
            >
              <Phone />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="mx-circle"
                  aria-label="More MAX options"
                >
                  <Ellipsis />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-workspace mx-pop">
                <DropdownMenuItem onSelect={() => setOverviewOpen((open) => !open)}>
                  <LayoutGrid size={18} />
                  {overviewOpen ? "Hide workspace overview" : "Show workspace overview"}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => openHub("apps")}>
                  <Plug size={18} />
                  Open MAX connectors
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setInstallOpen(true)}>
                  <Download size={18} />
                  Install MAX
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setInviteOpen(true)}>
                  <UserPlus size={18} />
                  Invite friends
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
                  <Settings size={18} />
                  Settings
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        {(loadError || workspaceError || groupingError) && (
          <div role="alert" className="mx-error-banner">
            <span>
              {loadError ||
                workspaceError ||
                "Conversation grouping is unavailable. Retry before starting a follow-up."}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                void load();
                void loadWorkspace(true);
              }}
            >
              Retry
            </Button>
          </div>
        )}
        <div className="mx-work-area">
          <div className="mx-body">
            <div
              className="mx-content"
              ref={contentRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 320);
              }}
            >
              {pane === "connectors" ? (
                <AuraMaxConnectors
                  onBrowse={openBrowser}
                  perms={prefs.appPerms}
                  askAlways={prefs.askAlways}
                  agentName={agentName}
                  onPerm={(key, perm) =>
                    savePrefs({ ...prefs, appPerms: { ...prefs.appPerms, [key]: perm } })
                  }
                />
              ) : pane === "browser" ? null : pane === "chat" ? (
                <div className="mx-chat">
                  {conversationId && !current && <p className="mx-chat-caption">{title}</p>}
                  {current ? (
                    <>
                      <div className="mx-selected-toolbar">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="mx-circle"
                          aria-label="Back to conversation"
                          onClick={() => setSel(null)}
                        >
                          <ArrowLeft />
                        </Button>
                        <div className="mx-segment" aria-label="Progress detail">
                          {["simple", "steps", "logs"].map((d) => (
                            <button
                              type="button"
                              key={d}
                              aria-pressed={detail === d}
                              onClick={() => setDetail(d)}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                        {isActive(current.status) ? (
                          <>
                            <Button
                              variant="secondary"
                              size="sm"
                              className="mx-tool-text"
                              title={isPaused(current) ? "Resume" : "Pause"}
                              onClick={() =>
                                void taskAction(isPaused(current) ? "resume" : "pause", current.id)
                              }
                            >
                              {isPaused(current) ? <Play size={13} /> : <Pause size={13} />}{" "}
                              {isPaused(current) ? "Resume" : "Pause"}
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              className="mx-tool-text"
                              title="Stop"
                              onClick={() => void stop(current.id)}
                            >
                              <Square size={13} />
                              Stop
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="mx-circle"
                              aria-label="Share task"
                              disabled={current.status !== "done"}
                              onClick={() => void share(current)}
                            >
                              <Share2 />
                            </Button>
                            {current.share_id && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={async () => {
                                  const r = await api({
                                    action: "share",
                                    id: current.id,
                                    on: false,
                                  });
                                  if (r.ok) {
                                    toast.success("Sharing turned off.");
                                    void load();
                                  } else toast.error("Couldn't stop sharing.");
                                }}
                              >
                                Revoke link
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="mx-circle"
                              aria-label="Delete task"
                              onClick={() => {
                                if (window.confirm("Delete this task and its files?"))
                                  void remove(current.id);
                              }}
                            >
                              <Trash2 />
                            </Button>
                          </>
                        )}
                      </div>
                      <Thread
                        task={current}
                        parent={tasks.find((t) => t.id === current.parent_id) ?? null}
                        onOpen={openTask}
                        onSuggest={pickIdea}
                        onRepeat={setRepeat}
                        onLink={() => shareLink(current)}
                        detail={detail}
                      />
                    </>
                  ) : groupingError ? (
                    <div className="mx-empty">
                      <h3>Conversation history is temporarily unavailable</h3>
                      <p>
                        Your saved tasks have not changed. Retry to restore their correct
                        conversations.
                      </p>
                    </div>
                  ) : chatTimeline.length ? (
                    <div className="mx-thread-list">
                      {chatTimeline.map((item) => "turns" in item ? (
                        <MaxCallLog key={item.id} call={item} onDelete={(id) => void deleteRecord(id)} />
                      ) : (
                        <MaxChatTurn
                          key={item.id}
                          task={item}
                          onOpen={openTask}
                          reactions={prefs.reactions}
                          onReact={(key, emoji) => void savePrefs(withReaction(prefs, key, emoji))}
                          onReply={(text) => {
                            setGoal(`Re: "${text.slice(0, 80)}" — `);
                            inputRef.current?.focus();
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="mx-welcome mx-hello">
                      <div className="mx-hello-top">
                        <span className="mx-hello-figure" aria-hidden="true">
                          <i />
                          <AuraMaxBrand size={104} />
                        </span>
                        <h1>Hi, I’m {agentName}.</h1>
                        <p>
                          Hand me the research, the planning and the follow-ups. I work through
                          them on my own computer and bring back something you can use.
                        </p>
                      </div>
                      <div className="mx-options" role="group" aria-label="What would you like to work on?">
                        {[
                          {
                            Icon: Globe,
                            title: "Go deeper",
                            text: "Research with sources",
                            goal: IDEAS[5]?.g ?? "",
                          },
                          {
                            Icon: BarChart3,
                            title: "Make it add up",
                            text: "Analyse data & create charts",
                            goal: IDEAS[10]?.g ?? "",
                          },
                          {
                            Icon: CalendarDays,
                            title: "Clear my day",
                            text: "Your personal morning brief",
                            goal: IDEAS[3]?.g ?? "",
                          },
                        ].map((x) => (
                          <button type="button" key={x.title} onClick={() => pickIdea(x.goal)}>
                            <x.Icon size={20} />
                            <span>
                              {x.title}
                              <small>{x.text}</small>
                            </span>
                            <ChevronRight size={18} aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="mx-hello-apps"
                        aria-label="Explore all connectors"
                        onClick={() => openHub("apps")}
                      >
                        <span className="mx-hello-logos" aria-hidden="true">
                          {[
                            { id: "gmail", name: "Gmail" },
                            { id: "google-calendar", name: "Google Calendar" },
                            { id: "google-drive", name: "Google Drive" },
                            { id: "notion", name: "Notion" },
                            { id: "github", name: "GitHub" },
                          ].map((app) => (
                            <AuraMaxAppIcon key={app.id} id={app.id} name={app.name} />
                          ))}
                        </span>
                        <span>
                          <strong>Connect your apps</strong>
                          <small>Gmail, Calendar, Drive and more</small>
                        </span>
                        <ChevronRight size={18} aria-hidden="true" />
                      </button>
                      <p className="mx-welcome-note">
                        <ShieldCheck size={14} />
                        Important actions stay in your hands — I ask before anything leaves.
                      </p>
                    </div>
                  )}
                </div>
              ) : pane === "feed" ? (
                <>
                  <MaxNoticed
                    notices={watch.view?.notices ?? []}
                    onPick={pickIdea}
                    onOpen={openTask}
                    onDismiss={(id) => void watch.dismiss(id)}
                  />
                  <MaxFeed
                    tasks={tasks}
                    goals={objectives}
                    links={links}
                    loaded={signedIn === true && workspaceReady && !workspaceError && !loadError}
                    onGoals={() => setPane("goals")}
                    likes={prefs.likes}
                    onLike={(id) => void savePrefs(withLike(prefs, id))}
                    hidden={prefs.hidden}
                    onHide={(id) => void savePrefs(withHidden(prefs, id))}
                    onDo={(id, next) => {
                      openTask(id);
                      setGoal(next);
                    }}
                    onOpen={openTask}
                    onBrief={() => pickIdea(prefs.feedPrompt.trim() || DEFAULT_FEED_PROMPT)}
                    prompt={prefs.feedPrompt}
                    onPrompt={(text) => savePrefs({ ...prefs, feedPrompt: text })}
                  />
                  <MaxFoundPosts posts={discover.posts} onAsk={pickIdea} />
                  <AuraMaxReminders
                    reminders={records.filter((r): r is MaxReminder => r.kind === "reminder")}
                    signedIn={signedIn === true}
                    onSave={saveRecord}
                    onDelete={deleteRecord}
                  />
                </>
              ) : pane === "goals" ? (
                <MaxGoals
                  view={prefs.goalView}
                  onView={(goalView) => void savePrefs({ ...prefs, goalView })}
                  goals={objectives}
                  tasks={tasks}
                  links={links}
                  onSave={saveRecord}
                  onDelete={deleteRecord}
                  onOpen={openTask}
                  onStart={(g) => {
                    setFresh(true);
                    setGoalId(g.id);
                    void navigate({
                      to: ".",
                      search: (prev) => ({
                        ...prev,
                        chat: undefined,
                        task: undefined,
                        tab: "chat",
                      }),
                    });
                    setGoal(
                      `Help me make progress on this goal: ${g.title}\nContext: ${g.notes}\nSuggest and complete the next concrete research or planning task.`,
                    );
                  }}
                />
              ) : pane === "library" ? (
                <MaxLibrary
                  tasks={tasks}
                  query={query}
                  type={fileType}
                  onQuery={setQuery}
                  onType={setFileType}
                  onOpen={openTask}
                  agentName={agentName}
                  system={systemFiles}
                />
              ) : (
                <>
                  <MaxSectionTitle title="Ideas" />
                  <MaxForYou ideas={discover.ideas} loading={discover.loading} onPick={pickIdea} />
                  {GROUPS.slice(1).map((g) => (
                    <section
                      key={g.name}
                      className="mx-panel-section"
                      aria-label={GROUP_INFO[g.name]?.label}
                    >
                      <h2>{GROUP_INFO[g.name]?.label}</h2>
                      <p className="mx-group-desc">{GROUP_INFO[g.name]?.desc}</p>
                      <div className="mx-idea-list">
                        {IDEAS.filter((x) => g.items.includes(x.t)).map((x) => {
                          const Icon = IDEA_ICON[x.t] ?? Sparkles;
                          return (
                            <button
                              type="button"
                              key={x.t}
                              className="mx-idea-row"
                              onClick={() => pickIdea(x.g)}
                            >
                              <span className="mx-idea-icon">
                                <Icon size={22} strokeWidth={1.8} />
                              </span>
                              <span>
                                <strong>{x.t}</strong>
                                <small>{IDEA_SUBTITLE[x.t]}</small>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </>
              )}
              {(browserVisited || pane === "browser") && (
                <div hidden={pane !== "browser"}>
                  <AuraMaxBrowser
                    signedIn={signedIn === true}
                    initialGoal={browserGoal}
                    ultra={ultra}
                    onUpgrade={(reason) => setUpgrade({ reason })}
                  />
                </div>
              )}
              {tasks.length > 0 && (pane === "feed" || pane === "library") && (
                <div className="mx-history-more">
                  <small>Showing {tasks.length} saved tasks</small>
                  {hasMoreTasks && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={loadingMore}
                      onClick={() => void loadMoreTasks()}
                    >
                      {loadingMore ? <Loader2 size={14} /> : <History size={14} />}Load older tasks
                    </Button>
                  )}
                </div>
              )}
            </div>
            {pane === "chat" && (
              <div className="mx-composer-dock">
                {away && !sel && (
                  <button
                    type="button"
                    className="mx-jump"
                    aria-label="Jump to latest"
                    onClick={() => {
                      const el = contentRef.current;
                      el?.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
                    }}
                  >
                    <ArrowDown size={18} />
                  </button>
                )}
                {hasMoreTasks && !current && (
                  <div className="mx-history-more">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={loadingMore}
                      onClick={() => void loadMoreTasks()}
                    >
                      {loadingMore ? <Loader2 size={14} /> : <History size={14} />}Load older tasks
                    </Button>
                  </div>
                )}
                {goalId && (
                  <div className="mx-goal-context">
                    <Target size={14} />
                    Working toward {objectives.find((g) => g.id === goalId)?.title ?? "your goal"}
                    <button
                      type="button"
                      aria-label="Remove goal context"
                      onClick={() => setGoalId(null)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
                {composer}
                <p className="mx-composer-caption">
                  Results can be imperfect. Check important details.
                </p>
              </div>
            )}
          </div>
          <aside className="mx-overview" aria-label="Workspace overview" hidden={!overviewOpen}>
            <div className="mx-overview-title">
              <h2>Your workspace</h2>
              <p>
                {signedIn
                  ? "A clear view of your loaded work."
                  : "Your work appears after account sign-in."}
              </p>
            </div>
            <div className="mx-overview-stats">
              <div>
                <strong>{signedIn ? active.length : "—"}</strong>
                <span>In progress</span>
              </div>
              <div>
                <strong>{signedIn ? finished.length : "—"}</strong>
                <span>Completed</span>
              </div>
            </div>
            <button
              type="button"
              className="mx-overview-action"
              onClick={() => openHub("approvals")}
            >
              <ShieldCheck size={22} />
              <span>
                <strong>Your decisions</strong>
                <small>Review proposed actions</small>
              </span>
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              className="mx-overview-action"
              onClick={() => openHub("upcoming")}
            >
              <CalendarDays size={22} />
              <span>
                <strong>On the horizon</strong>
                <small>
                  {signedIn ? `${upcoming.length} scheduled reruns` : "Repeats & goal dates"}
                </small>
              </span>
              <ChevronRight size={16} />
            </button>
            <section className="mx-overview-recent">
              <h3>Recent work</h3>
              {tasks.length ? (
                tasks.slice(0, 3).map((t) => (
                  <button type="button" key={t.id} onClick={() => openTask(t.id)}>
                    <span className="mx-status-dot" />
                    <span>
                      <strong>{employeeLabel(t.goal)}</strong>
                      <small>{statusWord(t.status)}</small>
                    </span>
                    <ChevronRight size={14} />
                  </button>
                ))
              ) : (
                <p>
                  No tasks to show yet.
                  <br />
                  Start with an idea that matters to you.
                </p>
              )}
            </section>
            <div className="mx-overview-connect">
              <Blocks size={24} />
              <h3>Bring your apps along.</h3>
              <p>Find context across your connected accounts. Choose what MAX can access.</p>
              <Button onClick={() => openHub("apps")}>Explore connectors</Button>
            </div>
            <button type="button" className="mx-overview-memory" onClick={() => openHub("identity")}>
              <Sparkles size={16} />
              Make MAX more yours
              <ChevronRight size={16} />
            </button>
          </aside>
        </div>
        <div className="mx-mobile-nav">{navigation(true)}</div>
      </main>
      <Dialog open={showList} onOpenChange={setShowList}>
        <DialogContent
          className="max-workspace mx-dialog mx-menu-dialog"
          aria-describedby={undefined}
        >
          <DialogTitle className="sr-only">MAX menu</DialogTitle>
          <div className="mx-mobile-rail">{rail}</div>
        </DialogContent>
      </Dialog>
      <MaxStatusHub
        open={hub}
        onClose={() => setHub(false)}
        tab={hubTab}
        onTab={setHubTab}
        tasks={tasks}
        goals={objectives}
        rules={rules}
        onSaveRule={saveRule}
        onDelete={deleteRecord}
        onOpen={openTask}
        onStart={pickIdea}
        name={agentName}
        onRename={(name) => savePrefs({ ...prefs, agentName: name })}
        onShare={() => setInviteOpen(true)}
        onBrowser={() => openBrowser()}
        soul={prefs.soul}
        onSoul={(text) => savePrefs({ ...prefs, soul: text })}
        avatarBg={maxAvatarBg(prefs.avatarBg)}
        reminderPanel={<AuraMaxReminders reminders={records.filter((r): r is MaxReminder => r.kind === "reminder")} signedIn={signedIn === true} onSave={saveRecord} onDelete={deleteRecord} />}
        activity={
          <>
            <MissionControl tasks={tasks} onOpen={openTask} act={taskAction} />
            <section className="mx-panel-section">
              <h2>Recent activity</h2>
              {tasks.slice(0, 12).map((t) => (
                <MaxTaskCard key={t.id} task={t} onOpen={openTask} />
              ))}
            </section>
            {workspaceMore && (
              <Button variant="outline" onClick={() => void loadWorkspace(false)}>
                Load more workspace items
              </Button>
            )}
          </>
        }
      />
      <AuraMaxVoice
        open={voiceOpen}
        signedIn={signedIn === true}
        onClose={() => setVoiceOpen(false)}
        name={agentName}
        view={prefs.callView}
        onView={(callView) => void savePrefs({ ...prefs, callView })}
        introSeen={prefs.voiceIntro}
        onIntroSeen={() => void savePrefs({ ...prefs, voiceIntro: true })}
        liveAvatar={prefs.liveAvatar}
        avatarBg={maxAvatarBg(prefs.avatarBg)}
        onStartTask={startVoiceTask}
        onTranscript={(turns, seconds) =>
          void saveRecord({ kind: "call", conversationId, seconds, turns })
        }
      />
      <MaxSettings
        open={settingsOpen}
        startPage={settingsPage}
        onClose={() => {
          setSettingsOpen(false);
          setSettingsPage(undefined);
        }}
        prefs={prefs}
        onPrefs={(patch) => savePrefs({ ...prefs, ...patch })}
        ultra={ultra}
        email={email}
        scheduled={upcoming.length}
        reminders={records.filter((r) => r.kind === "reminder" && r.status === "scheduled").length}
        onUpgrade={() => setUpgrade({})}
        onConnectors={() => openHub("apps")}
        onBrowser={() => openBrowser()}
        onReminders={() => openHub("upcoming")}
        onInstall={() => setInstallOpen(true)}
        onExport={exportData}
        weekTasks={tasks.filter((t) => Date.parse(t.created_at) > Date.now() - 7 * 86400000).length}
        onInvite={() => setInviteOpen(true)}
        onImport={importMemory}
        onReset={resetMax}
        secrets={records.filter((r): r is MaxSecret => r.kind === "secret")}
        call={workspace}
        onRecord={(record) => setRecords((r) => [record, ...r.filter((x) => x.id !== record.id)])}
        onDeleteRecord={deleteRecord}
        alerts={async (op) => (await api({ action: "alerts", op })).json()}
        onSignOut={() => {
          // Leaving MAX lands on MAX's own sign-in, never the AURA one.
          void supabase.auth.signOut().catch(() => {}).finally(() => {
            window.location.replace("/max");
          });
        }}
      />
      <MaxNotesSheet
        open={notesOpen}
        notes={notes.notes}
        onClose={() => setNotesOpen(false)}
        onOpen={openNote}
        onReadAll={() => void notes.read()}
        onSettings={() => {
          setNotesOpen(false);
          setSettingsPage("notifications");
          setSettingsOpen(true);
        }}
      />
      <MaxInvite open={inviteOpen} onClose={() => setInviteOpen(false)} name={agentName} />
      <Dialog open={conversationDialog} onOpenChange={setConversationDialog}>
        <DialogContent className="max-workspace mx-dialog">
          <DialogTitle>Create a space</DialogTitle>
          <DialogDescription>
            A space is a dedicated conversation for a topic or project. Tasks stay linked to it;
            your working preferences remain shared.
          </DialogDescription>
          <label className="mx-field">
            Space name
            <input
              aria-label="Side chat name"
              value={conversationTitle}
              maxLength={120}
              onChange={(e) => setConversationTitle(e.target.value)}
              placeholder="A project, a question, a possibility…"
              onKeyDown={(e) => {
                if (e.key === "Enter") void createConversation();
              }}
            />
          </label>
          <Button
            disabled={signedIn !== true || !conversationTitle.trim() || workspaceBusy}
            onClick={() => void createConversation()}
          >
            {workspaceBusy ? <Loader2 size={15} /> : <Plus size={15} />}Create space
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog open={installOpen} onOpenChange={setInstallOpen}>
        <DialogContent className="max-workspace mx-dialog">
          <DialogTitle>Make room for MAX</DialogTitle>
          <DialogDescription>
            Open MAX directly from your home screen with its own icon and workspace.
          </DialogDescription>
          <AuraMaxBrand size={68} />
          {installPrompt ? (
            <Button
              onClick={async () => {
                await installPrompt.prompt();
                setInstallPrompt(null);
              }}
            >
              Install MAX
              <Download size={16} />
            </Button>
          ) : (
            <div className="mx-install-instructions">
              <p>
                <strong>iPhone / iPad:</strong> open the published MAX page in Safari, tap Share,
                then Add to Home Screen.
              </p>
              <p>
                <strong>Android / desktop:</strong> open the published MAX page, then use your
                browser's Install app or Add to Home screen option when available.
              </p>
            </div>
          )}
          <div className="mx-install-instructions">
            <p>
              <strong>Separate Android MAX:</strong> in GitHub Actions, open Build MAX APK. After a
              successful run, download MAX-apk and install MAX-debug.apk. MAX installs alongside
              AURA and opens the published MAX workspace.
            </p>
            <a
              className="mx-website-link"
              href="https://github.com/deepakpinnika60-prog/complete-project-exporter/actions/workflows/build-max-apk.yml"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open MAX Android downloads
              <Download size={15} />
            </a>
            <p className="mx-footnote">
              The Android job must finish before an APK exists. This is a debug APK for testing, not
              a Play Store release. Publish the website changes first.
            </p>
          </div>
          <p className="mx-footnote">
            Uses your existing AURA account and requires internet.
          </p>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Thread({
  task,
  parent,
  onOpen,
  onSuggest,
  onRepeat,
  onLink,
  detail = "steps",
}: {
  task: Task;
  parent: Task | null;
  onOpen: (id: string) => void;
  onSuggest: (g: string) => void;
  onRepeat: (id: string, r: "daily" | "weekly" | null) => void;
  onLink: () => Promise<string | null>;
  detail?: string;
}) {
  const steps = task.plan;
  const running = isActive(task.status);
  const doneCount = steps.filter((s) => s.status !== "pending").length;
  const activeIdx = running ? steps.findIndex((s) => s.status === "pending") : -1;
  const last = task.log[task.log.length - 1];
  const md = useMemo(() => task.result ?? "", [task.result]);
  const employee = employeeOf(task.goal);
  const queue = useMemo(() => splitHandoffs(md), [md]);

  const copy = () => {
    void navigator.clipboard?.writeText(md);
    toast.success("Copied");
  };
  const [menu, setMenu] = useState(false);
  const base = `MAX-${employeeLabel(task.goal)
    .slice(0, 40)
    .replace(/[^\w]+/g, "-")}`;
  const save = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const tables = useMemo(() => mdTables(queue.report), [queue.report]);
  const exportAs = async (kind: "md" | "docx" | "pdf" | "csv") => {
    setMenu(false);
    try {
      if (kind === "csv")
        return save(
          new Blob([tablesCsv(tables)], { type: "text/csv;charset=utf-8" }),
          `${base}.csv`,
        );
      if (kind === "md") return save(new Blob([md], { type: "text/markdown" }), `${base}.md`);
      const { buildDocx, buildPdf } = await import("@/lib/officeGen");
      const doc = mdToDoc(md, employeeLabel(task.goal));
      save(kind === "docx" ? await buildDocx(doc) : await buildPdf(doc), `${base}.${kind}`);
    } catch {
      toast.error("Couldn't make that file. Try another format.");
    }
  };

  return (
    <div className="max-thread w-full space-y-4">
      {task.parent_id && (
        <Button
          variant="ghost"
          type="button"
          onClick={() => parent && onOpen(parent.id)}
          disabled={!parent}
          className="ml-auto flex max-w-[85%] items-center gap-1.5 text-left text-[11px] text-muted-foreground hover:text-foreground"
        >
          <CornerDownRight className="h-3 w-3 shrink-0 text-aura" />
          <span className="line-clamp-1">
            Follow-up to: {parent ? employeeLabel(parent.goal) : "an earlier task"}
          </span>
        </Button>
      )}
      {!running && (
        <div className="max-label flex items-center gap-2 text-aura">
          <span className="h-1.5 w-1.5 rounded-full bg-aura" />
          {statusWord(task.status)} · {ago(task.updated_at)} ago
        </div>
      )}
      <h1 className="max-task-title">
        {employee ? modeOf(task.goal).text : task.goal}
      </h1>
      {employee && <EmployeeBanner employee={employee} task={task} />}
      {task.inputs?.length > 0 && (
        <div className="ml-auto flex max-w-[85%] flex-wrap justify-end gap-1.5">
          {task.inputs.map((f) => (
            <span
              key={f.path}
              className="flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground"
            >
              <Paperclip className="h-3 w-3 text-aura" />
              {f.name}
            </span>
          ))}
        </div>
      )}
      {task.notes?.map((n) => (
        <div
          key={n.at}
          className="ml-auto flex max-w-[85%] items-start gap-2 rounded-3xl rounded-br-md border border-aura/30 bg-aura/10 px-4 py-2.5 text-sm"
        >
          <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0 text-aura" />
          <span>{n.text}</span>
        </div>
      ))}

      {(running || task.status === "done") && (
        <MaxProcess
          phases={maxPhases(steps, running)}
          running={running}
          latest={last?.text}
          ms={new Date(task.updated_at).getTime() - new Date(task.created_at).getTime()}
        />
      )}

      {detail !== "simple" && (
        <section className="max-step-panel">
          <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3 text-sm">
            {running ? (
              <ListChecks className="h-4 w-4 text-aura" />
            ) : task.status === "done" ? (
              <Check className="h-4 w-4 text-primary" />
            ) : (
              <X className="h-4 w-4 text-muted-foreground" />
            )}
            <span className="font-medium">{running ? "Steps" : statusWord(task.status)}</span>
            {steps.length > 0 && (
              <span className="text-xs text-muted-foreground">
                · {doneCount}/{steps.length} steps
              </span>
            )}
            <span className="ml-auto text-xs text-muted-foreground">
              {ago(task.created_at)} ago
            </span>
          </div>
          {running && steps.length > 0 && (
            <div className="h-0.5 bg-muted">
              <div
                className="h-full bg-aura transition-all"
                style={{ width: `${Math.max(6, (doneCount / steps.length) * 100)}%` }}
              />
            </div>
          )}
          <ol className="space-y-0.5 p-2">
            {steps.length === 0 && running && (
              <li className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm">
                <ListChecks className="h-4 w-4 animate-pulse text-aura" />
                Planning the steps…
              </li>
            )}
            {steps.map((s, i) => {
              const a = ACTION[s.role] ?? ACTION.writer;
              const now = i === activeIdx;
              return (
                <li
                  key={s.id}
                  className={`flex items-start gap-3 rounded-xl px-2 py-2 ${now ? "bg-aura/10" : ""}`}
                >
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${s.status === "done" ? "bg-primary/15" : now ? "bg-aura/20" : "bg-muted/50"}`}
                  >
                    {s.status === "done" ? (
                      <Check className="h-3.5 w-3.5 text-primary" />
                    ) : (
                      <a.Icon
                        className={`h-3.5 w-3.5 ${now ? "animate-pulse text-aura" : "text-muted-foreground"}`}
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm">{s.title}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {a.label}
                      {s.app ? ` · ${s.app}` : ""}
                      {s.query ? ` · “${s.query}”` : ""}
                      {s.status === "failed" ? " · skipped" : now ? " · now" : ""}
                    </span>
                    {s.role === "coder" && s.status === "done" && (s.code || s.output) && (
                      <details className="group mt-1.5">
                        <summary className="flex cursor-pointer list-none items-center gap-1 text-[11px] text-aura">
                          <ChevronDown className="h-3 w-3 transition group-open:rotate-180" />
                          Code & output
                        </summary>
                        {s.code && (
                          <pre className="mt-1.5 max-h-64 overflow-auto rounded-lg bg-muted/60 p-2.5 font-mono text-[11px] leading-relaxed">
                            {s.code}
                          </pre>
                        )}
                        {s.output && (
                          <pre className="mt-1.5 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-border/60 p-2.5 font-mono text-[11px] text-muted-foreground">
                            {s.output}
                          </pre>
                        )}
                      </details>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {detail === "logs" && (
        <section className="mx-raw-log" aria-label="Execution log">
          <h2>Execution log</h2>
          {task.log.length ? (
            task.log.map((l, i) => (
              <div key={`${l.at}-${i}`}>
                <time>{new Date(l.at).toLocaleTimeString("en-IN")}</time>
                <strong>{l.role}</strong>
                <p>{l.text}</p>
              </div>
            ))
          ) : (
            <p>No execution events yet.</p>
          )}
        </section>
      )}
      {task.artifacts?.length > 0 && <Files items={task.artifacts} />}

      {task.result && (
        <section className="max-result-section">
          <div className="mb-2 flex items-center gap-1">
            <span className="text-[11px] font-medium tracking-[0.2em] text-aura">RESULT</span>
            <Button
              variant="ghost"
              type="button"
              onClick={copy}
              aria-label="Copy result"
              className="ml-auto rounded-lg p-1.5 text-muted-foreground hover:bg-muted/40"
            >
              <Copy className="h-4 w-4" />
            </Button>
            <div className="relative">
              <Button
                variant="ghost"
                type="button"
                onClick={() => setMenu((m) => !m)}
                aria-label="Download result"
                aria-expanded={menu}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted/40"
              >
                <Download className="h-4 w-4" />
              </Button>
              {menu && (
                <div className="absolute right-0 top-9 z-10 w-48 overflow-hidden rounded-xl border border-border bg-popover py-1 text-sm shadow-lg">
                  {(
                    [
                      ["docx", "Word document"],
                      ["pdf", "PDF"],
                      ...(tables.length ? [["csv", "Spreadsheet (Excel)"] as const] : []),
                      ["md", "Markdown"],
                    ] as const
                  ).map(([k, l]) => (
                    <Button
                      variant="ghost"
                      key={k}
                      type="button"
                      onClick={() => exportAs(k)}
                      className="block w-full px-3 py-2 text-left hover:bg-muted/50"
                    >
                      {l}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <RichAnswer text={queue.report} />
        </section>
      )}
      {task.result && <FactCheckCard check={factCheck(task.result, steps)} />}
      {task.result && steps.some((x) => x.role === "researcher") && (
        <SourceCards items={sourceLinks(task.result)} />
      )}
      {task.status === "done" && queue.actions.length > 0 && (
        <ApprovalQueue actions={queue.actions} taskId={task.id} />
      )}
      {task.status === "done" && task.result && (
        <SendTo
          taskId={task.id}
          goal={employeeLabel(task.goal)}
          result={queue.report}
          getLink={onLink}
        />
      )}
      {task.error && (
        <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {task.error}
        </p>
      )}

      {!running && task.suggestions?.length > 0 && (
        <div className="space-y-1.5">
          <span className="flex items-center gap-1.5 px-1 text-[11px] font-medium tracking-[0.2em] text-muted-foreground">
            <Sparkles className="h-3 w-3 text-aura" />
            MAX CAN DO NEXT
          </span>
          <div className="flex flex-wrap gap-2">
            {task.suggestions.map((g) => (
              <Button
                variant="ghost"
                key={g}
                type="button"
                onClick={() => onSuggest(g)}
                className="rounded-2xl border border-border bg-card/60 px-3 py-2 text-left text-[13px] transition hover:border-aura/50"
              >
                {g}
              </Button>
            ))}
          </div>
        </div>
      )}

      {!running && task.status === "done" && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/60 px-4 py-3 text-sm">
          <Repeat className="h-4 w-4 text-aura" />
          <span className="mr-auto">
            {task.repeat
              ? `Repeats ${task.repeat}${task.next_run_at ? ` · next ${new Date(task.next_run_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : ""}`
              : "Redo this automatically and see what changed"}
          </span>
          {(["daily", "weekly"] as const).map((r) => (
            <Button
              variant="ghost"
              key={r}
              type="button"
              onClick={() => onRepeat(task.id, task.repeat === r ? null : r)}
              aria-pressed={task.repeat === r}
              className={`rounded-full border px-3 py-1 text-xs capitalize transition ${task.repeat === r ? "border-aura bg-aura/15 text-foreground" : "border-border text-muted-foreground hover:text-foreground"}`}
            >
              {r}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Charts and files MAX made on its computer: charts preview inline, everything downloads. */
function Files({ items }: { items: MaxArtifact[] }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = items.map((a) => a.path).join("|");
  useEffect(() => {
    let off = false;
    supabase.storage
      .from("max-artifacts")
      .createSignedUrls(
        items.map((a) => a.path),
        3600,
      )
      .then(({ data }) => {
        if (off || !data) return;
        setUrls(
          Object.fromEntries(
            data
              .filter((d) => d.signedUrl && d.path)
              .map((d) => [d.path as string, d.signedUrl as string]),
          ),
        );
      });
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const charts = items.filter((a) => a.mime.startsWith("image/"));
  const files = items.filter((a) => !a.mime.startsWith("image/"));
  // A script is only read aloud when no recording exists for it.
  const hasAudio = items.some((a) => a.mime.startsWith("audio/"));
  const playable = files.filter((a) => madeKind(a) && !(madeKind(a) === "script" && hasAudio));
  const kb = (n: number) =>
    n > 1024 * 1024 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
  return (
    <section className="max-result-section">
      <span className="text-[11px] font-medium tracking-[0.2em] text-aura">
        FILES FROM MAX'S COMPUTER
      </span>
      {charts.length > 0 && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {charts.map((c) => (
            <a
              key={c.path}
              href={urls[c.path]}
              target="_blank"
              rel="noreferrer"
              download={c.name}
              className="block overflow-hidden rounded-xl border border-border/60 bg-background"
            >
              {urls[c.path] ? (
                <img src={urls[c.path]} alt={c.name} className="w-full" loading="lazy" />
              ) : (
                <div className="flex aspect-video items-center justify-center">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              )}
              <span className="block truncate px-3 py-1.5 text-[11px] text-muted-foreground">
                {c.name}
              </span>
            </a>
          ))}
        </div>
      )}
      {playable.length > 0 && (
        <div className="mt-3 space-y-2">
          {playable.map((f) => (
            <div key={f.path} className="mx-made">
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <MaxFilePlay file={f} />
            </div>
          ))}
        </div>
      )}
      {files.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {files.map((f) => (
            <a
              key={f.path}
              href={urls[f.path]}
              download={f.name}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 rounded-xl border border-border/60 px-3 py-2 text-sm transition hover:border-aura/50"
            >
              <FileText className="h-4 w-4 shrink-0 text-aura" />
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="text-[11px] text-muted-foreground">{kb(f.size)}</span>
              <Download className="h-4 w-4 text-muted-foreground" />
            </a>
          ))}
        </div>
      )}
    </section>
  );
}

function MissionControl({
  tasks,
  onOpen,
  act,
}: {
  tasks: Task[];
  onOpen: (id: string) => void;
  act: (
    action: "pause" | "resume" | "cancel" | "steer",
    id: string,
    text?: string,
  ) => Promise<void>;
}) {
  const live = tasks.filter((t) => isActive(t.status));
  const failed = tasks.filter((t) => t.status === "failed").slice(0, 3);
  const ev = evaluateTasks(tasks);
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  return (
    <section className="mt-6 space-y-4 border-t border-border pt-6">
      <h2 className="flex items-center gap-2 font-serif text-2xl">
        <Activity className="h-5 w-5 text-aura" />
        Mission control
      </h2>
      {live.length === 0 && (
        <p className="mt-2 text-xs text-muted-foreground">Nothing running right now.</p>
      )}
      {live.map((t) => {
        const done = t.plan.filter((s) => s.status !== "pending").length;
        const total = Math.max(1, t.plan.length);
        const now = t.plan.find((s) => s.status === "pending");
        const paused = isPaused(t);
        const last = t.log[t.log.length - 1];
        const errs = t.plan.filter((s) => s.status === "failed").length;
        const mode = employeeOf(t.goal)?.title ?? modeOf(t.goal).mode;
        return (
          <div key={t.id} className="rounded-lg border border-border bg-card/40 p-4">
            <Button
              variant="ghost"
              type="button"
              onClick={() => onOpen(t.id)}
              className="block h-auto w-full whitespace-normal p-0 text-left hover:bg-transparent"
            >
              <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span
                  className={`h-2 w-2 rounded-full ${paused ? "bg-muted-foreground" : "animate-pulse bg-aura"}`}
                />
                {paused ? "Paused" : statusWord(t.status)}
                {mode ? ` · ${mode}` : ""} · {done}/{t.plan.length || "?"} steps
                {errs ? ` · ${errs} failed` : ""}
              </span>
              <span className="mt-1 line-clamp-1 block text-sm">{employeeLabel(t.goal)}</span>
              <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full bg-aura transition-all"
                  style={{ width: `${(done / total) * 100}%` }}
                />
              </span>
              <span className="mt-1.5 line-clamp-1 block text-[11px] text-muted-foreground">
                {now ? `${ROLE_LABEL[now.role]}: ${now.title}` : (last?.text ?? "Planning…")}
              </span>
            </Button>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
              <Button
                variant="ghost"
                type="button"
                onClick={() => act(paused ? "resume" : "pause", t.id)}
                className="rounded-full border border-border px-3 py-1 hover:border-aura/60"
              >
                {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                {paused ? "Resume" : "Pause"}
              </Button>
              <Button
                variant="ghost"
                type="button"
                onClick={() => {
                  const x = window.prompt("New direction for MAX:");
                  if (x && x.trim().length >= 2) void act("steer", t.id, x.trim());
                }}
                className="rounded-full border border-border px-3 py-1 hover:border-aura/60"
              >
                Redirect
              </Button>
              <Button
                variant="ghost"
                type="button"
                onClick={() => act("cancel", t.id)}
                className="rounded-full border border-border px-3 py-1 hover:border-destructive hover:text-destructive"
              >
                Stop
              </Button>
            </div>
          </div>
        );
      })}
      {failed.length > 0 && (
        <div className="mt-3 space-y-1">
          {failed.map((t) => (
            <Button
              variant="ghost"
              key={t.id}
              type="button"
              onClick={() => onOpen(t.id)}
              className="block w-full truncate text-left text-[11px] text-destructive"
            >
              ⚠ {employeeLabel(t.goal).slice(0, 50)} — {t.error ?? "failed"}
            </Button>
          ))}
        </div>
      )}
      {ev.finished > 0 && (
        <div className="mt-4 border-t border-border/60 pt-3">
          <span className="text-[11px] font-medium tracking-[0.2em] text-muted-foreground">
            SELF-EVALUATION
          </span>
          <div className="mt-2 grid grid-cols-4 gap-2 text-center">
            {[
              ["Finished", pct(ev.completion)],
              ["Retries", pct(ev.retryRate)],
              ["Avg time", `${Math.round(ev.avgMinutes)}m`],
              [
                "Trend",
                ev.trend === null
                  ? "—"
                  : `${ev.trend >= 0 ? "+" : ""}${Math.round(ev.trend * 100)}%`,
              ],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-background/50 p-2">
                <span className="block font-serif text-lg text-aura">{v}</span>
                <span className="text-[10px] text-muted-foreground">{k}</span>
              </div>
            ))}
          </div>
          {ev.byMode.length > 1 && (
            <p className="mt-2 text-[11px] text-muted-foreground">
              {ev.byMode.map((m) => `${m.mode} ${pct(m.completion)} (${m.total})`).join(" · ")}
            </p>
          )}
          {ev.weaknesses.map((w) => (
            <p key={w} className="mt-1 text-[11px] text-muted-foreground">
              • {w}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
