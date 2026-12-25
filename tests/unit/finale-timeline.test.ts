import { describe, expect, it } from "vitest";
import { DRAWERS, heartHeight, landTime, launchTime, litHeight, T } from "@/app/finale/timeline";

const days = Array.from({ length: DRAWERS }, (_, i) => i + 1);

describe("the finale's clock", () => {
  it("launches the drawers in day order, before the cabinet breaks", () => {
    for (const d of days.slice(1)) expect(launchTime(d)).toBeGreaterThan(launchTime(d - 1));
    expect(launchTime(1)).toBe(T.launch);
    expect(launchTime(24)).toBeLessThan(T.shatter);
  });
  it("hangs every drawer on the tree, from the lowest bough up, before the dove returns", () => {
    for (const d of days) {
      expect(landTime(d)).toBeGreaterThan(launchTime(d) + 2);
      expect(landTime(d)).toBeLessThan(T.climb);
      expect(heartHeight(d)).toBeGreaterThan(0);
      expect(heartHeight(d)).toBeLessThan(1);
      if (d > 1) expect(heartHeight(d)).toBeGreaterThan(heartHeight(d - 1));
    }
  });
  it("lights the whole tree by the time the heart is set", () => {
    expect(litHeight(T.climb)).toBe(0);
    expect(litHeight(T.ignite)).toBeGreaterThan(1);
  });
});
