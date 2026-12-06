/**
 * Shared helpers for analysis results.
 *
 * History itself now lives server-side (MongoDB, see lib/api.ts history
 * endpoints) — this module only keeps the in-session File handle (so
 * Grad-CAM can re-send the just-analyzed image) and small pure helpers
 * derived from a real AnalyzeResult.
 */
import type { AnalyzeResult } from "./api";

let lastFile: File | null = null;
/** Keeps the just-analyzed File in memory so Grad-CAM works in-session. */
export function setLastFile(file: File | null) {
  lastFile = file;
}
export function getLastFile(): File | null {
  return lastFile;
}

const LAST_RESULT_KEY = "medvision-last-result-v1";
export type LastResult = { fileName: string; createdAt: string; result: AnalyzeResult };

/** Fallback copy of the most recent analysis (used only if the server-side
 *  history save was unavailable and returned no analysis_id). */
export function stashLastResult(entry: LastResult) {
  try {
    sessionStorage.setItem(LAST_RESULT_KEY, JSON.stringify(entry));
  } catch {
    /* ignore */
  }
}
export function loadLastResult(): LastResult | null {
  try {
    const raw = sessionStorage.getItem(LAST_RESULT_KEY);
    return raw ? (JSON.parse(raw) as LastResult) : null;
  } catch {
    return null;
  }
}

/** Verdict helpers derived from the REAL predictions in a result. */
export function topPrediction(result: AnalyzeResult) {
  return result.predictions[0] ?? null;
}
export function flaggedPredictions(result: AnalyzeResult) {
  return result.predictions.filter((p) => p.flagged);
}
export function isAbnormal(result: AnalyzeResult): boolean {
  return flaggedPredictions(result).length > 0;
}

export function formatDisplayDate(iso: string): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const time = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
  return `${date} • ${time}`;
}

export function formatMemberSince(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
