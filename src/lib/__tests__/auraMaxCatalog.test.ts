import { describe, expect, it } from "vitest";
import {
  maxCustomConnection,
  MAX_CONNECTOR_CATALOG,
  MAX_CONNECTOR_SECTIONS,
  maxCatalogConnection,
} from "../auraMaxCatalog";

describe("MAX custom service boundaries", () => {
  it("accepts an official public HTTPS endpoint and a trimmed name", () => {
    expect(maxCustomConnection(" Todoist ", "https://ai.todoist.net/mcp")).toEqual({
      name: "Todoist",
      url: "https://ai.todoist.net/mcp",
    });
  });
  it.each([
    "http://service.example/mcp",
    "https://user:secret@service.example/mcp",
    "https://service.example/mcp?key=private",
    "https://service.example/mcp#private",
    "https://127.0.0.1/mcp",
    "https://localhost/mcp",
    "https://internal.local/mcp",
    "https://[::1]/mcp",
  ])("rejects unsafe or credential-bearing link %s", (url) => {
    expect(() => maxCustomConnection("App", url)).toThrow();
  });
  it("requires a bounded name", () => {
    expect(() => maxCustomConnection(" ", "https://ai.todoist.net/mcp")).toThrow();
    expect(() => maxCustomConnection("a".repeat(61), "https://ai.todoist.net/mcp")).toThrow();
  });
  it("never offers an app as a working connection when MAX has no way to connect it", () => {
    for (const app of MAX_CONNECTOR_CATALOG)
      expect(Boolean(app.url) || app.mode === "google" || Boolean(app.setup)).toBe(true);
    for (const id of ["slack", "figma", "box", "facebook", "instagram", "device-calendar"])
      expect(MAX_CONNECTOR_CATALOG.find((a) => a.id === id)?.setup).toBeTruthy();
  });
  it("lists the Muse connector groups and leads with Gmail, Google Calendar and Facebook", () => {
    expect(MAX_CONNECTOR_CATALOG.filter((a) => a.featured).map((a) => a.name)).toEqual([
      "Gmail",
      "Google Calendar",
      "Facebook",
    ]);
    for (const app of MAX_CONNECTOR_CATALOG)
      expect(MAX_CONNECTOR_SECTIONS).toContain(app.category);
    expect(new Set(MAX_CONNECTOR_CATALOG.map((a) => a.id)).size).toBe(MAX_CONNECTOR_CATALOG.length);
    for (const old of ["todoist", "intercom", "zomato", "swiggy", "vercel"])
      expect(MAX_CONNECTOR_CATALOG.find((a) => a.id === old)).toBeUndefined();
  });
  it("offers only apps whose official link lets anyone sign in, and none of the AURA plugins", () => {
    for (const id of ["calendly", "granola", "deglaze", "withings", "peloton", "klaviyo", "paypal", "instacart", "notion", "airtable", "stripe"]) {
      const app = MAX_CONNECTOR_CATALOG.find((a) => a.id === id);
      expect(app?.url).toMatch(/^https:\/\//);
      expect(app?.setup).toBeUndefined();
    }
    for (const id of ["exa", "deepwiki", "context7", "mslearn", "huggingface", "linear", "atlassian", "sentry", "clickup", "buffer"])
      expect(MAX_CONNECTOR_CATALOG.find((a) => a.id === id)).toBeUndefined();
    for (const id of ["asana", "lovable"])
      expect(MAX_CONNECTOR_CATALOG.find((a) => a.id === id)?.setup).toBeTruthy();
  });
  it("never treats a website or Google capability as an authorized MCP account", () => {
    const rows = [
      { url: "", status: "connected" },
      { url: "https://contacts.google.com/", status: "connected" },
    ];
    for (const app of MAX_CONNECTOR_CATALOG.filter((a) => a.mode || !a.url))
      expect(maxCatalogConnection(app, rows)).toBeUndefined();
  });
  it("matches the existing official endpoint including legacy Canva normalization", () => {
    const app = MAX_CONNECTOR_CATALOG.find((a) => a.id === "canva")!;
    const row = { url: "https://mcp.canva.com/mcp", status: "connected" };
    expect(maxCatalogConnection(app, [row])).toBe(row);
    expect(maxCatalogConnection(app, [{ url: "https://other.example/mcp" }])).toBeUndefined();
  });
  it("keeps Sheets on the existing Drive authorization, without inventing Contacts access", () => {
    expect(MAX_CONNECTOR_CATALOG.find((a) => a.id === "google-sheets")?.googleId).toBe(
      "google_drive",
    );
    expect(MAX_CONNECTOR_CATALOG.find((a) => a.id === "google-contacts")?.setup).toBeTruthy();
  });
});
