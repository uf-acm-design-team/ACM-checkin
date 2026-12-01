"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  MEMBERSHIP_THRESHOLD_MAX,
  MEMBERSHIP_THRESHOLD_MIN,
  parseMembershipThreshold,
} from "@/lib/membership";
import { updateMembershipThreshold } from "./actions";

// Sets organizations.membership_threshold: how many check-ins make someone a
// member. Shown to owners/co-owners only (the parent gates it with
// canManageOrg); the set_org_membership_threshold RPC enforces the same rule.
//
// Changing the number never demotes anyone already marked active. Lowering it
// shows newly qualifying people as members right away, because every reader
// compares attendance against the threshold as well as the stored status.

interface MembershipThresholdCardProps {
  orgSlug: string;
  threshold: number | null;
  onSaved: (threshold: number | null) => void;
}

export default function MembershipThresholdCard({
  orgSlug,
  threshold,
  onSaved,
}: MembershipThresholdCardProps) {
  const router = useRouter();

  const [enabled, setEnabled] = useState(threshold !== null);
  const [value, setValue] = useState(threshold === null ? "3" : String(threshold));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    // Same validation the server action runs, so obvious mistakes show
    // without a round trip. Turning it off sends an empty value.
    const parsed = parseMembershipThreshold(enabled ? value : "");
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    setSaving(true);
    try {
      const result = await updateMembershipThreshold(orgSlug, parsed.value);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSuccess(true);
      onSaved(result.threshold);
      router.refresh();
    } catch (err) {
      console.error("updateMembershipThreshold failed:", err);
      setError("Couldn't save the membership threshold. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl rounded-card border border-line bg-surface p-5 sm:p-7">
      <div className="mb-1 text-lg font-bold tracking-[-0.02em]">Membership</div>
      <p className="mb-5 text-[13px] leading-relaxed text-ink-muted">
        How many meetings someone has to check in to before they count as a
        member. Members see their progress on the web and in the app.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-semibold text-ink-strong">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => {
              setEnabled(e.target.checked);
              setSuccess(false);
            }}
            className="h-4 w-4 cursor-pointer accent-accent"
          />
          Give membership based on attendance
        </label>

        {enabled ? (
          <div className="flex flex-col gap-2">
            <label
              htmlFor="membership-threshold"
              className="text-[13px] font-semibold text-ink-strong"
            >
              Check-ins needed
            </label>
            <input
              id="membership-threshold"
              type="number"
              inputMode="numeric"
              min={MEMBERSHIP_THRESHOLD_MIN}
              max={MEMBERSHIP_THRESHOLD_MAX}
              step={1}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setSuccess(false);
              }}
              className="w-28 rounded-control border border-line bg-surface px-3 py-2 text-sm"
            />
          </div>
        ) : (
          <p className="text-[13px] text-ink-muted">
            Nobody becomes a member from checking in. Progress bars and badges
            are hidden for this club.
          </p>
        )}

        {error && <p className="text-sm text-bad">{error}</p>}
        {success && <p className="text-sm text-good">Membership threshold saved.</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="cursor-pointer rounded-control bg-accent px-4 py-2.5 text-[13px] font-bold text-accent-ink disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save membership"}
          </button>
        </div>
      </form>
    </div>
  );
}
