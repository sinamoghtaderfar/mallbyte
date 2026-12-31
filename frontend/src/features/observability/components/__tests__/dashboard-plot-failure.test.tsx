import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { observabilityAPI } from "../../api";
import { adminAccess, healthFixture, metricsFixture, paged } from "../../fixtures";
import { useObservabilityAccess } from "../access";
import { ObservabilityDashboard } from "../dashboard";

vi.mock("../../api", () => ({ observabilityAPI: { health: vi.fn(), metrics: vi.fn(), history: vi.fn() }, apiError: vi.fn() }));
vi.mock("../access", () => ({ useObservabilityAccess: vi.fn() }));
// Vitest mocks only the first of parallel imports of one module, so the library that all plots need is missing.
vi.mock("recharts", () => { throw new Error("Loading chunk failed"); });

beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); });

it("keeps metrics, services and tabs when none of the plots can be loaded", async () => {
  vi.mocked(useObservabilityAccess).mockReturnValue(adminAccess);
  vi.mocked(observabilityAPI.health).mockResolvedValue(healthFixture);
  vi.mocked(observabilityAPI.metrics).mockResolvedValue(metricsFixture);
  vi.mocked(observabilityAPI.history).mockResolvedValue(paged([
    { id: "snapshot-1", created_at: healthFixture.created_at, status: "healthy", cpu_percent: "20", memory_percent: "30", disk_percent: "40" },
  ]));
  render(<ObservabilityDashboard />);
  // Traffic, host utilization and the most requested paths.
  await waitFor(() => expect(screen.getAllByText(/^The chart could not be loaded\./)).toHaveLength(3), { timeout: 4000 });
  expect(screen.getByText("1,234")).toBeInTheDocument();
  expect(screen.getByText("PostgreSQL")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Alerts" })).toBeInTheDocument();
});
