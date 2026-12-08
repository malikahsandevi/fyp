"use client";
import { useCallback, useEffect, useState } from "react";
import { BookOpenText, Cpu, Eye, EyeOff } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BrandSpinner from "@/components/BrandSpinner";
import { api, type ModelInfo, type ModelVersion } from "@/lib/api";

/**
 * Models & Knowledge page — functionality from the original MedVision
 * frontend (model registry activate/reload, knowledge re-index),
 * restyled to the new design with top navigation.
 */
export default function ModelsPage() {
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [versions, setVersions] = useState<ModelVersion[]>([]);
  const [registry, setRegistry] = useState("");
  const [kb, setKb] = useState<{ chunks: number; documents: number; embedder: string | null } | null>(null);
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [i, l, k] = await Promise.all([api.modelInfo(), api.listModels(), api.knowledge()]);
      setInfo(i);
      setVersions(l.versions);
      setRegistry(l.registry_dir);
      setKb(k);
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  async function act(key: string, fn: () => Promise<unknown>, okText: string) {
    setBusy(key);
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, text: okText });
      await refresh();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy("");
    }
  }

  const btn =
    "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border-[1.5px] border-[#F97316] bg-white px-5 py-2 text-sm font-bold text-[#111827] dark:text-[#F3F4F6] transition hover:bg-[#FFF7ED] dark:bg-transparent dark:hover:bg-[#F97316]/10 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFBF4] to-white dark:from-[#0B1220] dark:to-[#0B1220]">
      <Header />
      <main className="mx-auto max-w-7xl space-y-6 px-5 py-10 lg:px-8">
        <section className="card p-7 sm:p-8">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] text-[#F97316] ring-1 ring-[#FFEDD5] dark:from-[#F97316]/15 dark:to-[#F97316]/5 dark:ring-[#F97316]/25">
              <Cpu size={27} />
            </span>
            <div>
              <h1 className="text-[32px] font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">Models &amp; Knowledge</h1>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#6B7280] dark:text-[#94A3B8]">
                Models live in the registry folder outside the backend code. Add a new version folder, then
                activate it here without restarting.
              </p>
            </div>
          </div>
          {info && (
            <dl className="mt-7 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              {[
                { dt: "Active version", dd: info.model_version },
                { dt: "Architecture", dd: info.architecture },
                { dt: "Classes", dd: String(info.num_classes) },
                { dt: "Device / Grad-CAM", dd: `${info.device} / ${info.gradcam_supported ? "yes" : "no"}` },
              ].map(({ dt, dd }) => (
                <div key={dt} className="rounded-2xl bg-[#F9FAFB] p-4 ring-1 ring-[#E5E7EB] dark:bg-[#1A2A47] dark:ring-[#26334E]">
                  <dt className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#6B7280] dark:text-[#94A3B8]">
                    {dt === "Active version" && <span className="pulse-dot h-2 w-2 rounded-full bg-green-500" aria-hidden="true" />}
                    {dt}
                  </dt>
                  <dd className="mt-1.5 text-base font-extrabold text-[#111827] dark:text-[#F3F4F6]">{dd}</dd>
                </div>
              ))}
            </dl>
          )}
          <label htmlFor="admin-token" className="mt-6 block text-xs font-bold text-[#6B7280] dark:text-[#94A3B8]">
            Admin token (only if the backend sets ADMIN_TOKEN)
          </label>
          <div className="relative mt-1.5 max-w-xs">
            <input
              id="admin-token"
              type={showToken ? "text" : "password"}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 pr-11 dark:border-[#26334E] dark:bg-[#1A2A47] dark:text-[#F3F4F6] py-2 text-sm outline-none transition focus:border-[#F97316]"
            />
            <button
              type="button"
              onClick={() => setShowToken((s) => !s)}
              aria-label={showToken ? "Hide admin token" : "Show admin token"}
              aria-pressed={showToken}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#9CA3AF] transition hover:text-[#EA580C] dark:text-[#71809C] dark:hover:text-[#FB923C]"
            >
              {showToken ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {msg && (
            <p role="status" className={`mt-4 rounded-xl px-4 py-3 text-sm font-semibold ring-1 ${msg.ok ? "bg-green-50 text-green-700 ring-green-200 dark:bg-green-500/10 dark:text-green-300 dark:ring-green-500/30" : "bg-red-50 text-red-600 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30"}`}>
              {msg.text}
            </p>
          )}
        </section>

        <section className="card p-7 sm:p-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="eyebrow">Registry Versions</h2>
            <button
              className={btn}
              disabled={!!busy}
              onClick={() => act("reload", () => api.reloadModel(token || undefined), "Active model reloaded from disk.")}
            >
              {busy === "reload" && <BrandSpinner size={15} />}
              {busy === "reload" ? "Reloading…" : "Reload active"}
            </button>
          </div>
          <p className="mb-3 break-all text-xs text-[#9CA3AF] dark:text-[#71809C]">{registry}</p>
          <ul className="divide-y divide-[#E5E7EB] dark:divide-[#26334E]">
            {versions.map((v) => (
              <li key={v.version} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-extrabold text-[#111827] dark:text-[#F3F4F6]">{v.version}</span>
                  <span className="text-sm text-[#6B7280] dark:text-[#94A3B8]">
                    {v.architecture ?? "unknown arch"}
                    {v.description ? ` · ${v.description}` : ""}
                  </span>
                  {v.active && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-xs font-bold text-[#EA580C] ring-1 ring-[#FFEDD5] dark:bg-[#F97316]/10 dark:text-[#FB923C] dark:ring-[#F97316]/25">
                      <span className="h-1.5 w-1.5 rounded-full bg-green-500" aria-hidden="true" /> active
                    </span>
                  )}
                  {v.loaded && !v.active && (
                    <span className="rounded-full bg-[#F9FAFB] px-2.5 py-0.5 text-xs font-bold text-[#6B7280] dark:text-[#94A3B8] ring-1 ring-[#E5E7EB] dark:bg-white/5 dark:ring-[#26334E]">loaded</span>
                  )}
                </div>
                <button
                  className={btn}
                  disabled={!!busy || v.active}
                  onClick={() => act(v.version, () => api.activate(v.version, token || undefined), `Switched to ${v.version}.`)}
                >
                  {busy === v.version && <BrandSpinner size={15} />}
                  {busy === v.version ? "Loading…" : "Activate"}
                </button>
              </li>
            ))}
            {versions.length === 0 && <li className="py-4 text-sm text-[#6B7280] dark:text-[#94A3B8]">No versions found.</li>}
          </ul>
        </section>

        <section className="card flex flex-wrap items-center justify-between gap-5 p-7 sm:p-8">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] text-[#F97316] ring-1 ring-[#FFEDD5] dark:from-[#F97316]/15 dark:to-[#F97316]/5 dark:ring-[#F97316]/25">
              <BookOpenText size={23} />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#111827] dark:text-[#F3F4F6]">Knowledge Base</h2>
              {kb ? (
                <p className="mt-0.5 text-sm text-[#6B7280] dark:text-[#94A3B8]">
                  {kb.documents} documents · {kb.chunks} chunks · embedder: {kb.embedder}
                </p>
              ) : (
                <p className="mt-0.5 text-sm text-[#6B7280] dark:text-[#94A3B8]">Loading knowledge base stats…</p>
              )}
            </div>
          </div>
          <button
            className={btn}
            disabled={!!busy}
            onClick={() => act("kb", () => api.reloadKnowledge(token || undefined), "Knowledge base re-indexed.")}
          >
            {busy === "kb" && <BrandSpinner size={15} />}
            {busy === "kb" ? "Indexing…" : "Re-index"}
          </button>
        </section>
      </main>
      <Footer />
    </div>
  );
}
