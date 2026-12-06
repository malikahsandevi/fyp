"use client";

import { BarChart3, ChevronDown } from "lucide-react";
import { humanize, type Prediction } from "@/lib/api";

/**
 * All model scores as clickable bars — behaviour adapted from the
 * original MedVision frontend (tick = per-class decision threshold,
 * clicking a row retargets the Grad-CAM viewer).
 *
 * Split layout inside the result page's two-column card, at normal
 * column widths — two columns of 7 rows each in score order:
 * ScoreBarsPrimary sits in the right column under Key Findings
 * (header + toggle; top PREVIEW_COUNT rows when collapsed, top
 * SPLIT_COUNT rows when expanded); ScoreBarsOverflow sits in the
 * left column under the X-ray viewer and animates open with the
 * remaining rows when expanded — filling the space that used to sit
 * empty beside the long scores list.
 */
const PREVIEW_COUNT = 5;
const SPLIT_COUNT = 7;

function ScoreRow({
  p,
  isSel,
  onSelect,
  tabIndex,
}: {
  p: Prediction;
  isSel: boolean;
  onSelect: (label: string) => void;
  tabIndex?: number;
}) {
  return (
    <li>
      <button
        onClick={() => onSelect(p.label)}
        aria-pressed={isSel}
        tabIndex={tabIndex}
        className={`group w-full rounded-xl px-3 py-2 text-left transition ${
          isSel ? "bg-[#FFF7ED] ring-1 ring-[#FED7AA] dark:bg-[#F97316]/10 dark:ring-[#F97316]/30" : "hover:bg-[#F9FAFB] dark:hover:bg-white/5"
        }`}
      >
        <div className="flex items-baseline justify-between gap-2 text-[13px]">
          <span className={p.flagged ? "font-bold text-[#111827] dark:text-[#F3F4F6] dark:text-[#F3F4F6]" : "font-medium text-[#4B5563] dark:text-[#CBD3E1]"}>
            {humanize(p.label)}
            {p.flagged && (
              <span className="ml-1.5 rounded-full bg-red-100 px-1.5 py-px align-middle text-[10px] font-bold text-red-600">
                Flagged
              </span>
            )}
          </span>
          <span
            className={`tabular-nums ${p.flagged ? "font-extrabold text-red-500" : "font-bold text-[#374151] dark:text-[#CBD3E1]"}`}
          >
            {(p.score * 100).toFixed(1)}%
          </span>
        </div>
        <div className="relative mt-1.5 h-2 rounded-full bg-black/[0.06] dark:bg-white/10">
          <div
            className={`h-2 rounded-full transition-[width] duration-500 ${
              p.flagged
                ? "bg-gradient-to-r from-red-400 to-red-500"
                : "bg-gradient-to-r from-[#FB923C] to-[#F97316]"
            }`}
            style={{ width: `${Math.min(p.score, 1) * 100}%` }}
          />
          <div
            className="absolute -top-[3px] h-3.5 w-[2px] rounded bg-[#0F1E33]/70"
            style={{ left: `${p.threshold * 100}%` }}
            title={`threshold ${p.threshold}`}
          />
        </div>
      </button>
    </li>
  );
}

type SharedProps = {
  predictions: Prediction[];
  selected: string;
  onSelect: (label: string) => void;
  expanded: boolean;
  regionId: string;
};

export function ScoreBarsPrimary({
  predictions,
  selected,
  onSelect,
  expanded,
  onToggle,
  regionId,
}: SharedProps & { onToggle: () => void }) {
  const flaggedCount = predictions.filter((p) => p.flagged).length;
  const preview = predictions.slice(0, PREVIEW_COUNT);
  const extra = predictions.slice(PREVIEW_COUNT, SPLIT_COUNT);
  const collapsible = predictions.length > PREVIEW_COUNT;
  const extraId = `${regionId}-extra`;
  const controlIds = [
    ...(predictions.length > SPLIT_COUNT ? [regionId] : []),
    ...(extra.length > 0 ? [extraId] : []),
  ];
  const controls = controlIds.join(" ");

  const header = (
    <>
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F97316] text-white">
          <BarChart3 size={15} />
        </span>
        <span className="min-w-0">
          <span className="block text-base font-extrabold leading-tight text-[#111827] dark:text-[#F3F4F6]">Model Scores</span>
          <span className="block truncate text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">
            {predictions.length} findings · {flaggedCount} flagged
          </span>
        </span>
      </span>
      {collapsible && (
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF7ED] text-[#C2410C] ring-1 ring-[#FFEDD5] dark:bg-[#F97316]/10 dark:text-[#FB923C] dark:ring-[#F97316]/25 transition-transform duration-300 motion-reduce:transition-none ${
            expanded ? "rotate-180" : ""
          }`}
        >
          <ChevronDown size={17} />
        </span>
      )}
    </>
  );

  return (
    <section id="model-scores" aria-label="Model scores">
      {collapsible ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={controls}
          className="flex w-full items-center justify-between gap-3 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/60"
        >
          {header}
        </button>
      ) : (
        <div className="flex w-full items-center justify-between gap-3">{header}</div>
      )}

      <p className="mt-1.5 text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">Click a row to change the Grad-CAM target.</p>

      <ul className="mt-2 space-y-0.5">
        {preview.map((p) => (
          <ScoreRow key={p.label} p={p} isSel={selected === p.label} onSelect={onSelect} />
        ))}
      </ul>

      {extra.length > 0 && (
        <div
          id={extraId}
          aria-hidden={!expanded}
          className="grid transition-[grid-template-rows] duration-300 ease-in-out motion-reduce:transition-none"
          style={{ gridTemplateRows: expanded ? "1fr" : "0fr" }}
        >
          <div className="min-h-0 overflow-hidden">
            <ul className="space-y-0.5 pt-0.5">
              {extra.map((p) => (
                <ScoreRow
                  key={p.label}
                  p={p}
                  isSel={selected === p.label}
                  onSelect={onSelect}
                  tabIndex={expanded ? undefined : -1}
                />
              ))}
            </ul>
          </div>
        </div>
      )}

      {collapsible && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={controls}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#FED7AA] bg-[#FFF7ED]/60 py-2 text-[13px] font-bold text-[#C2410C] transition hover:bg-[#FFF7ED] dark:border-[#F97316]/30 dark:bg-[#F97316]/10 dark:text-[#FB923C] dark:hover:bg-[#F97316]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/60"
        >
          {expanded ? "Show fewer scores" : `Show all ${predictions.length} scores`}
          <ChevronDown
            size={15}
            className={`transition-transform duration-300 motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`}
          />
        </button>
      )}
    </section>
  );
}

export function ScoreBarsOverflow({ predictions, selected, onSelect, expanded, regionId }: SharedProps) {
  const rest = predictions.slice(SPLIT_COUNT);
  if (rest.length === 0) return null;

  return (
    <div
      id={regionId}
      aria-hidden={!expanded}
      className="grid transition-[grid-template-rows] duration-300 ease-in-out motion-reduce:transition-none"
      style={{ gridTemplateRows: expanded ? "1fr" : "0fr" }}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="pt-6">
          <p className="px-3 text-[11px] font-bold uppercase tracking-[0.08em] text-[#6B7280] dark:text-[#94A3B8]">
            Model scores · continued
          </p>
          <ul className="mt-1.5 space-y-0.5">
            {rest.map((p) => (
              <ScoreRow
                key={p.label}
                p={p}
                isSel={selected === p.label}
                onSelect={onSelect}
                tabIndex={expanded ? undefined : -1}
              />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
