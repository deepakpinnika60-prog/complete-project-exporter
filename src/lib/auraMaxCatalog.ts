import { MCP_APP_CATALOG } from "@/components/McpApps";

export type MaxCatalogApp = {
  id: string;
  name: string;
  /** The app's official connection link; empty when MAX has no working link for it. */
  url: string;
  /** The group it sits in on the Connectors screen. */
  category: string;
  tagline: string;
  about: string;
  /** What MAX would be able to see, shown before connecting. */
  access: string[];
  color: string;
  featured?: boolean;
  source?: string;
  /** Set when the app cannot be connected in MAX yet, with the reason in plain words. */
  setup?: string;
  mode?: "google" | "website";
  website?: string;
  googleId?: "google_mail" | "google_calendar" | "google_drive";
};

/** The groups, in the order the Connectors screen lists them. */
export const MAX_CONNECTOR_SECTIONS = [
  "Featured",
  "Productivity",
  "Social",
  "Travel",
  "Food",
  "Health",
  "Business",
  "Research and code",
  "Shopping and money",
  "Errands",
  "Your device",
] as const;

const linkOf = (id: string) => MCP_APP_CATALOG.find((a) => a.id === id)?.url ?? "";
const NOT_YET = "Not available in MAX yet";
const META = "Needs Meta's approval for MAX";
const DEVICE = "Needs a MAX phone app with access to this device";

