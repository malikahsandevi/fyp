"use client";

import { useEffect, useState } from "react";
import Logo from "./Logo";
import { ScrollLock } from "@/lib/useScrollLock";

const SHOW_DELAY_MS = 600;

export default function BrandLoader() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setShow(true), SHOW_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  if (!show) return null;

  return (
    <div
      className="brand-loader-in fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FFF9F3] dark:bg-[#0B1526]"
      role="status"
      aria-label="Loading MedVision AI"
    >
      <ScrollLock />
      <div className="brand-logo-pulse">
        <Logo size={96} animated />
      </div>
      <p className="mt-6 text-[26px] font-extrabold tracking-tight text-[#0F1E33] dark:text-white">
        Med Vision <span className="text-[#F97316]">AI</span>
      </p>
      <div
        className="mt-7 h-1 w-44 overflow-hidden rounded-full bg-[#FFEDD5] dark:bg-white/10"
        aria-hidden="true"
      >
        <div className="brand-bar-fill h-full w-1/3 rounded-full bg-[#F97316]" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
