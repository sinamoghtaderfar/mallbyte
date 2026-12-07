import { AxiosError } from "axios";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/lib/api/client";

import { TranslationManager, type TranslationManagerProps } from "../components/translation-manager";
import { TranslationsPanel } from "../components/translations-panel";
import { translatable } from "../resources";

vi.mock("@/lib/api/client", () => ({
  apiClient: { get: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const get = vi.mocked(apiClient.get);
const put = vi.mocked(apiClient.put);
const remove = vi.mocked(apiClient.delete);

const BASE = "/api/products/products/10/translations/";
const original = {
  name: "Mechanical keyboard",
  short_description: "Compact board",
  description: "A hot-swappable keyboard.",
  meta_title: "",
  meta_description: "",
};
const emptyFields = { short_description: "", meta_title: "", meta_description: "" };

function collection() {
  return {
    original_language: "en",
    languages: [
      { language: "en", state: "original", updated_at: null },
      { language: "fa", state: "published", updated_at: "2026-12-01T10:00:00Z" },
      { language: "de", state: "draft", updated_at: "2026-12-02T10:00:00Z" },
      { language: "tr", state: "missing", updated_at: null },
    ],
    translations: [
      { language: "fa", status: "published", name: "کیبورد مکانیکی", description: "کیبورد", ...emptyFields, published_at: "2026-12-01T10:00:00Z", created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z" },
      { language: "de", status: "draft", name: "Mechanische Tastatur", description: "", ...emptyFields, published_at: null, created_at: "2026-12-02T10:00:00Z", updated_at: "2026-12-02T10:00:00Z" },
    ],
  };
}

function axiosError(status: number, data: unknown) {
  return new AxiosError("Request failed", "ERR_BAD_REQUEST", undefined, undefined,
    { status, data, statusText: "", headers: {}, config: { headers: {} } } as never);
}

function renderManager(props: Partial<Pick<TranslationManagerProps<string>, "permissions" | "moderationWarning">> = {}) {
  return render(<TranslationManager resource={translatable.product(10)} original={original} {...props} />);
}

async function languageButton(name: RegExp) {
  return screen.findByRole("button", { name });
}

beforeEach(() => {
  vi.resetAllMocks();
  get.mockResolvedValue({ data: collection() } as never);
});

describe("TranslationManager", () => {
  it("shows every language with its state badge and last update", async () => {
    renderManager();
    expect(screen.getByText("Loading translations…")).toBeInTheDocument();

    const english = await languageButton(/English/);
    expect(within(english).getByText("Original")).toBeInTheDocument();
    const persian = screen.getByRole("button", { name: /فارسی/ });
    expect(within(persian).getByText("Published")).toBeInTheDocument();
    expect(within(persian).getByText("Updated Dec 1, 2026")).toBeInTheDocument();
    expect(within(persian).getByText("فارسی")).toHaveAttribute("lang", "fa");
    expect(within(persian).getByText("فارسی")).toHaveAttribute("dir", "rtl");
    const german = screen.getByRole("button", { name: /Deutsch/ });
    expect(within(german).getByText("Draft")).toBeInTheDocument();
    const turkish = screen.getByRole("button", { name: /Türkçe/ });
    expect(within(turkish).getByText("Missing")).toBeInTheDocument();
    expect(within(turkish).getByText("No translation yet")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(BASE, expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it("disables the original language", async () => {
    renderManager();
    const english = await languageButton(/English/);
    expect(english).toBeDisabled();
    expect(within(english).getByText("Edit the original text in the main form")).toBeInTheDocument();
  });

  it("treats every language as translatable when the original language is unknown", async () => {
    get.mockResolvedValue({ data: { ...collection(), original_language: null, languages: [] } } as never);
    renderManager();
    expect(await languageButton(/English/)).toBeEnabled();
    expect(screen.getByText(/original language of this record is not recorded/)).toBeInTheDocument();
  });

  it("gives Persian inputs rtl direction and shows the original text with its own language", async () => {
    const user = userEvent.setup();
    renderManager();
    await user.click(await languageButton(/فارسی/));

    const name = screen.getByRole("textbox", { name: "Name" });
    expect(name).toHaveAttribute("lang", "fa");
    expect(name).toHaveAttribute("dir", "rtl");
    expect(name).toHaveValue("کیبورد مکانیکی");
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveAttribute("dir", "rtl");
    const originalText = screen.getByText("Mechanical keyboard");
    expect(originalText).toHaveAttribute("lang", "en");
    expect(originalText).toHaveAttribute("dir", "ltr");
    expect(name).toHaveAccessibleDescription(/Mechanical keyboard/);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Translation: فارسی" })).toHaveFocus());

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: /Türkçe/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Deutsch/ }));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveAttribute("dir", "ltr");
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveAttribute("lang", "de");
  });

  it("creates a translation with only the translated fields and the status", async () => {
    const user = userEvent.setup();
    put.mockResolvedValue({ status: 201, data: { language: "tr", status: "draft", name: "Mekanik klavye", description: "Klavye", ...emptyFields, updated_at: "2026-12-03T10:00:00Z" } } as never);
    renderManager();
    await user.click(await languageButton(/Türkçe/));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Mekanik klavye");
    await user.type(screen.getByRole("textbox", { name: "Description" }), "Klavye");
    await user.click(screen.getByRole("button", { name: "Save translation" }));

    await waitFor(() => expect(put).toHaveBeenCalledWith(`${BASE}tr/`, {
      status: "draft", name: "Mekanik klavye", short_description: "", description: "Klavye", meta_title: "", meta_description: "",
    }));
    expect(await screen.findAllByText("The Türkçe translation was saved as a draft.")).not.toHaveLength(0);
    expect(within(screen.getByRole("button", { name: /Türkçe/ })).getByText("Draft")).toBeInTheDocument();
  });

  it("updates an existing translation with only the changed fields and the new status", async () => {
    const user = userEvent.setup();
    put.mockResolvedValue({ status: 200, data: { ...collection().translations[1], description: "Tastatur", status: "published" } } as never);
    renderManager();
    await user.click(await languageButton(/Deutsch/));
    await user.type(screen.getByRole("textbox", { name: "Description" }), "Tastatur");
    await user.click(screen.getByRole("radio", { name: /Published/ }));
    await user.click(screen.getByRole("button", { name: "Save translation" }));

    await waitFor(() => expect(put).toHaveBeenCalledWith(`${BASE}de/`, { status: "published", description: "Tastatur" }));
    expect(await screen.findAllByText("The Deutsch translation is published.")).not.toHaveLength(0);
  });

  it("does not send a request when nothing changed", async () => {
    const user = userEvent.setup();
    renderManager();
    await user.click(await languageButton(/Deutsch/));
    await user.click(screen.getByRole("button", { name: "Save translation" }));
    expect(await screen.findAllByText("There are no changes to save.")).not.toHaveLength(0);
    expect(put).not.toHaveBeenCalled();
  });

  it("shows publish validation errors next to their fields", async () => {
    const user = userEvent.setup();
    put.mockRejectedValue(axiosError(400, { description: ["Translate this field before publishing."] }));
    renderManager();
    await user.click(await languageButton(/Deutsch/));
    await user.click(screen.getByRole("radio", { name: /Published/ }));
    await user.click(screen.getByRole("button", { name: "Save translation" }));

    const description = screen.getByRole("textbox", { name: "Description" });
    await waitFor(() => expect(description).toHaveAttribute("aria-invalid", "true"));
    expect(description).toHaveAccessibleDescription(/Translate this field before publishing\./);
    expect(screen.getByRole("textbox", { name: "Name" })).not.toHaveAttribute("aria-invalid");
    expect(screen.getByRole("alert")).toHaveTextContent("The translation was not saved");
    expect(screen.getByRole("alert")).toHaveTextContent("Check the highlighted fields.");
    expect(description).toHaveFocus();
  });

  it("shows the original-language error from the API as a general message", async () => {
    const user = userEvent.setup();
    put.mockRejectedValue(axiosError(400, { language: ["This is the original language. Edit the original text instead."] }));
    renderManager();
    await user.click(await languageButton(/Türkçe/));
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Ad");
    await user.click(screen.getByRole("button", { name: "Save translation" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This is the original language. Edit the original text instead.");
  });

  it("deletes a translation only after confirmation and returns focus to the language", async () => {
    const user = userEvent.setup();
    remove.mockResolvedValue({ status: 204 } as never);
    renderManager();
    await user.click(await languageButton(/Deutsch/));
    await user.click(screen.getByRole("button", { name: "Delete translation" }));

    const dialog = screen.getByRole("dialog", { name: "Delete the Deutsch translation?" });
    expect(remove).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Delete translation" }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith(`${BASE}de/`));
    const german = screen.getByRole("button", { name: /Deutsch/ });
    await waitFor(() => expect(within(german).getByText("Missing")).toBeInTheDocument());
    await waitFor(() => expect(german).toHaveFocus());
    expect(screen.getAllByText("The Deutsch translation was deleted.")).not.toHaveLength(0);
  });

  it("keeps the translation when deletion is cancelled", async () => {
    const user = userEvent.setup();
    renderManager();
    await user.click(await languageButton(/Deutsch/));
    await user.click(screen.getByRole("button", { name: "Delete translation" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Mechanische Tastatur");
  });

  it("warns before an approved seller product goes back to moderation", async () => {
    const user = userEvent.setup();
    put.mockResolvedValue({ status: 200, data: { ...collection().translations[0], name: "کیبورد" } } as never);
    renderManager({ moderationWarning: true });
    await user.click(await languageButton(/فارسی/));
    expect(screen.getByText(/This product is approved\./)).toBeInTheDocument();

    const name = screen.getByRole("textbox", { name: "Name" });
    await user.clear(name);
    await user.type(name, "کیبورد");
    await user.click(screen.getByRole("button", { name: "Save translation" }));

    const dialog = screen.getByRole("dialog", { name: "Send the product back to moderation?" });
    expect(put).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Save and send to moderation" }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(`${BASE}fa/`, { status: "published", name: "کیبورد" }));
    expect(await screen.findByText(/The product was sent back to moderation\./)).toBeInTheDocument();
  });

  it("saves drafts of an approved product without the moderation warning", async () => {
    const user = userEvent.setup();
    put.mockResolvedValue({ status: 200, data: { ...collection().translations[1], name: "Tastatur" } } as never);
    renderManager({ moderationWarning: true });
    await user.click(await languageButton(/Deutsch/));
    expect(screen.queryByText(/This product is approved\./)).not.toBeInTheDocument();
    const name = screen.getByRole("textbox", { name: "Name" });
    await user.clear(name);
    await user.type(name, "Tastatur");
    await user.click(screen.getByRole("button", { name: "Save translation" }));
    await waitFor(() => expect(put).toHaveBeenCalledWith(`${BASE}de/`, { status: "draft", name: "Tastatur" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lets CMS editors without publisher rights save drafts only", async () => {
    const user = userEvent.setup();
    renderManager({ permissions: { canEdit: true, canPublish: false } });
    await user.click(await languageButton(/Deutsch/));
    expect(screen.getByRole("radio", { name: /Published/ })).toBeDisabled();
    expect(screen.getByText("Publishing requires publisher rights. You can save drafts.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /فارسی/ }));
    expect(screen.getByText(/This translation is published\. Changing, unpublishing or deleting it requires publisher rights\./)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveAttribute("readonly");
    expect(screen.queryByRole("button", { name: "Save translation" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete translation" })).not.toBeInTheDocument();
  });

  it("is read-only for CMS viewers", async () => {
    const user = userEvent.setup();
    renderManager({ permissions: { canEdit: false, canPublish: false } });
    await user.click(await languageButton(/Deutsch/));
    expect(screen.getByText("You can view translations but not change them.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveAttribute("readonly");
    expect(screen.queryByRole("button", { name: "Save translation" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("explains a permission error from the API", async () => {
    const user = userEvent.setup();
    put.mockRejectedValue(axiosError(403, { detail: "Publishing or changing a published translation requires publish permission." }));
    renderManager();
    await user.click(await languageButton(/Deutsch/));
    await user.click(screen.getByRole("radio", { name: /Published/ }));
    await user.click(screen.getByRole("button", { name: "Save translation" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("You are not allowed to make this change");
    expect(alert).toHaveTextContent("requires publish permission.");
  });

  it("offers a retry when the collection cannot be loaded", async () => {
    const user = userEvent.setup();
    get.mockReset();
    get.mockRejectedValueOnce(axiosError(404, { detail: "Not found." })).mockResolvedValueOnce({ data: collection() } as never);
    renderManager();
    expect(await screen.findByText("Translations could not be loaded")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await languageButton(/Deutsch/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });
});

describe("TranslationsPanel", () => {
  it("loads translations only when opened", async () => {
    const user = userEvent.setup();
    render(<TranslationsPanel resource={translatable.sellerStore()} original={{ description: "Handmade goods" }} />);
    const toggle = screen.getByRole("button", { name: "Manage translations" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(get).not.toHaveBeenCalled();

    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Hide translations" })).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(get).toHaveBeenCalledWith("/api/auth/seller/store/translations/", expect.anything()));
  });
});
