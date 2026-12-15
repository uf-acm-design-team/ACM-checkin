
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

import { AttendancePerMeetingChart } from "@/components/charts/attendance-per-meeting-chart";
import type { AnalyticsRange } from "@/lib/analytics-range";
import { createAnonSupabaseClient } from "@/app/utils/supabase/server";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const { userId } = await auth();

  if (!userId) redirect("/");

  const supabase = createAnonSupabaseClient();

  const { data: organization, error } = await supabase
    .from("organizations")
    .select("id")
    .eq("slug", orgSlug)
    .maybeSingle();

  if (error) {
    return (
      <main className="min-h-screen bg-canvas p-8">
        <p className="text-ink">
          Couldn&apos;t load organization analytics.
        </p>
      </main>
    );
  }

  if (!organization) {
    notFound();
  }

   // TODO (AC-16): Use the shared Analytics tab date selector
  // instead of calculating a separate 30-day range here.
  const now = new Date();
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - 30);

  const range: AnalyticsRange = {
    preset: "30d",
    from: start.toISOString().slice(0, 10),
    to: now.toISOString().slice(0, 10),
    start: start.toISOString(),
    end: now.toISOString(),
  };

  return (
    <main className="min-h-screen bg-background p-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-6 text-3xl font-bold text-ink">
          Attendance Analytics
        </h1>

        <AttendancePerMeetingChart
          orgId={organization.id}
          range={range}
        />
      </div>
    </main>
  );
}
