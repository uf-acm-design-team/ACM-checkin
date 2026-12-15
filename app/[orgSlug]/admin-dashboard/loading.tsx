import { Skeleton, Spinner } from "@/components/ui/primitives";

export default function AdminDashboardLoading() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-canvas px-5 py-10">
      <div className="flex items-center gap-3">
        <Spinner size={26} />
        <span className="text-sm text-ink-faint">Loading dashboard…</span>
      </div>

      <div className="flex w-full max-w-md flex-col gap-3 rounded-card border border-line bg-surface p-5">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-5/6" />
      </div>

      <span className="sr-only" role="status">
        Loading admin dashboard
      </span>
    </div>
  );
}
