import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

/*
 * Production pages always render inside NextIntlClientProvider. Component tests do the same with
 * the real English messages, so assertions keep reading user-facing English text and a missing
 * or misspelled key fails the test instead of rendering `namespace.key`.
 */
vi.mock("@testing-library/react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@testing-library/react")>();
  const { createElement } = await import("react");
  const { IntlErrorCode, NextIntlClientProvider } = await import("next-intl");
  const { default: messages } = await import("../../messages/en");
  type Wrapper = import("react").JSXElementConstructor<{ children: import("react").ReactNode }>;

  function withIntl(Inner?: Wrapper): Wrapper {
    return function IntlTestWrapper({ children }) {
      return createElement(NextIntlClientProvider, {
        locale: "en",
        messages,
        onError(error) {
          if (error.code === IntlErrorCode.MISSING_MESSAGE || error.code === IntlErrorCode.FORMATTING_ERROR) throw error;
        },
        children: Inner ? createElement(Inner, null, children) : children,
      });
    };
  }

  type Options = { wrapper?: Wrapper; [option: string]: unknown };
  const render = (ui: import("react").ReactNode, options: Options = {}) => actual.render(ui, { ...options, wrapper: withIntl(options.wrapper) });
  const renderHook = (callback: (props: unknown) => unknown, options: Options = {}) =>
    actual.renderHook(callback, { ...options, wrapper: withIntl(options.wrapper) });
  return { ...actual, render: render as typeof actual.render, renderHook: renderHook as typeof actual.renderHook };
});

/*
 * `@/i18n/navigation` adds the locale prefix through next-intl. Unit tests exercise components,
 * not routing, so the module delegates to `next/navigation` and `next/link`, including any mocks
 * a test installs for them. Locale prefixes are covered by i18n unit tests and Playwright.
 */
vi.mock("@/i18n/navigation", async () => {
  const { createElement } = await import("react");
  const navigation = (await import("next/navigation")) as unknown as Record<string, (...args: unknown[]) => unknown>;
  const link = (await import("next/link")) as unknown as { default: import("react").ElementType };
  // Resolve exports at call time: tests often mock `next/navigation` with only the hooks they use.
  const delegate = (name: string) => (...args: unknown[]) => navigation[name](...args);
  return {
    Link: (props: Record<string, unknown>) => createElement(link.default, props),
    useRouter: delegate("useRouter"),
    usePathname: delegate("usePathname"),
    redirect: delegate("redirect"),
    permanentRedirect: delegate("permanentRedirect"),
    getPathname: ({ href }: { href: string }) => href,
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