type Row = [
  id: string,
  name: string,
  category: string,
  tagline: string,
  access: string[],
  color: string,
  extra?: Partial<MaxCatalogApp>,
];
const rows: Row[] = [
  // Featured
  ["gmail", "Gmail", "Featured", "Read your inbox and draft replies", ["Emails and attachments", "Contact info", "Email details"], "#ea4335", { mode: "google", googleId: "google_mail", website: "https://mail.google.com/", featured: true }],
  ["google-calendar", "Google Calendar", "Featured", "Add, update and reschedule events", ["Your events and meetings", "Guest lists", "Free and busy times"], "#4285f4", { mode: "google", googleId: "google_calendar", website: "https://calendar.google.com/", featured: true }],
  ["facebook", "Facebook", "Featured", "Read and publish Facebook posts", ["Your posts and Pages", "Comments and reactions"], "#1877f2", { mode: "website", website: "https://www.facebook.com/", setup: META, featured: true }],
  // Productivity
  ["google-drive", "Google Drive", "Productivity", "Find and read your files", ["File names and folders", "File contents you ask about"], "#0f9d58", { mode: "google", googleId: "google_drive", website: "https://drive.google.com/" }],
  ["google-sheets", "Google Sheets", "Productivity", "Read spreadsheets in your Drive", ["Spreadsheets in your Drive", "Cell values"], "#0f9d58", { mode: "google", googleId: "google_drive", website: "https://sheets.google.com/" }],
  ["google-docs", "Google Docs", "Productivity", "Read documents in your Drive", ["Documents in your Drive", "Document text"], "#4285f4", { mode: "google", googleId: "google_drive", website: "https://docs.google.com/" }],
  ["outlook-mail", "Outlook Mail", "Productivity", "Read and draft Outlook email", ["Emails and attachments", "Contact info"], "#0a64d8", { website: "https://outlook.live.com/", setup: NOT_YET }],
  ["google-contacts", "Google Contacts", "Productivity", "Look up people you know", ["Names, emails and phone numbers"], "#1a73e8", { mode: "website", website: "https://contacts.google.com/", setup: NOT_YET }],
  ["notion", "Notion", "Productivity", "Search and write your notes", ["Pages and databases you share", "Page contents"], "#191919", { url: linkOf("notion") }],
  ["asana", "Asana", "Productivity", "Tasks and team projects", ["Your tasks and projects", "Due dates and assignees"], "#f06a6a", { url: linkOf("asana") }],
  ["airtable", "Airtable", "Productivity", "Bases, tables and records", ["Bases you share", "Records and fields"], "#f7b500", { url: linkOf("airtable") }],
  ["slack", "Slack", "Productivity", "Search conversations and team context", ["Channels you choose", "Messages and files"], "#4a154b", { setup: "Needs a registered Slack app for MAX" }],
  ["box", "Box", "Productivity", "Search files, folders and documents", ["Files and folders", "File contents"], "#0061d5", { setup: "Needs a Box admin to enable it for MAX" }],
  ["google-slides", "Google Slides", "Productivity", "Read presentations in your Drive", ["Presentations in your Drive"], "#f4b400", { mode: "google", googleId: "google_drive", website: "https://slides.google.com/" }],
  ["google-forms", "Google Forms", "Productivity", "Forms and their responses", ["Forms and responses"], "#673ab7", { setup: NOT_YET }],
  ["google-tasks", "Google Tasks", "Productivity", "Your to-do lists", ["Task lists and due dates"], "#1a73e8", { setup: NOT_YET }],
  ["calendly", "Calendly", "Productivity", "Booking links and scheduled meetings", ["Event types", "Scheduled meetings"], "#006bff", { setup: NOT_YET }],
  ["granola", "Granola", "Productivity", "Meeting notes and transcripts", ["Meeting notes", "Transcripts"], "#3f7d20", { setup: NOT_YET }],
  // Social
  ["instagram", "Instagram", "Social", "Browse and post to Instagram", ["Your profile and posts", "Saved posts and collections"], "#d83c83", { mode: "website", website: "https://www.instagram.com/", setup: META }],
  ["messenger", "Messenger", "Social", "Chat through Messenger", ["Your conversations"], "#0084ff", { mode: "website", website: "https://www.messenger.com/", setup: META }],
  ["threads", "Threads", "Social", "Post and read on Threads", ["Your posts and replies"], "#222222", { mode: "website", website: "https://www.threads.com/", setup: META }],
  ["instagram-messages", "Instagram Messages", "Social", "Read and send Instagram DMs", ["Your direct messages"], "#c13584", { mode: "website", website: "https://www.instagram.com/direct/inbox/", setup: META }],
  ["spotify", "Spotify", "Social", "Playlists and what you listen to", ["Playlists", "Listening history"], "#1db954", { setup: NOT_YET }],
  // Travel
  ["agoda", "Agoda", "Travel", "Hotels and stays", ["Searches you ask for", "Booking details you share"], "#5392f9", { setup: NOT_YET }],
  ["radisson", "Radisson", "Travel", "Radisson hotel stays", ["Searches you ask for"], "#53565a", { setup: NOT_YET }],
  ["car-rental-brain", "Car rental brain", "Travel", "Compare rental cars", ["Searches you ask for"], "#0f766e", { setup: NOT_YET }],
  ["thetravelclub", "TheTravelClub.ai", "Travel", "Trip ideas and deals", ["Searches you ask for"], "#7c3aed", { setup: NOT_YET }],
  ["staythere", "StayThere", "Travel", "Places to stay", ["Searches you ask for"], "#e11d48", { setup: NOT_YET }],
  ["expedia", "Expedia", "Travel", "Flights, hotels and packages", ["Searches you ask for", "Trips you share"], "#1e3a8a", { setup: NOT_YET }],
  ["duffel", "Duffel", "Travel", "Search and book flights", ["Searches you ask for"], "#111827", { setup: NOT_YET }],
  // Food
  ["opentable", "OpenTable", "Food", "Restaurant bookings", ["Restaurants you search", "Your reservations"], "#da3743", { setup: NOT_YET }],
  ["deglaze", "Deglaze", "Food", "Recipes and meal ideas", ["Recipes you ask about"], "#b45309", { setup: NOT_YET }],
  ["doordash", "DoorDash", "Food", "Food delivery", ["Restaurants and menus"], "#eb1700", { setup: NOT_YET }],
  ["grubhub", "Grubhub", "Food", "Food delivery", ["Restaurants and menus"], "#f63440", { setup: NOT_YET }],
  // Health
  ["eight-sleep", "Eight Sleep", "Health", "Sleep data", ["Sleep and recovery data"], "#111111", { setup: NOT_YET }],
  ["withings", "Withings", "Health", "Weight, sleep and heart data", ["Health measurements"], "#00a2a5", { setup: NOT_YET }],
  ["function-health", "Function Health", "Health", "Lab results", ["Lab results you share"], "#b5532a", { setup: NOT_YET }],
  ["peloton", "Peloton", "Health", "Workouts and progress", ["Workout history"], "#c41f2f", { setup: NOT_YET }],
  // Business
  ["meta-business", "Meta Business Manager", "Business", "Pages, ad accounts and insights", ["Business assets", "Ad performance"], "#0668e1", { mode: "website", website: "https://business.facebook.com/", setup: META }],
  ["github", "GitHub", "Business", "Repos, issues and pull requests", ["Repositories you allow", "Issues and pull requests"], "#24292f", { url: linkOf("github") }],
  ["canva", "Canva", "Business", "Designs, posters and slides", ["Your designs and folders"], "#16b9c5", { url: linkOf("canva") }],
  ["dropbox", "Dropbox", "Business", "Files and folders", ["Files and folders", "File contents"], "#0061ff", { setup: NOT_YET }],
  ["zoom", "Zoom", "Business", "Meetings and recordings", ["Meetings", "Recordings and summaries"], "#0b5cff", { setup: NOT_YET }],
  ["stripe", "Stripe", "Business", "Payments and customers", ["Payments", "Customers and products"], "#635bff", { url: linkOf("stripe") }],
  ["lovable", "Lovable", "Business", "Your apps and websites", ["Your projects and their status"], "#ee5b78", { url: linkOf("lovable") }],
  ["shopify", "Shopify", "Business", "Your store, products and orders", ["Products and orders", "Store reports"], "#5e8e3e", { setup: NOT_YET }],
  ["quickbooks", "Intuit QuickBooks", "Business", "Invoices and books", ["Invoices and expenses"], "#2ca01c", { setup: NOT_YET }],
  ["xero", "Xero", "Business", "Accounting", ["Invoices and bank lines"], "#13b5ea", { setup: NOT_YET }],
  ["figma", "Figma", "Business", "Design files and components", ["Files you share"], "#a259ff", { setup: "Figma has to approve MAX first" }],
  ["hubspot", "HubSpot", "Business", "Contacts, deals and tickets", ["Contacts and companies", "Deals"], "#ff7a59", { setup: NOT_YET }],
  ["klaviyo", "Klaviyo", "Business", "Email campaigns and lists", ["Campaigns and lists"], "#232426", { setup: NOT_YET }],
  ["zendesk", "Zendesk", "Business", "Support tickets", ["Tickets and customers"], "#03363d", { setup: NOT_YET }],
  // Research and code: connect without the owner registering an app
  ["exa", "Exa Search", "Research and code", "Deep web search for research", ["Searches you ask for"], "#3b5bdb", { url: linkOf("exa") }],
  ["deepwiki", "DeepWiki", "Research and code", "Understand any GitHub repo", ["Public repositories you ask about"], "#0e8fa8", { url: linkOf("deepwiki") }],
  ["context7", "Context7", "Research and code", "Up-to-date library docs", ["Docs you ask about"], "#16794c", { url: linkOf("context7") }],
  ["mslearn", "Microsoft Learn", "Research and code", "Official Microsoft docs", ["Docs you ask about"], "#0a64d8", { url: linkOf("mslearn") }],
  ["huggingface", "Hugging Face", "Research and code", "Models, datasets and papers", ["Public models and datasets"], "#d99a00", { url: linkOf("huggingface") }],
  ["linear", "Linear", "Research and code", "Track issues and projects", ["Issues and projects you allow"], "#6564d9", { url: linkOf("linear") }],
  ["atlassian", "Atlassian", "Research and code", "Jira and Confluence", ["Jira issues", "Confluence pages"], "#1868db", { url: linkOf("atlassian") }],
  ["sentry", "Sentry", "Research and code", "App errors and crashes", ["Errors in your projects"], "#4a3466", { url: linkOf("sentry") }],
  ["clickup", "ClickUp", "Research and code", "Tasks, docs and goals", ["Tasks and docs you allow"], "#8c54ef", { url: linkOf("clickup") }],
  ["buffer", "Buffer", "Research and code", "Plan social media posts", ["Your channels and drafts"], "#2c3140", { url: linkOf("buffer") }],
  // Shopping and money
  ["paypal", "PayPal", "Shopping and money", "Payments and invoices", ["Transactions", "Invoices"], "#003087", { setup: NOT_YET }],
  ["link", "Link by Stripe", "Shopping and money", "Pay with saved details", ["Saved payment methods"], "#00d66f", { setup: NOT_YET }],
  ["shop-pay", "Shop Pay", "Shopping and money", "Faster checkout", ["Saved payment methods"], "#5a31f4", { setup: NOT_YET }],
  ["walmart", "Walmart", "Shopping and money", "Shop Walmart", ["Products you search", "Your cart"], "#0071dc", { setup: NOT_YET }],
  ["instacart", "Instacart", "Shopping and money", "Groceries", ["Stores and products", "Your cart"], "#0aad0a", { setup: NOT_YET }],
  ["ticketmaster", "Ticketmaster", "Shopping and money", "Events and tickets", ["Events you search"], "#026cdf", { setup: NOT_YET }],
  // Errands
  ["uber-parcel", "Uber (Parcel)", "Errands", "Send packages", ["Pick-up and drop-off details"], "#000000", { setup: NOT_YET }],
  // Your device
  ["device-calendar", "Calendar", "Your device", "Read and add events on this device", ["Events on this device"], "#ff3b30", { setup: DEVICE }],
  ["device-contacts", "Contacts", "Your device", "Look up people on this device", ["Names and numbers on this device"], "#8e8e93", { setup: DEVICE }],
  ["device-reminders", "Reminders", "Your device", "Read and add reminders", ["Reminders on this device"], "#ff9500", { setup: DEVICE }],
  ["device-health", "Health", "Your device", "Read your health data", ["Health data on this device"], "#ff2d55", { setup: DEVICE }],
  ["device-home", "Home", "Your device", "Control smart home accessories", ["Home accessories"], "#ffb800", { setup: DEVICE }],
];

