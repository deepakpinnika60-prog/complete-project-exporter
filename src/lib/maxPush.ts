/**
 * MAX phone notifications (Android app): asks permission, registers the phone with Firebase and
 * tells AURA's server, so a finished task pops up on the phone even when AURA is closed — like Muse/Dots.
 */
import { Capacitor } from "@capacitor/core";
import { authHeaders } from "@/lib/authHeaders";

export type PushState = "on" | "off" | "denied" | "unsupported";
let ready: Promise<boolean> | null = null;
/** The phone-app build adds this to its browser name only when it was built with its Firebase config. */
export const PUSH_BUILD_MARK = "AuraPush/1";
export const buildHasPush = (userAgent: string) => userAgent.includes(PUSH_BUILD_MARK);

/** Only in an app built with Firebase, and only when the server can send: registering in a build without Firebase would crash it. */
export function pushSupported(): Promise<boolean> {
  if (!Capacitor.isNativePlatform() || !buildHasPush(navigator.userAgent)) return Promise.resolve(false);
  ready ??= (async () => {
    const r = await fetch("/api/max", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) }, body: JSON.stringify({ action: "alerts", op: "status" }) });
    return r.ok && (await r.json().catch(() => ({}))).push === true;
  })().catch(() => false);
  return ready;
}

async function save(token: string) {
  await fetch("/api/max", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) }, body: JSON.stringify({ action: "push", token, platform: Capacitor.getPlatform() }) });
}

export async function pushState(): Promise<PushState> {
  if (!(await pushSupported())) return "unsupported";
  const { PushNotifications } = await import("@capacitor/push-notifications");
  const p = await PushNotifications.checkPermissions();
  return p.receive === "granted" ? "on" : p.receive === "denied" ? "denied" : "off";
}

/** Must follow a tap (Android 13+ shows the permission prompt only then). */
export async function enablePush(): Promise<PushState> {
  if (!(await pushSupported())) return "unsupported";
  const { PushNotifications } = await import("@capacitor/push-notifications");
  let p = await PushNotifications.checkPermissions();
  if (p.receive !== "granted") p = await PushNotifications.requestPermissions();
  if (p.receive !== "granted") return "denied";
  await PushNotifications.createChannel({ id: "max", name: "MAX", description: "Finished tasks, reminders and what MAX noticed", importance: 5, visibility: 1 }).catch(() => {});
  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    void PushNotifications.addListener("registration", async (t) => { await save(t.value).catch(() => {}); finish(); });
    void PushNotifications.addListener("registrationError", () => finish());
    void PushNotifications.register().catch(() => finish());
    setTimeout(finish, 10_000);
  });
  return "on";
}

/** Tapping a MAX notification opens that task. Registered once at app start. */
export async function listenForPushTaps() {
  if (!(await pushSupported())) return;
  const { PushNotifications } = await import("@capacitor/push-notifications");
  await PushNotifications.addListener("pushNotificationActionPerformed", (a) => {
    const id = String(a.notification?.data?.taskId ?? "");
    const path = String(a.notification?.data?.path ?? "");
    if (/^[0-9a-f-]{36}$/.test(id)) window.location.href = `/max?task=${id}`;
    // Reminders and things MAX noticed open their own MAX screen.
    else if (/^\/max(\?[\w=&-]*)?$/.test(path)) window.location.href = path;
  });
  // Keep the saved phone fresh (tokens rotate); only when permission was already given.
  if ((await PushNotifications.checkPermissions()).receive === "granted") {
    void PushNotifications.addListener("registration", (t) => { void save(t.value).catch(() => {}); });
    void PushNotifications.register().catch(() => {});
  }
}
