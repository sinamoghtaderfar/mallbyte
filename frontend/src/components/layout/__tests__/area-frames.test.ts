// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/*
 * `SiteShell` renders header, menus and footer. An area of the shop renders it once, in its layout:
 * a page with a frame of its own would build all of them again on every step, or show them twice.
 */
const APP = path.resolve(__dirname, "../../../app/[locale]");
const AREAS: Record<string, string> = {
  "(customer)": "(customer)/layout.tsx",
  "(seller)": "(seller)/layout.tsx",
  "(admin)": "(admin)/admin/layout.tsx",
  products: "products/layout.tsx",
};
const WITHOUT_FRAME = ["(auth)/auth/page.tsx", "[...rest]/page.tsx"];

const routes = (readdirSync(APP, { recursive: true }) as string[]).map((file) => file.replaceAll(path.sep, "/"));
const pages = routes.filter((file) => path.basename(file) === "page.tsx");

/** The files between a page and the locale layout that render the frame. */
function framesOf(page: string) {
  const files = [page];
  for (let folder = path.posix.dirname(page); folder !== "."; folder = path.posix.dirname(folder)) files.push(`${folder}/layout.tsx`);
  return files.filter((file) => existsSync(path.join(APP, file)) && readFileSync(path.join(APP, file), "utf8").includes("<SiteShell"));
}

describe("page frames", () => {
  it("finds the pages of every area", () => {
    for (const area of Object.keys(AREAS)) expect(pages.filter((page) => page.startsWith(`${area}/`)).length).toBeGreaterThan(1);
  });

  it.each(pages.filter((page) => !WITHOUT_FRAME.includes(page)))("%s has one frame, shared with its area", (page) => {
    const frames = framesOf(page);
    expect(frames).toEqual([AREAS[page.split("/")[0]] ?? page]);
  });
});
