import React from "react";

export function Field({
  label,
  optional,
  small,
  children,
}: {
  label: string;
  optional?: boolean;
  small?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        className={`mb-1.5 block font-bold text-ink-muted ${
          small ? "text-[11px]" : "text-xs"
        }`}
      >
        {label}
        {optional && <span className="font-medium"> (optional)</span>}
      </label>
      {children}
    </div>
  );
}
