// Single source of truth for org member status. Shared by the member-check-in
// Edge Function, the web stats/roster layer (lib/stats-data.ts,
// lib/org-members.ts) and mobile (@shared/membership).
//
// The threshold itself lives in organizations.membership_threshold (see
// 20261201010750_org_membership_threshold.sql). Callers read it with the org
// row and pass it in; NULL means the org has no attendance-based membership.

// Bounds on organizations.membership_threshold, matching the CHECK constraint
// in the migration. Never 0: `attended >= 0` is true for everyone, so every
// visitor (even with zero attendance) would read as a member.
export const MEMBERSHIP_THRESHOLD_MIN = 1;
export const MEMBERSHIP_THRESHOLD_MAX = 100;

export function resolveMembership(
  role: string | null,
  status: string | null,
  attendedAllTime: number,
  threshold: number | null,
): { threshold: number | null; isMember: boolean; remaining: number } {
  const meetsThreshold = threshold !== null && attendedAllTime >= threshold;
  const isMember = status === "active" || meetsThreshold;
  const remaining = threshold === null ? 0 : Math.max(threshold - attendedAllTime, 0);
  return { threshold, isMember, remaining };
}

export type ParsedMembershipThreshold =
  | { ok: true; value: number | null }
  | { ok: false; error: string };

const NOT_A_WHOLE_NUMBER = "Enter a whole number of check-ins.";

/**
 * Validates a threshold coming from the admin dashboard form (or anything else
 * untrusted) before it is sent to set_org_membership_threshold.
 *
 * `{ ok: true, value: null }` means "turn attendance-based membership off".
 * `{ ok: true, value: n }` must satisfy the DB CHECK constraint
 * (MEMBERSHIP_THRESHOLD_MIN..MEMBERSHIP_THRESHOLD_MAX, whole number).
 * Anything else is `{ ok: false, error }` with a message the form can show.
 */
export function parseMembershipThreshold(raw: unknown): ParsedMembershipThreshold {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }

  let value: number;
  if (typeof raw === "number") {
    value = raw;
  } else if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed === "") return { ok: true, value: null };
    // Digits only. Number() alone would also accept "0x10" (16) and "1e1" (10).
    if (!/^\d+$/.test(trimmed)) return { ok: false, error: NOT_A_WHOLE_NUMBER };
    value = Number(trimmed);
  } else {
    return { ok: false, error: NOT_A_WHOLE_NUMBER };
  }

  if (!Number.isInteger(value)) return { ok: false, error: NOT_A_WHOLE_NUMBER };
  if (value < MEMBERSHIP_THRESHOLD_MIN || value > MEMBERSHIP_THRESHOLD_MAX) {
    return {
      ok: false,
      error: `Enter a number from ${MEMBERSHIP_THRESHOLD_MIN} to ${MEMBERSHIP_THRESHOLD_MAX}.`,
    };
  }

  return { ok: true, value };
}
