"use client";
import { useEffect, useRef, useState } from "react";
import { Crosshair } from "lucide-react";
import { api, humanize } from "@/lib/api";

/**
 * X-ray viewer with Grad-CAM overlay — behaviour adapted from the
 * original MedVision frontend: fetches POST /api/v1/gradcam?label=
 * for the selected class and toggles between heatmap and original.
 */
export default function Viewer({ file, previewUrl, label }: { file: File; previewUrl: string; label: string }) {
  const [heatUrl, setHeatUrl] = useState<string | null>(null);
  const [mode, setMode] = useState<"original" | "heatmap">("heatmap");
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState("");
  const lastUrl = useRef<string | null>(null);

  useEffect(() => {
    if (!label) return;
    const ctrl = new AbortController();
    setState("loading");
    setError("");
    api
      .gradcam(file, label, ctrl.signal)
      .then((url) => {
        if (lastUrl.current) URL.revokeObjectURL(lastUrl.current);
        lastUrl.current = url;
        setHeatUrl(url);
        setState("idle");
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return;
        setHeatUrl(null);
        setError(e.message);
        setState("error");
      });
    return () => ctrl.abort();
  }, [file, label]);

  useEffect(
    () => () => {
      if (lastUrl.current) URL.revokeObjectURL(lastUrl.current);
    },
    []
  );

  const showHeat = mode === "heatmap" && heatUrl;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[#E5E7EB] bg-[#F9FAFB] p-1 dark:border-[#26334E] dark:bg-[#14213D] text-sm font-semibold shadow-[inset_0_1px_2px_rgba(17,24,39,0.05)]">
          {(["heatmap", "original"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={`min-h-[36px] rounded-full px-4 py-1.5 capitalize transition ${mode === m ? "bg-[#0F1E33] text-white shadow" : "text-[#6B7280] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F3F4F6]"}`}
            >
              {m === "heatmap" ? "Grad-CAM" : "Original"}
            </button>
          ))}
        </div>
        <span className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
          Target: <b className="text-[#111827] dark:text-[#F3F4F6]">{humanize(label)}</b>
        </span>
      </div>
      <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-[20px] bg-[#05070A] shadow-[0_24px_50px_-24px_rgba(15,30,51,0.65)] ring-1 ring-black/60">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={showHeat ? heatUrl! : previewUrl} alt="Chest X-ray" className="h-full w-full object-contain" />
        {/* Glass target chip over the imagery (V12 accent, information first) */}
        <span className="glass-chip pill pointer-events-none absolute bottom-3 left-3 text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
          <Crosshair size={14} className="text-[#F97316]" />
          {showHeat ? "Grad-CAM · " : "Original · "}
          {humanize(label)}
        </span>
        {state === "loading" && mode === "heatmap" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/55 text-sm font-semibold text-white">
            Generating heatmap…
          </div>
        )}
      </div>
      {state === "error" && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
          Heatmap unavailable: {error}
        </p>
      )}
      <p className="mt-3 text-xs leading-relaxed text-[#6B7280] dark:text-[#94A3B8]">
        Grad-CAM shows where the model looked for this class. It is an explanation of the model, not a verified location of disease.
      </p>
    </div>
  );
}
