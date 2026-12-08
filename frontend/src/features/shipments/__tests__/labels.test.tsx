import { renderHook } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import faShipping from "../../../../messages/fa/shipping.json";
import { SHIPMENT_CARRIERS } from "../api";
import { useShipmentLabels } from "../labels";

describe("useShipmentLabels", () => {
  it("translates known statuses and carriers and keeps unknown values visible", () => {
    const { result } = renderHook(() => useShipmentLabels());

    expect(result.current.status("ready_to_ship")).toBe("Ready to ship");
    expect(result.current.status("returned")).toBe("Returned");
    expect(result.current.status("custom_status")).toBe("Custom status");
    expect(result.current.carrier("tipax")).toBe("Tipax");
    expect(result.current.carrier("custom-carrier")).toBe("custom-carrier");
    expect(SHIPMENT_CARRIERS.map((carrier) => result.current.carrier(carrier))).toEqual([
      "Post",
      "DHL",
      "Tipax",
      "Snapbox",
      "Other",
    ]);
  });

  it("uses the active locale for canonical API values", () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <NextIntlClientProvider locale="fa" messages={{ shipping: faShipping }} onError={(error) => { throw error; }}>
        {children}
      </NextIntlClientProvider>
    );
    const { result } = renderHook(() => useShipmentLabels(), { wrapper });

    expect(result.current.status("in_transit")).toBe(faShipping.status.in_transit);
    expect(result.current.status("in_transit")).not.toBe("In transit");
    expect(result.current.carrier("dhl")).toBe("DHL");
  });
});
