// @vitest-environment node
import { readdirSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ADMIN_AREA_GUARDS, adminGuardFor } from "../admin-area-guards";

const ADMIN_APP = path.resolve(__dirname, "../../../app/[locale]/(admin)/admin");

describe("admin area guards", () => {
  it("declares a guard for every admin route directory", () => {
    const areas = readdirSync(ADMIN_APP).filter((entry) => statSync(path.join(ADMIN_APP, entry)).isDirectory());
    expect(areas.length).toBeGreaterThan(0);
    expect(areas.filter((area) => !(area in ADMIN_AREA_GUARDS))).toEqual([]);
  });

  it("keeps the guard each area had before the declaration moved", () => {
    expect(adminGuardFor("/admin")).toBe("admin");
    expect(adminGuardFor("/admin/super")).toBe("superAdmin");
    expect(adminGuardFor("/admin/super/roles")).toBe("superAdmin");
    expect(adminGuardFor("/admin/observability/workflows")).toBe("observability");
    expect(adminGuardFor("/admin/content/pages")).toBe("cms");
    for (const area of ["financial", "finance", "analytics", "monitoring"]) {
      expect(adminGuardFor(`/admin/${area}`)).toBe("platformAnalytics");
    }
    expect(adminGuardFor("/admin/orders/42")).toBe("admin");
  });

  it("does not match areas by string prefix", () => {
    expect(adminGuardFor("/admin/superstore")).toBe("admin");
    expect(adminGuardFor("/admin/contents")).toBe("admin");
  });

  it("falls back to the general admin guard for unknown areas", () => {
    expect(adminGuardFor("/admin/new-area")).toBe("admin");
  });
});
