import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

import { StatsView } from "@/components/stats/stats-view";
import { getMemberStats, getMeetingsPage } from "@/lib/stats-data";
import type { Scope } from "@/lib/stats-terms";

// Never serve this route from the full-route cache. It is per-user (attendance,
// membership) and it must reflect a check-in the moment it lands -- a member
// who just checked in and opened stats seeing their old count is the exact
// symptom this page is meant not to have. auth() already opts the route out in
// practice; stating it means a future refactor cannot quietly re-cache it.
export const dynamic = "force-dynamic";

export default async function StatsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const { userId } = await auth();
  if (!userId) redirect("/");

  let stats;
  try {
    stats = await getMemberStats(orgSlug);
  } catch (err) {
    // Only an unknown slug renders the friendly "not found" state; any other
    // failure (DB/runtime) must surface, not masquerade as a missing club.
    if (err instanceof Error && err.message === "ORG_NOT_FOUND") {
      notFound();
    }
    throw err;
  }

  const initialScope: Scope = stats.terms[0]?.key ?? "all";
  const initialPage = await getMeetingsPage(stats.orgId, initialScope, "attended", 1);

  return (
    <main className="w-full">
      <StatsView stats={stats} initialScope={initialScope} initialPage={initialPage} />
    </main>
  );
}
