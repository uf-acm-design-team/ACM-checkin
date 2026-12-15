"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Eyebrow, Chip } from "@/components/ui/primitives";

/** The custom 404 for a mistyped or invalid club slug. */
export default function OrgNotFound() {
  const params = useParams<{ orgSlug?: string }>();
  const slug = params?.orgSlug ?? "";

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-var(--org-nav-h))] w-full max-w-2xl items-center justify-center bg-canvas px-6 py-10 text-ink">
      <div className="flex flex-col gap-5">
        <Eyebrow tone="bad">Club not found</Eyebrow>

        <p className="m-0 text-[38px] font-bold tracking-[-0.02em]">
          404
        </p>

        <p className="m-0 text-[17px] leading-relaxed text-ink-strong wrap-break-word">
          We couldn&apos;t find the club{" "}
          <span className="font-semibold text-ink">{slug}</span>. It may have been
          removed, renamed, or never existed.
        </p>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/"
            className="rounded-control bg-accent px-5 py-4 font-semibold text-accent-ink transition-colors hover:bg-accent-deep"
          >
            Go to home
          </Link>

          <Link
            href="/dashboard"
            className="rounded-card border border-line bg-surface px-4 py-3 text-sm font-semibold text-ink-muted transition-colors hover:bg-surface-sunken"
          >
            Go to dashboard
          </Link>
        </div>

        <p className="m-0 text-[13px] leading-relaxed text-ink-faint">
          Make sure you have the correct club name/slug. Double-check with a
          member or scan the QR code on your poster instead of typing the URL.
        </p>

        {["Not found", "404 Club"].map((title) => (
          <div key={title} className="mt-1 hidden rounded-panel border border-line p-3">
            <Chip>{title}</Chip>
          </div>
        ))}
      </div>
    </div>
  );
}
