import type { AnalyzeResult } from "./api";

let lastFile: File | null = null;
export function setLastFile(file: File | null) {
  lastFile = file;
}
export function getLastFile(): File | null {
  return lastFile;
}

const LAST_RESULT_KEY = "medvision-last-result-v1";
export type LastResult = { fileName: string; createdAt: string; result: AnalyzeResult };

export function stashLastResult(entry: LastResult) {
  try {
    sessionStorage.setItem(LAST_RESULT_KEY, JSON.stringify(entry));
  } catch {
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
