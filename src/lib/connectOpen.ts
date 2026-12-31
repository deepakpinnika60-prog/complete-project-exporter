/** Browser side of connecting an app: where the provider's page opens, and who to come back to. */
import { Capacitor } from "@capacitor/core";
import { isAppScheme } from "@/lib/appHandoff";
import type { ConnectFrom } from "@/lib/connectReturn";

export type ConnectWindow = {
  /** Sends the person to the provider's page. */
  go: (url: string) => Promise<void>;
  close: () => void;
  /** True when the person closed the popup themselves. Always false for the phone app and the same-tab fallback. */
  closed: () => boolean;
};

/**
 * Call inside the tap. Phone app: the phone's browser (app windows are refused by Google and others).
 * Web: a popup; when the browser blocks popups, the same tab, and the return page comes back by itself.
 */
export function openConnectWindow(name: string): ConnectWindow {
  if (Capacitor.isNativePlatform())
    return {
      go: async (url) => {
        const { Browser } = await import("@capacitor/browser");
        await Browser.open({ url });
      },
      close: () => void import("@capacitor/browser").then(({ Browser }) => Browser.close()).catch(() => {}),
      closed: () => false,
    };
  const popup = window.open("", name, "width=520,height=720,popup=yes");
  if (!popup)
    return {
      go: async (url) => {
        window.location.href = url;
      },
      close: () => {},
      closed: () => false,
    };
  return {
    go: async (url) => {
      popup.location.href = url;
    },
    close: () => popup.close(),
    closed: () => popup.closed,
  };
}

/** Who is starting the connect, so the return page knows where to send the person back. */
export async function connectFrom(): Promise<ConnectFrom> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { App } = await import("@capacitor/app");
      const { id } = await App.getInfo();
      if (isAppScheme(id)) return id;
    } catch {
      /* older app build: fall through to the web answer */
    }
  }
  return window.location.pathname.startsWith("/max") ? "max" : "aura";
}