/** Fixed list; an entry with `setup` is shown but never offered as a working connection. */
export const MAX_CONNECTOR_CATALOG: readonly MaxCatalogApp[] = rows.map(
  ([id, name, category, tagline, access, color, extra]) => {
    const app: MaxCatalogApp = {
      id,
      name,
      url: "",
      category,
      tagline,
      access,
      color,
      about: `${tagline}.`,
      ...extra,
    };
    // A connector with neither a working link nor a Google sign-in must say so instead of failing.
    if (!app.url && app.mode !== "google" && !app.setup) app.setup = NOT_YET;
    return app;
  },
);

/** Website and Google entries never masquerade as MCP authorization, especially with empty URLs. */
export function maxCatalogConnection<T extends { url: string }>(
  app: MaxCatalogApp,
  rows: readonly T[],
): T | undefined {
  if (!app.url || app.mode) return undefined;
  const normalize = (url: string) =>
    (url === "https://mcp.canva.com/mcp" ? "https://api.canva.com/connect/v1/mcp" : url)
      .replace(/\/+$/, "")
      .toLowerCase();
  return rows.find((row) => normalize(row.url) === normalize(app.url));
}

/** No credentials in connection URLs; the server independently rejects unsafe hosts. */
export function maxCustomConnection(name: string, raw: string) {
  const title = name.trim();
  if (!title || title.length > 60) throw new Error("Use an app name between 1 and 60 characters.");
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("Enter the app's official HTTPS connection link.");
  }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
    throw new Error("Use an HTTPS connection link without passwords, keys or query parameters.");
  if (
    url.hostname === "localhost" ||
    url.hostname.endsWith(".localhost") ||
    url.hostname.endsWith(".local") ||
    /^[\d.]+$/.test(url.hostname) ||
    url.hostname.includes(":")
  )
    throw new Error("Use a public service hostname, not a local or numeric address.");
  return { name: title, url: url.toString() };
}
