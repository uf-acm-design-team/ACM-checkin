/**
 * The maths behind the landing page's school of fish. Everything is a pure
 * function of scroll progress, so scrolling back up plays it in reverse.
 */

export type Spot = { x: number; y: number; angle: number };

/** Seconds the scroll story covers, and when each step of it takes over. */
export const STORY_SECONDS = 15;
const STEP_STARTS = [0.1, 0.4, 0.74];

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

const ease = (t: number) => t * t * (3 - 2 * t);

/** 0 = the opening poster, then one per step of a check-in. */
export function stepAt(progress: number): number {
  return STEP_STARTS.filter((start) => progress >= start).length;
}

/** The door clock, e.g. "6:04:07". Reaches :15 as the check mark settles. */
export function clockAt(progress: number): string {
  const seconds = Math.round(clamp01(progress / 0.86) * STORY_SECONDS);
  return `6:04:${String(seconds).padStart(2, "0")}`;
}

/**
 * How far one fish is through each swim: code to @, then @ to check mark.
 * `stagger` (0 to 1) spreads the departures so the school peels away.
 */
export function swimsAt(progress: number, stagger: number): [number, number] {
  const swim = (start: number) =>
    ease(clamp01((progress - start - stagger * 0.1) / 0.18));
  return [swim(0.08), swim(0.54)];
}

/** Position on a curved path between two spots, facing the way it swims. */
export function swimBetween(
  from: Spot,
  to: Spot,
  t: number,
  bend: number,
): Spot {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const arc = Math.sin(Math.PI * t) * bend;
  const slope = Math.PI * Math.cos(Math.PI * t) * bend;
  const heading = Math.atan2(dy + dx * slope, dx - dy * slope);
  const resting = t < 0.5 ? from.angle : to.angle;
  // Turn out of the resting pose, travel, then turn into the next one.
  const travelling = clamp01(Math.min(t, 1 - t) * 5);
  const turn = Math.atan2(
    Math.sin(heading - resting),
    Math.cos(heading - resting),
  );

  return {
    x: from.x + dx * t - dy * arc,
    y: from.y + dy * t + dx * arc,
    angle: resting + turn * travelling,
  };
}

/** Picks exactly `count` items, evenly spread through the list. */
export function spread<T>(items: T[], count: number): T[] {
  return Array.from(
    { length: items.length ? count : 0 },
    (_, i) => items[Math.floor((i * items.length) / count)],
  );
}
