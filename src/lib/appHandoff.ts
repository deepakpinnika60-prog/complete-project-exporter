/**
 * Phone app sign-in with Google. Google refuses to run inside an app's own
 * window, so the app opens the phone's browser, the person signs in there, and
 * the browser sends a one-time sign-in pass back into the app. The pass is
 * locked to a key that only that app install holds, so another app that
 * catches the link cannot use it.
 */
export const APP_SCHEMES = ["com.jarvis.voiceassistant", "com.neuron.max"] as const;
export type AppScheme = (typeof APP_SCHEMES)[number];
export const MAX_APP: AppScheme = "com.neuron.max";

export const isAppScheme = (v: unknown): v is AppScheme => typeof v === "string" && (APP_SCHEMES as readonly string[]).includes(v);
export const appName = (scheme: AppScheme) => (scheme === MAX_APP ? "MAX" : "AURA");
/** Where the app should land once it is signed in. */
export const appHome = (scheme: AppScheme) => (scheme === MAX_APP ? "/max" : "/");

const ALG = { name: "RSA-OAEP", hash: "SHA-256" } as const;
const KEY_SHAPE = /^[A-Za-z0-9_-]{300,600}$/;
const PASS_SHAPE = /^[A-Za-z0-9_-]{300,400}$/;

const toB64 = (buf: ArrayBuffer) => {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64 = (text: string) => {
  const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

export const isHandoffKey = (v: unknown): v is string => typeof v === "string" && KEY_SHAPE.test(v);

/** Made by the app for one sign-in: the public half travels to the browser, the private half never leaves the app. */
export async function newHandoffKeys(): Promise<{ publicKey: string; privateJwk: JsonWebKey }> {
  const pair = await crypto.subtle.generateKey({ ...ALG, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ["encrypt", "decrypt"]);
  return { publicKey: toB64(await crypto.subtle.exportKey("spki", pair.publicKey)), privateJwk: await crypto.subtle.exportKey("jwk", pair.privateKey) };
}

/** Locks a short text so only the app holding the matching private key can read it. */
export async function sealForApp(publicKey: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey("spki", fromB64(publicKey), ALG, false, ["encrypt"]);
  return toB64(await crypto.subtle.encrypt(ALG, key, new TextEncoder().encode(text)));
}

export async function openInApp(privateJwk: JsonWebKey, sealed: string): Promise<string> {
  const key = await crypto.subtle.importKey("jwk", privateJwk, ALG, false, ["decrypt"]);
  return new TextDecoder().decode(await crypto.subtle.decrypt(ALG, key, fromB64(sealed)));
}

/** The browser page the app opens. */
export function appSignInUrl(origin: string, scheme: AppScheme, publicKey: string): string {
  return `${origin}/app-signin?app=${encodeURIComponent(scheme)}&k=${publicKey}`;
}

/** The link that brings the person back into the app. */
export function appReturnUrl(scheme: AppScheme, sealed: string): string {
  return `${scheme}://auth?t=${sealed}`;
}

/** Reads the sign-in pass out of a link that opened the app; null for any other link. */
export function parseAppReturn(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = /^([a-z0-9.]+):\/\/auth\/?\?(.*)$/i.exec(url.trim());
  if (!m || !isAppScheme(m[1]?.toLowerCase())) return null;
  const pass = new URLSearchParams(m[2] ?? "").get("t");
  return pass && PASS_SHAPE.test(pass) ? pass : null;
}

/** After signing in on the AURA screen, people who came from MAX or from the phone-app sign-in page go back there. Only known in-app pages are allowed. */
const RETURN_KEY = "aura.returnTo";
const RETURN_PAGES = ["/max", "/app-signin"];
export function rememberReturnPath(path: string) {
  try { if (RETURN_PAGES.includes(path)) sessionStorage.setItem(RETURN_KEY, path); } catch { /* storage blocked */ }
}
export function takeReturnPath(): string | null {
  try {
    const path = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    return path && RETURN_PAGES.includes(path) ? path : null;
  } catch { return null; }
}
