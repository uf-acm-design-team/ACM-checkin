import { Skeleton, Spinner } from "@/components/ui/primitives";

export default function StatsLoading() {
  return (
    <section className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-5 py-5 sm:px-6 md:max-w-3xl">
      <div className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-4 w-24" />
          <Spinner size={20} />
        </div>
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-1.5 w-full rounded-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>

      <div className="flex gap-2">
        <Skeleton className="h-8 w-20 rounded-pill" />
        <Skeleton className="h-8 w-24 rounded-pill" />
      </div>

      <div className="flex flex-col gap-2.5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4"
          >
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3.5 w-1/3" />
          </div>
        ))}
      </div>

      <span className="sr-only" role="status">
        Loading stats
      </span>
    </section>
  );
}
