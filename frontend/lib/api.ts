/**
 * API client for the REAL MedVision AI FastAPI backend.
 * Adapted from the original MedVision frontend (same request/response
 * contracts) — every value shown in the UI comes from this backend.
 *
 * Backend base URL: NEXT_PUBLIC_API_URL (default http://localhost:8000).
 */
import { clearSession, getToken, type AuthUser } from "./auth";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export type { AuthUser };

export type Prediction = { label: string; score: number; threshold: number; flagged: boolean };
export type Context = { doc_id: string; title: string; source: string; text: string; score: number };
export type Finding = Prediction & { contexts: Context[]; grounded: boolean };
export type Report = {
  provider: string;
  text: string;
  sections: { label: string; text: string; citations: string[] }[];
  manual_review_required: boolean;
  notes: string[];
  banner: string;
};
export type AnalyzeResult = {
  schema_version: string;
  model_version: string;
  architecture: string;
  input: { original_size_wh: number[]; processed_size_hw: number[] };
  predictions: Prediction[];
  findings: Finding[];
  report: Report;
  retrieval: { min_score: number; top_k: number; chunks: number; documents: number; embedder: string | null };
  disclaimer: string;
  /** Server-side history record id (null only if the DB save was unavailable). */
  analysis_id: string | null;
};
export type AuthResponse = { access_token: string; token_type: string; user: AuthUser };
export type HistorySummary = {
  id: string;
  file_name: string;
  image: { width?: number; height?: number; format?: string };
  model_version: string | null;
  created_at: string;
  top_prediction: Prediction | null;
  flagged_count: number;
  verdict: "Normal" | "Abnormal";
};
/** Images persisted with a history record (base64, no data-URI prefix):
 *  original = JPEG (≤1024 px), gradcam = PNG for the top finding.
 *  Either can be null; records saved before image persistence have
 *  `images: null`. Only the detail endpoint returns them. */
export type StoredImages = { original: string | null; gradcam: string | null };
export type HistoryRecord = HistorySummary & { result: AnalyzeResult; images?: StoredImages | null };
export type HistoryList = { items: HistorySummary[]; total: number; limit: number; offset: number };
export type HistoryStats = { total_scans: number; last_activity: string | null };
export type ModelInfo = {
  model_version: string;
  architecture: string;
  num_classes: number;
  class_names: string[];
  input_size: number[];
  threshold: number;
  device: string;
  gradcam_supported: boolean;
};
export type ModelVersion = { version: string; architecture: string | null; description: string; active: boolean; loaded: boolean };

async function errorFrom(res: Response): Promise<Error> {
  let detail = `${res.status} ${res.statusText}`;
  try {
    const body = await res.json();
    if (body?.detail) detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
  } catch {}
  return new Error(detail);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { ...((init?.headers as Record<string, string>) ?? {}) };
  if (token && !path.startsWith("/api/v1/auth/login") && !path.startsWith("/api/v1/auth/register")) {
    headers.Authorization = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { cache: "no-store", ...init, headers });
  } catch {
    throw new Error(`Cannot reach backend at ${API_URL}. Is it running?`);
  }
  if (res.status === 401 && token && (path.startsWith("/api/v1/history") || path.startsWith("/api/v1/auth/me"))) {
    clearSession(); // stale/expired token — the page guards will route to /login
  }
  if (!res.ok) throw await errorFrom(res);
  return res.json();
}

function jsonBody(body: unknown): RequestInit {
  return { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

function form(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  return fd;
}

export const api = {
  analyze: (file: File) => request<AnalyzeResult>("/api/v1/analyze", { method: "POST", body: form(file) }),
  register: (name: string, email: string, password: string) =>
    request<AuthResponse>("/api/v1/auth/register", { method: "POST", ...jsonBody({ name, email, password }) }),
  login: (email: string, password: string) =>
    request<AuthResponse>("/api/v1/auth/login", { method: "POST", ...jsonBody({ email, password }) }),
  me: () => request<AuthUser>("/api/v1/auth/me"),
  updateProfile: (name: string, email: string, currentPw: string) =>
    request<AuthUser>("/api/v1/auth/me", {
      method: "PATCH",
      ...jsonBody({ name, email, current_password: currentPw }),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ changed: boolean }>("/api/v1/auth/change-password", {
      method: "POST",
      ...jsonBody({ current_password: currentPassword, new_password: newPassword }),
    }),
  historyList: (limit = 200, offset = 0) => request<HistoryList>(`/api/v1/history?limit=${limit}&offset=${offset}`),
  historyGet: (id: string) => request<HistoryRecord>(`/api/v1/history/${encodeURIComponent(id)}`),
  historyDelete: (id: string) => request<{ deleted: boolean; id: string }>(`/api/v1/history/${encodeURIComponent(id)}`, { method: "DELETE" }),
  historyStats: () => request<HistoryStats>("/api/v1/history/stats"),
  /** The originally uploaded X-ray for a history row, as an object URL.
   *  Returns null when the record has no stored image (legacy records) —
   *  the UI then falls back to its placeholder visual. */
  async historyThumbnail(id: string): Promise<string | null> {
    const token = getToken();
    let res: Response;
    try {
      res = await fetch(`${API_URL}/api/v1/history/${encodeURIComponent(id)}/thumbnail`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: "no-store",
      });
    } catch {
      return null;
    }
    if (!res.ok) return null;
    return URL.createObjectURL(await res.blob());
  },
  modelInfo: () => request<ModelInfo>("/api/v1/model"),
  listModels: () => request<{ registry_dir: string; versions: ModelVersion[] }>("/api/v1/models"),
  knowledge: () => request<{ chunks: number; documents: number; embedder: string | null }>("/api/v1/knowledge"),
  activate: (version: string, token?: string) =>
    request<ModelInfo>("/api/v1/models/activate", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { "X-Admin-Token": token } : {}) },
      body: JSON.stringify({ version }),
    }),
  reloadModel: (token?: string) =>
    request<ModelInfo>("/api/v1/models/reload", { method: "POST", headers: token ? { "X-Admin-Token": token } : {} }),
  reloadKnowledge: (token?: string) =>
    request<{ chunks: number }>("/api/v1/knowledge/reload", { method: "POST", headers: token ? { "X-Admin-Token": token } : {} }),
  async gradcam(file: File, label: string, signal?: AbortSignal): Promise<string> {
    let res: Response;
    try {
      res = await fetch(`${API_URL}/api/v1/gradcam?label=${encodeURIComponent(label)}`, { method: "POST", body: form(file), signal });
    } catch (e) {
      if ((e as Error).name === "AbortError") throw e;
      throw new Error(`Cannot reach backend at ${API_URL}.`);
    }
    if (!res.ok) throw await errorFrom(res);
    return URL.createObjectURL(await res.blob());
  },
};

/** "Pleural_Thickening" -> "Pleural Thickening" */
export function humanize(label: string): string {
  return label.replace(/_/g, " ");
}
