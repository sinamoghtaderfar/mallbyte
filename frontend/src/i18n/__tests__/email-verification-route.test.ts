// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import proxy from "../../proxy";

const ORIGIN = "http://localhost:3000";

describe("email verification locale routing", () => {
  it("preserves the token and redirects unprefixed links into a supported locale", () => {
    for (const locale of ["en", "de", "fa", "tr"]) {
      const response = proxy(new NextRequest(`${ORIGIN}/verify-email?token=abc123`, {
        headers: { "accept-language": `${locale},${locale};q=0.9` },
      }));
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(`${ORIGIN}/${locale}/verify-email?token=abc123`);
    }
  });

  it("serves explicit localized verification routes directly", () => {
    for (const locale of ["en", "de", "fa", "tr"]) {
      const response = proxy(new NextRequest(`${ORIGIN}/${locale}/verify-email?token=abc123`));
      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
    }
  });
});
