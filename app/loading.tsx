"use client";

import React from "react";
import { Spinner, Eyebrow } from "@/components/ui/primitives";

/** A generic loading screen for slow routes (check-in, admin dashboard, stats). */
export default function Loading() {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-var(--org-nav-h))] w-full max-w-2xl items-center justify-center bg-canvas px-6 py-10 text-ink">
      <div className="flex flex-col gap-5">
        <Eyebrow>Something is loading</Eyebrow>

        <div className="flex items-center gap-4">
          <Spinner />

          <p className="m-0 text-[17px] font-semibold text-ink-strong">
            Please wait while we load your content
          </p>
        </div>

        {["Loading", "Something is loading"].map((title) => (
          <div key={title} className="mt-1 hidden rounded-panel border border-line p-3">
            <Eyebrow tone="neutral">{title}</Eyebrow>
          </div>
        ))}
      </div>
    </div>
  );
}
