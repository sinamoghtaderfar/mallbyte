import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppearanceSelector } from "./appearance-selector";
import { bannerInk } from "../content/banner-colors";

const bootstrap = readFileSync("public/appearance-v1.js", "utf8");

function start(value: string | null, dark = false, blocked = false) {
  const storage = {
    getItem: () => { if (blocked) throw Error(); return value; },
    setItem: (_: string, next: string) => { if (blocked) throw Error(); value = next; },
  };
  const win = Object.assign(new EventTarget(), { matchMedia: () => media, mallbyteAppearance: window.mallbyteAppearance });
  const media = Object.assign(new EventTarget(), { matches: dark });
  const doc = document.implementation.createHTMLDocument();
  runInNewContext(bootstrap, { document: doc, window: win, Event, localStorage: storage });
  return { root: doc.documentElement, meta: doc.querySelector("meta"), win, media, storage };
}

describe("appearance initialization", () => {
  it.each([[null, "system", "dark"], ["invalid", "system", "dark"], ["light", "light", "light"], ["dark", "dark", "dark"]])(
    "resolves stored %s before mounting", (stored, preference, theme) => {
      const { root, meta } = start(stored, true);
      expect(root.dataset).toMatchObject({ appearance: preference, theme });
      expect(meta?.content).toBe(theme === "dark" ? "#141312" : "#f7f5f0");
    });
  it("tracks system changes only while System is selected and synchronizes stored changes", () => {
    const { win, media, root, storage } = start(null);
    media.matches = true; media.dispatchEvent(new Event("change"));
    expect(root.dataset.theme).toBe("dark");
    win.mallbyteAppearance!.select("light");
    expect(storage.getItem()).toBe("light");
    media.dispatchEvent(new Event("change"));
    expect(root.dataset.theme).toBe("light");
    storage.setItem("mallbyte.appearance", "dark");
    win.dispatchEvent(new StorageEvent("storage", { key: "mallbyte.appearance" }));
    expect(root.dataset.appearance).toBe("dark");
  });
  it("keeps a working local selection with unavailable storage", () => {
    const { win, root } = start(null, false, true);
    win.mallbyteAppearance!.select("dark");
    expect(root.dataset.theme).toBe("dark");
  });
  it("exposes one native, labelled selection and subscribes to preference changes", () => {
    window.mallbyteAppearance = { select: vi.fn() };
    try {
      render(<AppearanceSelector />);
      const select = screen.getByRole("combobox", { name: "Appearance" });
      expect(select).toHaveValue("system");
      fireEvent.change(select, { target: { value: "dark" } });
      expect(window.mallbyteAppearance.select).toHaveBeenCalledWith("dark");
      act(() => { document.documentElement.dataset.appearance = "dark"; window.dispatchEvent(new Event("mallbyte:appearance")); });
      expect(screen.getByRole("option", { name: "Dark", selected: true })).toBeVisible();
    } finally { delete window.mallbyteAppearance; delete document.documentElement.dataset.appearance; }
  });
  it("pairs authored CMS colors with readable ink in each mode", () => {
    expect(bannerInk("#ffffff", "#ffffff")).toBe("#000000");
    expect(bannerInk("#345678", "#ffffff")).toBe("#345678");
    expect(bannerInk("invalid")).toBe("var(--hero-type)");
    expect(bannerInk("#202020", undefined, true)).toBe("light-dark(#202020, #ffffff)");
  });
});
