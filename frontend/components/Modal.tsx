"use client";

import { useEffect, type ReactNode } from "react";
import { useScrollLock } from "@/lib/useScrollLock";

export default function Modal({
  open,
  onClose,
  label,
  children,
  panelClassName,
}: {
  open: boolean;
  onClose: () => void;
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
