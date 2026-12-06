"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/**
 * Custom collapsible card — replaces the native <details>/<summary> used
 * for each finding's retrieved evidence, so the disclosure control is
 * built in the site's own design (card surface + rotating lucide chevron)
 * instead of the browser's default disclosure marker.
 * Open state matches the old details styling: white card + soft shadow;
 * closed state keeps the grey resting surface.
 */
export default function EvidenceDisclosure({
  title,
  defaultOpen = false,
  children,
}: {
  title: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <div
      className={`rounded-2xl border border-[#E5E7EB] p-4 dark:border-[#26334E] transition ${
        open ? "bg-white shadow-[0_10px_28px_-18px_rgba(17,24,39,0.25)] dark:bg-[#14213D]" : "bg-[#F9FAFB] dark:bg-[#1A2A47]"
      }`}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-3 text-left text-sm font-bold text-[#111827] dark:text-[#F3F4F6]"
      >
        <span>{title}</span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-[#F97316] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && <div id={panelId}>{children}</div>}
    </div>
  );
}
