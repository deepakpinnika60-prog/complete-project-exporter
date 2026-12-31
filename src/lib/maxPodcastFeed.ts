/** MAX's private podcast feed: the owner's recorded episodes as a feed any podcast app can follow. Pure parts. */
export type FeedEpisode = {
  /** Stable id of the episode inside the feed. */
  guid: string;
  title: string;
  summary: string;
  /** Address the podcast app downloads the audio from. */
  url: string;
  bytes: number;
  mime: string;
  date: string;
};

const esc = (s: string) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export const isAudio = (mime: string) => mime.startsWith("audio/");

/** A short episode title from what the owner asked for. */
export function episodeTitle(goal: string, date: string): string {
  const day = new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  const text = goal.replace(/\s+/g, " ").trim();
  if (!text || /morning (audio )?briefing/i.test(text)) return `Morning briefing, ${day}`;
  return text.length > 90 ? `${text.slice(0, 87).trimEnd()}…` : text;
}

/** Feed tokens: 32 hex of the owner's id followed by 32 hex that only the server can produce. */
export const FEED_TOKEN = /^([0-9a-f]{32})([0-9a-f]{32})$/;
export const uidOfToken = (token: string): string | null => {
  const id = FEED_TOKEN.exec(token)?.[1];
  return id ? `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}` : null;
};
/** An episode is named by its task and file inside the owner's folder; nothing else can be asked for. */
export const EPISODE_KEY = /^[0-9a-f-]{36}\/[A-Za-z0-9._ -]{1,160}$/;

export function feedXml(feed: { title: string; description: string; link: string; self: string; image: string; episodes: FeedEpisode[] }): string {
  const items = feed.episodes
    .map(
      (e) => `<item><title>${esc(e.title)}</title><description>${esc(e.summary)}</description><guid isPermaLink="false">${esc(e.guid)}</guid><pubDate>${new Date(e.date).toUTCString()}</pubDate><enclosure url="${esc(e.url)}" length="${Math.max(0, Math.floor(e.bytes))}" type="${esc(e.mime)}"/><itunes:explicit>false</itunes:explicit></item>`,
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(feed.title)}</title><link>${esc(feed.link)}</link><atom:link href="${esc(feed.self)}" rel="self" type="application/rss+xml"/><description>${esc(feed.description)}</description><language>en</language><itunes:author>MAX</itunes:author><itunes:block>Yes</itunes:block><itunes:explicit>false</itunes:explicit><itunes:image href="${esc(feed.image)}"/>${items}</channel></rss>`;
}
