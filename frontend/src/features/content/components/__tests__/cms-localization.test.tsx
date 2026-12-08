import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { loadMessages, type LocaleMessages } from "@/i18n/messages";

import type { CmsRecord } from "../../types";
import { CmsCell, CmsPreview } from "../cms-preview";

const page: CmsRecord = {
  id: 7, title: "About MallByte", slug: "about-us", page_type: "about", status: "draft",
  is_visible: true, updated_at: "2026-01-02T10:00:00Z", content: "Editor-written body",
};

let fa: LocaleMessages;
beforeAll(async () => { fa = await loadMessages("fa"); });

function Persian({ children }: { children: ReactNode }) {
  return <NextIntlClientProvider locale="fa" messages={fa} onError={(error) => { throw error; }}>{children}</NextIntlClientProvider>;
}

describe("CMS library localization", () => {
  it("labels canonical values through messages and keeps editor content as entered", () => {
    render(<CmsPreview resource="pages" row={page} onClose={vi.fn()} />);
    expect(screen.getByText("Private preview · Page · not a public page")).toBeInTheDocument();
    expect(screen.getByText("Status: Draft")).toBeInTheDocument();
    expect(screen.getByText("Type")).toBeInTheDocument();
    expect(screen.getByText("About")).toBeInTheDocument();
    expect(screen.getByText("Yes")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "About MallByte" })).toHaveAttribute("dir", "auto");
    expect(screen.getByText("Editor-written body")).toHaveAttribute("dir", "auto");
  });

  it("renders the Persian interface without translating CMS data", () => {
    render(<Persian><CmsPreview resource="pages" row={{ ...page, page_type: "seasonal_sale" }} onClose={vi.fn()} /></Persian>);
    const notice = fa.cms.resources as { pages: { previewNotice: string } };
    expect(screen.getByText(notice.pages.previewNotice)).toBeInTheDocument();
    expect(screen.getByText("وضعیت: پیش‌نویس")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "بستن پیش‌نمایش" })).toBeInTheDocument();
    // Unknown enum values fall back to the humanized canonical value instead of a raw key.
    expect(screen.getByText("Seasonal sale")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "About MallByte" })).toBeInTheDocument();
    expect(screen.getByText("Editor-written body")).toBeInTheDocument();
    expect(screen.getByText(/[۰-۹]/, { selector: "time" })).toHaveAttribute("dateTime", page.updated_at);
  });

  it("formats counts for the locale but keeps record IDs in Latin digits", () => {
    const row: CmsRecord = { id: 3, label: "Help", menu: 12, parent: null, order: 12 };
    render(<Persian><span data-testid="order"><CmsCell row={row} name="order" /></span><span data-testid="menu"><CmsCell row={row} name="menu" /></span></Persian>);
    expect(screen.getByTestId("order")).toHaveTextContent("۱۲");
    expect(screen.getByTestId("menu")).toHaveTextContent("12");
    expect(screen.getByTestId("menu").querySelector("bdi")).toHaveAttribute("dir", "ltr");
  });
});
