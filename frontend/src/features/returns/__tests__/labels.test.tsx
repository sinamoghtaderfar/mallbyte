import { renderHook } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import faReturns from "../../../../messages/fa/returns.json";
import { useSellerStatusLabel } from "../../seller/status-label";
import { useReturnLabels } from "../labels";

describe("useReturnLabels", () => {
  it("labels canonical return values and keeps unknown values visible", () => {
    const { result } = renderHook(() => useReturnLabels());

    expect(result.current.status("waiting_for_item")).toBe("Waiting for item");
    expect(result.current.status("custom_state")).toBe("Custom state");
    expect(result.current.status(null)).toBe("—");
    expect(result.current.itemStatus("accepted")).toBe("Accepted");
    expect(result.current.itemStatus("refund_pending")).toBe("Refund pending");
    expect(result.current.reason("size_or_fit")).toBe("Size or fit issue");
    expect(result.current.condition("opened")).toBe("Opened");
    expect(result.current.resolution("store_credit")).toBe("Store credit");
    expect(result.current.refundMethod("original_payment")).toBe("Original payment method");
  });

  it("formats existing IRR amounts without converting them", () => {
    const { result } = renderHook(() => useReturnLabels());

    expect(result.current.amount("120000.00")).toBe("120,000 IRR");
    expect(result.current.amount("99.5")).toBe("99.5 IRR");
    expect(result.current.amount(null)).toBe("—");
  });

  it("uses the active locale for labels and digits", () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <NextIntlClientProvider locale="fa" messages={{ returns: faReturns }} onError={(error) => { throw error; }}>
        {children}
      </NextIntlClientProvider>
    );
    const { result } = renderHook(() => useReturnLabels(), { wrapper });

    expect(result.current.status("refunded")).toBe(faReturns.status.refunded);
    expect(result.current.amount("120000")).toBe("۱۲۰٬۰۰۰ IRR");
  });
});

describe("useSellerStatusLabel", () => {
  it("labels seller statuses and humanizes unknown ones", () => {
    const { result } = renderHook(() => useSellerStatusLabel());

    expect(result.current("approved")).toBe("Approved");
    expect(result.current("offboarded")).toBe("Offboarded");
    expect(result.current("under_investigation")).toBe("Under investigation");
  });
});
