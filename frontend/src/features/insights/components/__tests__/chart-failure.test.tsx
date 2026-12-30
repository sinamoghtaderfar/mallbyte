import { Component, lazy, type ReactNode } from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import LocaleError from "@/app/[locale]/error";
import { DeferredPlot, FinancialAreaChart } from "../insight-kit";

// What the browser reports without a network, or in an old tab after a release.
vi.mock("../financial-plot", () => { throw new Error("Loading chunk failed"); });

const NOTE = "The chart could not be loaded. The rest of the page is available. Reload the page to try again.";

/** The boundary that Next.js builds from app/[locale]/error.tsx. It replaces the whole page. */
class Page extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    return this.state.error ? <LocaleError error={this.state.error} reset={() => {}} /> : <><p>Gross sales 1,234 IRR</p>{this.props.children}</>;
  }
}

beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); });

function expectPageWithoutPlot() {
  expect(screen.getByText("Gross sales 1,234 IRR")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Something went wrong" })).not.toBeInTheDocument();
  // Nothing claims to be a chart any more, and the note is announced.
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(NOTE);
}

it("keeps amounts, legend and data table when the plotting code cannot be loaded", async () => {
  render(<Page><FinancialAreaChart currency="IRR" primaryName="Sales" secondaryName="Refunds" points={[{ date: "2026-04-03", primary: 1234, secondary: 5 }]} /></Page>);
  await screen.findByText(NOTE);
  expectPageWithoutPlot();
  expect(screen.getByRole("list", { name: "Chart legend" })).toHaveTextContent("SalesRefunds");
  expect(screen.getByRole("table", { hidden: true })).toHaveTextContent("1,234");
});

it("keeps the page when a plot fails while it is drawn", () => {
  const Broken = () => { throw new Error("Cannot read properties of undefined"); };
  render(<Page><DeferredPlot className="h-64" label="Trend chart"><Broken /></DeferredPlot></Page>);
  expectPageWithoutPlot();
});

it("keeps its place free while the plotting code is on its way", async () => {
  let arrive!: (module: { default: () => ReactNode }) => void;
  const Late = lazy(() => new Promise<{ default: () => ReactNode }>((resolve) => { arrive = resolve; }));
  render(<Page><DeferredPlot className="h-64" label="Trend chart"><Late /></DeferredPlot></Page>);
  expect(screen.getByText("Gross sales 1,234 IRR")).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Trend chart" })).toHaveClass("h-64");
  expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  await act(async () => arrive({ default: () => <span data-testid="plot" /> }));
  expect(screen.getByTestId("plot")).toBeInTheDocument();
});
