// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { parse, TYPE, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";
import { describe, expect, it } from "vitest";

import { DEFAULT_LOCALE, LOCALES } from "../locales";
import { NAMESPACES } from "../namespaces";

const MESSAGES_DIR = path.resolve(__dirname, "../../../messages");

type Tree = { [key: string]: string | Tree };

function load(locale: string, namespace: string): Tree {
  return JSON.parse(readFileSync(path.join(MESSAGES_DIR, locale, `${namespace}.json`), "utf8")) as Tree;
}

function flatten(tree: Tree, prefix = ""): Map<string, unknown> {
  const entries = new Map<string, unknown>();
  for (const [key, value] of Object.entries(tree)) {
    const id = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [nested, leaf] of flatten(value, id)) entries.set(nested, leaf);
    } else {
      entries.set(id, value);
    }
  }
  return entries;
}

/** Argument names with their ICU kind, e.g. `count:plural`, `name:argument`, `link:tag`. */
function signature(elements: MessageFormatElement[], found = new Set<string>()) {
  for (const element of elements) {
    switch (element.type) {
      case TYPE.argument: found.add(`${element.value}:argument`); break;
      case TYPE.number: found.add(`${element.value}:number`); break;
      case TYPE.date: found.add(`${element.value}:date`); break;
      case TYPE.time: found.add(`${element.value}:time`); break;
      case TYPE.plural:
        found.add(`${element.value}:${element.pluralType === "ordinal" ? "selectordinal" : "plural"}`);
        for (const option of Object.values(element.options)) signature(option.value, found);
        break;
      case TYPE.select:
        found.add(`${element.value}:select`);
        for (const option of Object.values(element.options)) signature(option.value, found);
        break;
      case TYPE.tag:
        found.add(`${element.value}:tag`);
        signature(element.children, found);
        break;
      default: break;
    }
  }
  return found;
}

function parseMessage(message: string) {
  return parse(message, { requiresOtherClause: true, shouldParseSkeletons: true });
}

describe("translation resources", () => {
  it("has one JSON file per registered namespace in every locale, and nothing else", () => {
    for (const locale of LOCALES) {
      const files = readdirSync(path.join(MESSAGES_DIR, locale)).filter((file) => file.endsWith(".json")).map((file) => file.replace(/\.json$/, "")).sort();
      expect(files, locale).toEqual([...NAMESPACES].sort());
    }
  });

  for (const namespace of NAMESPACES) {
    describe(namespace, () => {
      const english = flatten(load(DEFAULT_LOCALE, namespace));

      it("has valid, non-empty English source messages", () => {
        for (const [key, value] of english) {
          expect(typeof value, `${namespace}.${key}`).toBe("string");
          expect((value as string).trim(), `${namespace}.${key}`).not.toBe("");
          expect(() => parseMessage(value as string), `${namespace}.${key}`).not.toThrow();
        }
      });

      for (const locale of LOCALES.filter((code) => code !== DEFAULT_LOCALE)) {
        it(`is complete and consistent in ${locale}`, () => {
          const translated = flatten(load(locale, namespace));
          expect([...translated.keys()].filter((key) => !english.has(key)), `extra keys in ${locale}/${namespace}`).toEqual([]);
          expect([...english.keys()].filter((key) => !translated.has(key)), `missing keys in ${locale}/${namespace}`).toEqual([]);
          for (const [key, source] of english) {
            const value = translated.get(key);
            const id = `${locale}/${namespace}.${key}`;
            expect(typeof value, id).toBe("string");
            expect((value as string).trim(), id).not.toBe("");
            let ast: MessageFormatElement[] = [];
            expect(() => { ast = parseMessage(value as string); }, id).not.toThrow();
            expect([...signature(ast)].sort(), `placeholders in ${id}`).toEqual([...signature(parseMessage(source as string))].sort());
          }
        });
      }

      it("uses Persian rather than Arabic letter forms in fa", () => {
        for (const [key, value] of flatten(load("fa", namespace))) {
          // ي (U+064A) and ك (U+0643) are Arabic; Persian text uses ی (U+06CC) and ک (U+06A9).
          expect(/[يك]/.test(value as string), `fa/${namespace}.${key}`).toBe(false);
        }
      });
    });
  }
});
