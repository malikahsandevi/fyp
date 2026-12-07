"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, CloudUpload, Download, Eye, History, Loader2, Trash2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CustomSelect from "@/components/CustomSelect";
import Reveal from "@/components/Reveal";
import XrayVisual from "@/components/XrayVisual";
import { api, humanize, type HistorySummary } from "@/lib/api";
import { getToken, loginRedirect } from "@/lib/auth";
import { formatDisplayDate } from "@/lib/utils";
import { downloadReport } from "@/lib/report";

type Filter = "All Results" | "Normal" | "Abnormal";
const PAGE_SIZE = 8;

/** Row thumbnail: the X-ray the user actually uploaded for this analysis
 *  (served by the backend from the stored record image). Records saved
 *  before image persistence have none — those keep the placeholder. */
function HistoryThumb({ id, fileName }: { id: string; fileName: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    let url: string | null = null;
    api.historyThumbnail(id).then((u) => {
      if (!alive) {
        if (u) URL.revokeObjectURL(u);
        return;
      }
      url = u;
      setSrc(u);
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  if (!src) return <XrayVisual small className="h-[86px] w-[104px] shrink-0 rounded-2xl" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={`Chest X-ray uploaded for ${fileName}`}
      className="h-[86px] w-[104px] shrink-0 rounded-2xl object-cover ring-1 ring-[#E5E7EB] dark:ring-[#26334E]"
    />
  );
}

export default function HistoryPage() {
  const router = useRouter();
  const [records, setRecords] = useState<HistorySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("All Results");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.replace(loginRedirect());
      return;
    }
    (async () => {
      try {
        const res = await api.historyList(200, 0);
        setRecords(res.items);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load your history.");
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  useEffect(() => {
    setPage(1);
  }, [filter]);

  const visible = useMemo(
    () => (filter === "All Results" ? records : records.filter((r) => r.verdict === filter)),
    [records, filter]
  );
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const pageItems = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function handleDelete(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await api.historyDelete(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDownload(r: HistorySummary) {
    setBusyId(r.id);
    setError(null);
    try {
      const full = await api.historyGet(r.id);
      await downloadReport({
        fileName: full.file_name,
        createdAt: full.created_at,
        result: full.result,
        analysisId: full.id,
        images: full.images ?? null,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Download failed. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFBF4] to-white dark:from-[#0B1220] dark:to-[#0B1220]">
      <Header />
      <main className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] text-[#F97316] ring-1 ring-[#FFEDD5] dark:from-[#F97316]/15 dark:to-[#F97316]/5 dark:ring-[#F97316]/25">
              <History size={27} />
            </span>
            <div>
              <h1 className="text-[32px] font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">My History</h1>
              <p className="text-sm text-[#6B7280] dark:text-[#94A3B8]">Your past analysis reports — saved to your account by the MedVision AI backend</p>
            </div>
          </div>
          <CustomSelect
            value={filter}
            options={["All Results", "Normal", "Abnormal"] as const}
            onChange={setFilter}
            ariaLabel="Filter results"
            className="w-[176px] shrink-0"
          />
        </div>

        {error && (
          <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">
            {error}
          </p>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-32">
            <Loader2 className="animate-spin text-[#F97316]" size={32} />
          </div>
        ) : (
          <>
            <div className="mt-9 space-y-5">
              {pageItems.map((r, idx) => {
                const abnormal = r.verdict === "Abnormal";
                const top = r.top_prediction;
                return (
                  <Reveal key={r.id} delay={Math.min(idx * 0.06, 0.3)} className="card card-hover flex flex-wrap items-center gap-5 p-5 sm:p-6">
                    <HistoryThumb id={r.id} fileName={r.file_name} />
                    <div className="min-w-[190px]">
                      <p className="font-extrabold text-[#111827] dark:text-[#F3F4F6]">{r.file_name}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#6B7280] dark:text-[#94A3B8]">
                        <CalendarDays size={13} /> {formatDisplayDate(r.created_at)}
                      </p>
                      <p className="mt-0.5 text-xs text-[#9CA3AF] dark:text-[#71809C]">Model version · {r.model_version ?? "—"}</p>
                    </div>
                    <span className={`rounded-full px-4 py-1.5 text-sm font-bold ring-1 ${abnormal ? "bg-red-50 text-red-600 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30" : "bg-green-50 text-green-700 ring-green-200 dark:bg-green-500/10 dark:text-green-300 dark:ring-green-500/30"}`}>
                      {r.verdict}
                    </span>
                    <div className="border-l border-[#E5E7EB] pl-5 dark:border-[#26334E]">
                      <p className="text-[22px] font-black leading-none text-[#111827] dark:text-[#F3F4F6]">{top ? (top.score * 100).toFixed(1) : "0.0"}%</p>
                      <p className="mt-1.5 text-xs text-[#6B7280] dark:text-[#94A3B8]">Top Score{top ? ` · ${humanize(top.label)}` : ""}</p>
                    </div>
                    <div className="ml-auto flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => router.push(`/result?id=${encodeURIComponent(r.id)}`)}
                        className="flex min-h-[44px] items-center gap-2 rounded-full border-[1.5px] border-[#F97316] bg-white px-5 py-2.5 text-sm font-bold text-[#111827] dark:text-[#F3F4F6] transition hover:bg-[#FFF7ED] dark:bg-transparent dark:hover:bg-[#F97316]/10"
                      >
                        <Eye size={16} className="text-[#F97316]" /> View Result
                      </button>
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => void handleDownload(r)}
                        className="flex min-h-[44px] items-center gap-2 rounded-full border-[1.5px] border-[#E5E7EB] bg-white px-5 dark:border-[#26334E] dark:bg-transparent py-2.5 text-sm font-bold text-[#374151] dark:text-[#CBD3E1] transition hover:border-[#F97316] hover:bg-[#FFF7ED] disabled:opacity-60 dark:hover:bg-[#F97316]/10"
                      >
                        <Download size={16} className="text-[#F97316]" /> Download
                      </button>
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => void handleDelete(r.id)}
                        aria-label={`Delete analysis of ${r.file_name}`}
                        className="flex min-h-[44px] items-center gap-2 rounded-full border-[1.5px] border-[#E5E7EB] bg-white px-4 dark:border-[#26334E] dark:bg-transparent py-2.5 text-sm font-bold text-[#374151] dark:text-[#CBD3E1] transition hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-300 disabled:opacity-60"
                      >
                        <Trash2 size={16} /> Delete
                      </button>
                    </div>
                  </Reveal>
                );
              })}
              {visible.length === 0 && (
                <div className="card p-12 text-center">
                  <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF7ED] text-[#F97316] ring-1 ring-[#FFEDD5] dark:bg-[#F97316]/10 dark:ring-[#F97316]/25">
                    <History size={28} />
                  </span>
                  <p className="mx-auto mt-5 max-w-md text-[15px] leading-relaxed text-[#374151] dark:text-[#CBD3E1]">
                    {records.length === 0
                      ? "No analyses yet — your history is empty. Upload a chest X-ray and your real results will appear here."
                      : `No ${filter.toLowerCase()} results yet.`}
                  </p>
                  {records.length === 0 && (
                    <Link href="/#analyze" className="btn-primary mt-6">
                      <CloudUpload size={16} /> Upload X-Ray
                    </Link>
                  )}
                </div>
              )}
            </div>

            {visible.length > PAGE_SIZE && (
              <div className="mt-10 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#374151] dark:text-[#CBD3E1] transition hover:border-[#F97316] dark:border-[#26334E] dark:bg-[#14213D] disabled:opacity-40"
                >
                  <ChevronLeft size={17} />
                </button>
                {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPage(n)}
                    aria-current={n === page ? "page" : undefined}
                    className={`flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold transition ${
                      n === page
                        ? "bg-[#F97316] text-white shadow-[0_10px_22px_-10px_rgba(249,115,22,0.9)]"
                        : "border border-[#E5E7EB] bg-white text-[#374151] dark:text-[#CBD3E1] hover:border-[#F97316] dark:border-[#26334E] dark:bg-[#14213D]"
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={page >= pageCount}
                  onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#374151] dark:text-[#CBD3E1] transition hover:border-[#F97316] dark:border-[#26334E] dark:bg-[#14213D] disabled:opacity-40"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            )}
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
