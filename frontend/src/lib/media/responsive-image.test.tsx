import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ResponsiveImage, variantSources } from "./responsive-image";

const url = "/media/optimized/v1/0123456789abcdef0123456789abcdef/320.webp";
const variant = { url, width: 320, height: 240 };

describe("public image delivery", () => {
  it("builds width candidates only for bounded, backend-owned WebP slots", () => {
    expect(variantSources([variant])).toContain(url + " 320w");
    for (const unsafe of [
      "//external.invalid/x",
      "javascript:void(0)",
      url + ",/private",
      "/media/support/a.webp",
    ]) {
      expect(variantSources([{ ...variant, url: unsafe }])).toBeUndefined();
    }
    expect(variantSources([{ ...variant, width: 0 }])).toBeUndefined();
    expect(variantSources([])).toBeUndefined();
  });

  it("tries the original before handing off a terminal error", () => {
    const onError = vi.fn();
    render(
      <ResponsiveImage
        src="/media/products/original.jpg"
        alt="Leaf detail"
        sizes="80px"
        variants={[variant]}
        loading="lazy"
        onError={onError}
      />,
    );
    const img = screen.getByRole("img", { name: "Leaf detail" });
    expect(img).toHaveAttribute("sizes", "80px");
    expect(img).toHaveAttribute("loading", "lazy");
    expect(img.getAttribute("srcset")).toContain("320w");
    fireEvent.error(img);
    expect(img).not.toHaveAttribute("srcset");
    expect(img).toHaveAttribute("src", "/media/products/original.jpg");
    expect(onError).not.toHaveBeenCalled();
    fireEvent.error(img);
    expect(onError).toHaveBeenCalledOnce();
  });
});
