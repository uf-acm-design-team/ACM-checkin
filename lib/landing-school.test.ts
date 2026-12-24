import { describe, expect, it } from "vitest";

import {
  clockAt,
  spread,
  stepAt,
  swimBetween,
  swimsAt,
} from "./landing-school";

const from = { x: 0, y: 0, angle: 0 };
const to = { x: 10, y: 4, angle: 1 };

describe("landing school", () => {
  it("runs the clock for exactly fifteen seconds", () => {
    expect(clockAt(0)).toBe("6:04:00");
    expect(clockAt(1)).toBe("6:04:15");
    expect(clockAt(-1)).toBe("6:04:00");
  });

  it("moves from the poster through three steps", () => {
    expect([0, 0.2, 0.5, 1].map(stepAt)).toEqual([0, 1, 2, 3]);
  });

  it("keeps the code intact at the top and finishes both swims", () => {
    for (const stagger of [0, 0.5, 1]) {
      expect(swimsAt(0, stagger)).toEqual([0, 0]);
      expect(swimsAt(1, stagger)).toEqual([1, 1]);
      // Each fish reaches the @ before leaving it.
      expect(swimsAt(0.54, stagger)).toEqual([1, 0]);
    }
  });

  it("starts and ends a swim exactly on its spots", () => {
    const start = swimBetween(from, to, 0, 0.4);
    const end = swimBetween(from, to, 1, 0.4);
    expect([start.x, start.y, start.angle]).toEqual([0, 0, 0]);
    expect(end.x).toBeCloseTo(10);
    expect(end.y).toBeCloseTo(4);
    expect(end.angle).toBeCloseTo(1);
  });

  it("spreads any list to the number of fish", () => {
    expect(spread([1, 2, 3, 4], 2)).toEqual([1, 3]);
    expect(spread([1, 2], 4)).toEqual([1, 1, 2, 2]);
    expect(spread([], 3)).toEqual([]);
  });
});
