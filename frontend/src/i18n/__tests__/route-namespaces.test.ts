// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { BUNDLE_NAMESPACES, type MessageBundle, type Namespace } from "../namespaces";

/*
 * Each route segment receives one message bundle (see `namespaces.ts`). This test walks the
 * static import graph of every route file and checks that each `useTranslations(...)` /
 * `getTranslations(...)` namespace is part of that route's bundle, so a storefront page can
 * never reference a workspace-only namespace whose messages it does not receive.
 */
const SRC = path.resolve(__dirname, "../..");
const APP = path.join(SRC, "app", "[locale]");
const WORKSPACE_GROUPS = ["(admin)", "(seller)", "(operations)"];
const ROUTE_FILES = new Set(["page.tsx", "layout.tsx", "not-found.tsx", "error.tsx", "loading.tsx", "template.tsx"]);

function walk(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const full = path.join(directory, entry);
    return statSync(full).isDirectory() ? walk(full) : ROUTE_FILES.has(entry) ? [full] : [];
  });
}

function bundleFor(file: string): MessageBundle {
  const segments = path.relative(APP, file).split(path.sep);
  if (segments.includes("(customer)")) return "customer";
  return segments.some((segment) => WORKSPACE_GROUPS.includes(segment)) ? "workspace" : "public";
}

function resolveImport(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) base = path.join(SRC, specifier.slice(2));
  else if (specifier.startsWith(".")) base = path.resolve(path.dirname(from), specifier);
  else return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")]) {
    if (existsSync(candidate) && statSync(candidate).isFile() && /\.(ts|tsx)$/.test(candidate)) return candidate;
  }
  return null;
}

const IMPORT_PATTERNS = [
  /^\s*import\s+(?!type\s)[^;]*?\sfrom\s*["']([^"']+)["']/gm,
  /^\s*import\s*["']([^"']+)["']/gm,
  /^\s*export\s+(?!type\s)[^;]*?\sfrom\s*["']([^"']+)["']/gm,
  /import\(\s*["']([^"']+)["']\s*\)/g,
];
const NAMESPACE_PATTERNS = [
  /\b(?:useTranslations|getTranslations)\(\s*["'`]([^"'`]+)["'`]/g,
  /\bgetTranslations\(\s*\{[^}]*\bnamespace:\s*["'`]([^"'`]+)["'`]/g,
];
const UNSCOPED = /\b(?:useTranslations|getTranslations)\(\s*\)/;

type Usage = { file: string; namespace: string };
const analysis = new Map<string, { imports: string[]; usages: Usage[]; unscoped: boolean }>();

function analyze(file: string) {
  const cached = analysis.get(file);
  if (cached) return cached;
  const source = readFileSync(file, "utf8");
  const imports = IMPORT_PATTERNS.flatMap((pattern) => [...source.matchAll(pattern)].map((match) => resolveImport(file, match[1]))).filter((value): value is string => Boolean(value));
  const usages = NAMESPACE_PATTERNS.flatMap((pattern) => [...source.matchAll(pattern)].map((match) => ({ file, namespace: match[1].split(".")[0] })));
  const result = { imports, usages, unscoped: UNSCOPED.test(source) };
  analysis.set(file, result);
  return result;
}

function reachable(entry: string) {
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    queue.push(...analyze(file).imports);
  }
  return seen;
}

describe("route message bundles", () => {
  const routes = walk(APP);

  it("finds the localized routes", () => {
    expect(routes.length).toBeGreaterThan(40);
  });

  for (const route of routes) {
    const bundle = bundleFor(route);
    it(`${path.relative(APP, route).replaceAll(path.sep, "/")} uses only ${bundle} namespaces`, () => {
      const allowed = new Set<string>(BUNDLE_NAMESPACES[bundle] as readonly Namespace[]);
      const problems: string[] = [];
      for (const file of reachable(route)) {
        const { usages, unscoped } = analyze(file);
        const relative = path.relative(SRC, file).replaceAll(path.sep, "/");
        if (unscoped) problems.push(`${relative}: call useTranslations/getTranslations with a namespace`);
        for (const usage of usages) if (!allowed.has(usage.namespace)) problems.push(`${relative}: "${usage.namespace}" is not in the ${bundle} bundle`);
      }
      expect(problems).toEqual([]);
    });
  }
});
