import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_CONNECTOR_CATALOG } from "@/lib/auraMaxCatalog";
import { MAX_APP_LOGOS } from "@/lib/maxAppLogos";
import { buildHasPush, PUSH_BUILD_MARK } from "@/lib/maxPush";

const root = join(__dirname, "..", "..");
const css = readFileSync(join(root, "src/styles.css"), "utf8");

describe("MAX look survives publishing", () => {
  it("no MAX rule sets `transform` together with translate / rotate / scale", () => {
    // The published build folds the two into one transform, so a dialog moved with `translate:none`
    // keeps Tailwind's -50% shift and lands in a corner. Position dialogs with --tw-translate-x/y.
    const bad: string[] = [];
    for (const m of css.matchAll(/([^{}]*\.max-workspace[^{}]*)\{([^{}]*)\}/g)) {
      const body = m[2] ?? "";
      if (/(^|;)\s*transform\s*:/.test(body) && /(^|;)\s*(translate|rotate|scale)\s*:/.test(body)) bad.push((m[1] ?? "").trim().slice(0, 80));
    }
    expect(bad).toEqual([]);
  });

  it("MAX bottom sheets cancel the dialog's centring shift", () => {
    for (const name of ["mx-up", "mx-notes"]) {
      const rule = [...css.matchAll(new RegExp(`\\.max-workspace\\.mx-dialog\\.${name} \\{([^}]*bottom:0[^}]*)\\}`, "g"))].map((m) => m[1] ?? "");
      expect(rule.length, name).toBeGreaterThan(0);
      for (const body of rule) {
        expect(body, name).toContain("--tw-translate-x:0");
        expect(body, name).toContain("--tw-translate-y:0");
      }
    }
  });
});

describe("connector marks", () => {
  it("every app in the MAX list shows its own mark; only this-device entries use a symbol", () => {
    const missing = MAX_CONNECTOR_CATALOG.filter((a) => !a.id.startsWith("device-") && !MAX_APP_LOGOS[a.id]).map((a) => a.id);
    expect(missing).toEqual([]);
  });

  it("every listed mark is a file in the app", () => {
    const lost = Object.entries(MAX_APP_LOGOS).filter(([id, ext]) => !existsSync(join(root, "public/max-apps", `${id}.${ext}`))).map(([id]) => id);
    expect(lost).toEqual([]);
  });
});

describe("phone notifications", () => {
  it("are offered only in an app build that carries the Firebase mark", () => {
    expect(buildHasPush(`Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile ${PUSH_BUILD_MARK}`)).toBe(true);
    expect(buildHasPush("Mozilla/5.0 (Linux; Android 14; wv) Chrome/130 Mobile Safari/537.36")).toBe(false);
  });
});
