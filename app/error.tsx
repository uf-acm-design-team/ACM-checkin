"use client";

import React, { useEffect } from "react";
import { Eyebrow, Chip } from "@/components/ui/primitives";

/** A friendly error page for client-side failures. Calls reset() to clear errors. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-var(--org-nav-h))] w-full max-w-2xl items-center justify-center bg-canvas px-6 py-10 text-ink">
      <div className="flex flex-col gap-5">
        <Eyebrow tone="bad">Something went wrong</Eyebrow>

        <p className="m-0 text-[38px] font-bold tracking-[-0.02em]">
          500
        </p>

        <p className="m-0 text-[17px] leading-relaxed text-ink-strong">
          We&apos;re sorry, but something went wrong on our end. The error is
          hidden from you — it&apos;s our job to fix it.
        </p>

        <div className="flex flex-col gap-3">
          <button
            onClick={reset}
            className="rounded-control bg-accent px-5 py-4 font-semibold text-accent-ink transition-colors hover:bg-accent-deep"
          >
            Try again
          </button>

          <p className="m-0 text-[13px] leading-relaxed text-ink-faint">
            Please refresh this page or try later. We&apos;ll be back up shortly.
          </p>
        </div>

        {["Something went wrong", "500 Server Error"].map((title) => (
          <div key={title} className="mt-1 hidden rounded-panel border border-line p-3">
            <Chip>{title}</Chip>
          </div>
        ))}
      </div>
    </div>
  );
}
