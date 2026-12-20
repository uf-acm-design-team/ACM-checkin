import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from "@supabase/supabase-js";

import type { MemberCheckInRequest, MemberCheckInResponse } from "../member-check-in";
import type { MobileSupabase } from "./client";

export const MEMBER_CHECK_IN_FUNCTION = "member-check-in";

/**
 * How long to wait for member-check-in before giving up (AC-26: stop after a
 * few seconds instead of spinning forever). A normal check-in answers in well
 * under a second; this leaves room for a cold function start on slow campus
 * wifi. A repeat after a timeout is safe: it comes back alreadyCheckedIn.
 */
export const CHECK_IN_TIMEOUT_MS = 10_000;

/**
 * What came back from member-check-in. `reply` is the function's own
 * contract response (branch on `reply.code` when `reply.ok` is false); it is
 * null when something else answered instead, e.g. the gateway's 404 because
 * the function isn't being served, or a 502 from a proxy.
 */
export type MemberCheckInResult = {
  status: number;
  reply: MemberCheckInResponse | null;
};

/**
 * The request got no answer: offline, server down, DNS, or no reply within
 * CHECK_IN_TIMEOUT_MS (`timedOut`). A timed-out check-in may still have been
 * recorded; trying again is safe, since a repeat comes back alreadyCheckedIn.
 */
export class CheckInNetworkError extends Error {
  readonly timedOut: boolean;

  constructor(cause: unknown) {
    // supabase-js wraps the fetch failure; the reason is the one inside.
    const inner = cause instanceof FunctionsFetchError ? cause.context : cause;
    super(inner instanceof Error ? inner.message : "Network request failed");
    this.name = "CheckInNetworkError";
    // Read structurally: React Native's abort rejection isn't always an Error.
    const name = (inner as { name?: unknown } | null)?.name;
    this.timedOut = name === "AbortError" || name === "TimeoutError";
  }
}

/** True for bodies shaped like the contract: `{ ok: true, ... }` or `{ ok: false, code, error }`. */
function isContractReply(body: unknown): body is MemberCheckInResponse {
  if (!body || typeof body !== "object") return false;
  const { ok, code, error } = body as { ok?: unknown; code?: unknown; error?: unknown };
  if (ok === true) return true;
  return ok === false && typeof code === "string" && typeof error === "string";
}

/**
 * Calls member-check-in through the shared client, which attaches the user's
 * Clerk token. The contract and its status codes are in
 * supabase/functions/member-check-in/contract.ts (ADTCIA-38). Error replies
 * (401, 400, 501, …) and gateway/relay failures come back as a result the
 * screen can show; only a request that never got an answer throws.
 */
export async function callMemberCheckIn(
  supabase: MobileSupabase,
  request: MemberCheckInRequest,
): Promise<MemberCheckInResult> {
  const { data, error, response } = await supabase.client.functions.invoke(
    MEMBER_CHECK_IN_FUNCTION,
    { body: request, timeout: CHECK_IN_TIMEOUT_MS },
  );

  if (!error) {
    return { status: response?.status ?? 200, reply: isContractReply(data) ? data : null };
  }

  // A relay error is the platform failing to reach the function: answered,
  // just not by member-check-in, so it has no contract reply.
  if (error instanceof FunctionsHttpError || error instanceof FunctionsRelayError) {
    const res = error.context as Response;
    const body = await res.json().catch(() => null);
    return { status: res.status, reply: isContractReply(body) ? body : null };
  }

  throw new CheckInNetworkError(error);
}
