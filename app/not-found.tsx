"use client";

import React from "react";
import Link from "next/link";
import { Eyebrow, Chip } from "@/components/ui/primitives";

/** The root 404: a mistyped URL or navigation bug. */
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-var(--org-nav-h))] w-full max-w-2xl items-center justify-center bg-canvas px-6 py-10 text-ink">
      <div className="flex flex-col gap-5">
        <Eyebrow tone="bad">Page not found</Eyebrow>

        <p className="m-0 text-[38px] font-bold tracking-[-0.02em]">
          404
        </p>

        <p className="m-0 text-[17px] leading-relaxed text-ink-strong">
          We couldn&apos;t find the page you&apos;re looking for. It may have
          been removed, renamed, or never existed.
        </p>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/"
            className="rounded-control bg-accent px-5 py-4 font-semibold text-accent-ink transition-colors hover:bg-accent-deep"
          >
            Go to home
          </Link>

          <Link
            href="/[orgSlug]/checkin"
            className="rounded-card border border-line bg-surface px-4 py-3 text-sm font-semibold text-ink-muted transition-colors hover:bg-surface-sunken"
          >
            Try a club check-in
          </Link>
        </div>

        <p className="m-0 text-[13px] leading-relaxed text-ink-faint">
          If you entered this link by mistake, try checking the URL or scan a
          QR code instead. For questions, reach out to{" "}
          <Link href="/developer" className="text-accent underline underline-offset-4">
            developer tools
          </Link> .
        </p>

        {["Not found", "404 Page"].map((title) => (
          <div key={title} className="mt-1 hidden rounded-panel border border-line p-3">
            <Chip>{title}</Chip>
          </div>
        ))}
      </div>
    </div>
  );
}
