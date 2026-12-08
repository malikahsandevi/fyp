"use client";

import { useEffect, type ReactNode } from "react";
import { useScrollLock } from "@/lib/useScrollLock";

/**
 * Shared modal wrapper — every popup in the app follows the same rule:
 * while a popup is open, the page behind it is NOT interactive and does
 * NOT scroll, and clicking outside the popup (on its backdrop) closes
 * it. Escape closes it too.
 *
 * How the rule is enforced:
 * - The backdrop is a fixed, full-viewport layer above the page, so
 *   every pointer event aimed at the page lands on it instead.
 * - useScrollLock freezes page scrolling for as long as the modal is
 *   open (reference-counted, so stacked modals stay locked until the
 *   last one closes).
 * - A click closes ONLY when it lands on the backdrop itself — clicks
 *   inside the panel never close it.
 * - The panel itself scrolls when its content overflows.
 */
export default function Modal({
  open,
  onClose,
  label,
  children,
  panelClassName,
}: {
  open: boolean;
  onClose: () => void;
  /** Accessible name for the dialog (aria-label). */
  label: string;
  children: ReactNode;
  panelClassName?: string;
}) {
  useScrollLock(open);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0B1220]/55 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`card max-h-full w-full overflow-y-auto p-7 ${panelClassName ?? "max-w-md"}`}
      >
        {children}
      </div>
    </div>
  );
}
