import { AlertTriangle, BookOpenText, FileText } from "lucide-react";
import EvidenceDisclosure from "./EvidenceDisclosure";
import { humanize, type AnalyzeResult } from "@/lib/api";

/**
 * Generated report + retrieved evidence — content and behaviour adapted
 * from the original MedVision frontend's ReportPanel, restyled.
 * The report text is rendered exactly as the backend returns it.
 */
export default function ReportPanel({ result }: { result: AnalyzeResult }) {
  const { report, findings } = result;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#F97316] ring-1 ring-[#FFEDD5] dark:bg-[#F97316]/10 dark:ring-[#F97316]/25">
          <FileText size={19} />
        </span>
        <h3 className="text-xl font-extrabold text-[#111827] dark:text-[#F3F4F6]">Generated Report</h3>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-[#FFEDD5] bg-gradient-to-br from-[#FFF7ED] to-[#FFF3E8] p-4 text-sm font-semibold leading-relaxed text-[#C2410C] dark:border-[#F97316]/30 dark:from-[#F97316]/15 dark:to-[#F97316]/5 dark:text-[#FB923C]">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" />
        {report.banner}
      </div>

      <div>
        <h4 className="eyebrow mb-2">Preliminary Report</h4>
        <p className="whitespace-pre-line text-[15px] leading-[1.75] text-[#374151] dark:text-[#CBD3E1]">{report.text}</p>
        <p className="mt-3 inline-flex rounded-full bg-[#F9FAFB] px-3 py-1 text-xs font-semibold text-[#6B7280] dark:text-[#94A3B8] ring-1 ring-[#E5E7EB] dark:bg-white/5 dark:ring-[#26334E]">
          Generator: {report.provider}
        </p>
      </div>

      {report.manual_review_required && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10 px-4 py-3 text-sm font-bold text-red-700 dark:text-red-300">
          Manual clinical evaluation required.
        </div>
      )}

      {report.notes.length > 0 && (
        <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-[#6B7280] dark:text-[#94A3B8]">
          {report.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}

      {findings.length > 0 && (
        <div>
          <h4 className="eyebrow mb-3">
            <BookOpenText size={14} /> Retrieved Evidence
          </h4>
          <div className="space-y-3">
            {findings.map((f) => (
              <EvidenceDisclosure
                key={f.label}
                defaultOpen={findings.length === 1}
                title={
                  <>
                    {humanize(f.label)}{" "}
                    <span className="font-medium text-[#6B7280] dark:text-[#94A3B8]">
                      · {f.contexts.length} source{f.contexts.length === 1 ? "" : "s"}
                    </span>
                  </>
                }
              >
                {f.contexts.length === 0 && (
                  <p className="mt-2 text-xs leading-relaxed text-[#6B7280] dark:text-[#94A3B8]">
                    Nothing above the similarity threshold ({result.retrieval.min_score}).
                  </p>
                )}
                {f.contexts.map((c) => (
                  <div key={c.doc_id} className="mt-3 border-t border-[#E5E7EB] pt-3 dark:border-[#26334E]">
                    <div className="flex flex-wrap justify-between gap-2 text-xs text-[#6B7280] dark:text-[#94A3B8]">
                      <span className="font-bold text-[#374151] dark:text-[#CBD3E1]">{c.title}</span>
                      <span className="rounded-full bg-[#FFF7ED] px-2 py-0.5 font-bold text-[#EA580C] dark:bg-[#F97316]/10 dark:text-[#FB923C]">
                        similarity {c.score.toFixed(2)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-[1.7] text-[#374151] dark:text-[#CBD3E1]">{c.text}</p>
                    <p className="mt-1 text-[11px] text-[#9CA3AF] dark:text-[#71809C]">Source: {c.source}</p>
                  </div>
                ))}
              </EvidenceDisclosure>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
