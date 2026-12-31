import { createFileRoute } from "@tanstack/react-router";

/**
 * A person's private MAX podcast feed, followed by podcast apps (they cannot sign in). The link itself
 * is the key: it is unguessable, made only when the owner turns the feed on, and dies when they turn it off.
 * `?ep=` hands one episode to the app through a short-lived address.
 */
export const Route = createFileRoute("/api/public/max-podcast/$token")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const gone = () => new Response("This feed is not available.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        const token = params.token.replace(/\.(xml|rss)$/i, "");
        const f = await import("@/lib/maxPodcastFeed.server");
        const uid = await f.feedOwner(token).catch(() => null);
        if (!uid) return gone();
        const ep = new URL(request.url).searchParams.get("ep");
        if (ep) {
          const url = await f.episodeUrl(uid, ep).catch(() => null);
          return url ? new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store" } }) : gone();
        }
        try {
          return new Response(await f.feedFor(uid, token), { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "private, max-age=300", "X-Robots-Tag": "noindex" } });
        } catch (e) {
          console.error("[max] podcast feed failed", e instanceof Error ? e.message : e);
          return new Response("The feed could not be prepared. Try again.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        }
      },
    },
  },
});
