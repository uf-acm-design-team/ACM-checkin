import { describe, it, expect } from "vitest";
import {
  MEMBERSHIP_THRESHOLD_MAX,
  MEMBERSHIP_THRESHOLD_MIN,
  parseMembershipThreshold,
  resolveMembership,
} from "./membership";

describe("resolveMembership", () => {
  it("active status is a member regardless of count", () => {
    expect(resolveMembership("member", "active", 0, 3))
      .toEqual({ threshold: 3, isMember: true, remaining: 3 });
  });
  it("non-active becomes member once count reaches threshold", () => {
    expect(resolveMembership(null, "pending", 3, 3))
      .toEqual({ threshold: 3, isMember: true, remaining: 0 });
  });
  it("non-member shows remaining", () => {
    expect(resolveMembership(null, null, 1, 3))
      .toEqual({ threshold: 3, isMember: false, remaining: 2 });
  });
  it("uses whatever number the org stored", () => {
    expect(resolveMembership(null, "pending", 4, 5))
      .toEqual({ threshold: 5, isMember: false, remaining: 1 });
    expect(resolveMembership(null, "pending", 1, 1))
      .toEqual({ threshold: 1, isMember: true, remaining: 0 });
  });

  describe("org with no threshold (NULL)", () => {
    it("never promotes on attendance and has nothing remaining", () => {
      expect(resolveMembership(null, "pending", 50, null))
        .toEqual({ threshold: null, isMember: false, remaining: 0 });
    });
    it("an explicit active status still grants membership", () => {
      expect(resolveMembership(null, "active", 0, null))
        .toEqual({ threshold: null, isMember: true, remaining: 0 });
    });
  });
});

describe("parseMembershipThreshold", () => {
  it.each([3, "3", " 12 ", MEMBERSHIP_THRESHOLD_MIN, MEMBERSHIP_THRESHOLD_MAX])(
    "accepts %j",
    (raw) => {
      expect(parseMembershipThreshold(raw)).toEqual({ ok: true, value: Number(raw) });
    },
  );

  it.each([null, undefined, "", "   "])("treats %j as off", (raw) => {
    expect(parseMembershipThreshold(raw)).toEqual({ ok: true, value: null });
  });

  it.each([
    0,
    -1,
    MEMBERSHIP_THRESHOLD_MAX + 1,
    2.5,
    "2.5",
    "abc",
    "3abc",
    Number.NaN,
    Number.POSITIVE_INFINITY,
    true,
    {},
    [3],
    // String([]) is "", so a String()-first check would read this as "off".
    [],
    // Number() reads hex and exponent notation; only plain digits count.
    "0x10",
    "1e1",
    // String() throws on an object with no prototype; this must return, not throw.
    Object.create(null),
  ])("rejects %j", (raw) => {
    expect(parseMembershipThreshold(raw)).toMatchObject({ ok: false });
  });
});
