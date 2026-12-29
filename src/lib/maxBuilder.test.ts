import { describe, expect, it } from "vitest";
import { completeApp } from "./maxSkills.server";
import { pressState } from "./cloudBrowser.server";

describe("a mini app is saved only when it is whole", () => {
  const page = (script: string, end = "</body></html>") => `<!doctype html><html data-aura-kit><head><title>T</title></head><body><script>${script}</script>${end}`;
  const body = "const s = kit.store('items', []); function add(x) { s.update((l) => [...l, x]); render(); } function render() { document.body.dataset.n = String(s.get().length); } render();".repeat(2);
  it("accepts a finished page", () => {
    expect(completeApp(page(body))).toBe(true);
    expect(completeApp(page(`${body} const t = "a { b"; // { not code`))).toBe(true);
  });
  it("rejects a page that was cut off", () => {
    expect(completeApp(page(body, ""))).toBe(false);
    expect(completeApp(page(`${body} function half() { if (x) { for (;;) {`))).toBe(false);
    expect(completeApp("<!doctype html><html><body><script>function a() {")).toBe(false);
  });
});

describe("knowing whether a press landed", () => {
  const base = { url: "https://x.test/form", text: "Pick one" };
  it("sees a tick box or a field change even when the page text stays the same", () => {
    const off = pressState({ ...base, els: [{ i: 0, tag: "input", type: "checkbox", on: 0 }] });
    const on = pressState({ ...base, els: [{ i: 0, tag: "input", type: "checkbox", on: 1 }] });
    expect(on).not.toBe(off);
    expect(pressState({ ...base, els: [{ i: 0, tag: "input", v: "a" }] })).not.toBe(pressState({ ...base, els: [{ i: 0, tag: "input", v: "ab" }] }));
    expect(pressState({ ...base, els: [{ i: 0, tag: "button", t: "Go" }] })).toBe(pressState({ ...base, els: [{ i: 0, tag: "button", t: "Go" }] }));
  });
});
