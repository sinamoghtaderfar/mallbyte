import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { FinancialAreaChart } from "../insight-kit";

const library = vi.hoisted(() => ({ loaded: false }));
vi.mock("recharts", () => {
  library.loaded = true;
  const stub = () => null;
  return {
    Area: stub,
    AreaChart: stub,
    CartesianGrid: stub,
    Tooltip: stub,
    XAxis: stub,
    YAxis: stub,
    ResponsiveContainer: () => <div data-testid="plot" />,
  };
});

it("loads plotting code only when there are amounts to draw", async () => {
  const labels = {
    currency: "IRR",
    primaryName: "Sales",
    secondaryName: "Refunds",
  };
  const day = { date: "2026-04-03", primary: 0, secondary: 0 };
  const { rerender } = render(
    <FinancialAreaChart {...labels} points={[day]} />,
  );
  expect(library.loaded).toBe(false);
  rerender(
    <FinancialAreaChart {...labels} points={[{ ...day, primary: 12 }]} />,
  );
  expect(screen.getByRole("table", { hidden: true })).toBeInTheDocument();
  expect(await screen.findByTestId("plot")).toBeInTheDocument();
  expect(library.loaded).toBe(true);
});
