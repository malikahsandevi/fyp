"use client";

import type { CSSProperties } from "react";
import Logo from "./Logo";
import { humanize, type AnalyzeResult } from "@/lib/api";
import { flaggedPredictions } from "@/lib/utils";

/**
 * The printable MedVision report — a faithful React port of the approved
 * report template (see your_files/report-templates). Rendered off-screen at
 * A4 width (794 px @ 96 dpi) by lib/report.ts and rasterized into a PDF.
 * All styling is inline with hex colours on purpose: the document must be
 * fully self-contained (no stylesheet colours) when it is rasterized.
 *
 * Layout contract for the PDF packer: every top-level block carries
 * data-rpt-block so pages break between blocks, never through one.
 * The footer is NOT part of this component — jsPDF stamps it on every page.
 * The header block (the first block) IS part of this component; the packer
 * repeats that identical header at the top of pages 2+ (lib/report.ts
 * reserves room for it when packing those pages).
 */
export type ReportDocData = {
  reportId: string;
  dateLong: string;
  modelLabel: string;
  verdict: "Abnormal" | "Normal";
  topText: string | null;
  topPct: string | null;
  flaggedCount: number;
  totalCount: number;
  generatorLabel: string;
  generatorTag: string;
  userName: string;
  userEmail: string;
  fileName: string;
  studyDateLong: string;
  result: AnalyzeResult;
  /** Square-cropped data URLs prepared by lib/report.ts (null = not stored). */
  originalImg: string | null;
  gradcamImg: string | null;
  gradcamTarget: string | null;
  impression: string;
  aiNote: string;
};

const NAVY = "#14213d";
const ORANGE = "#F97316";
const RED = "#EA580C";
const BORDER = "#E5E7EB";
const MUTED = "#6B7280";
const FAINT = "#9CA3AF";

const sectionStyle: CSSProperties = {
  background: "#fff",
  border: `1px solid ${BORDER}`,
  borderRadius: 12,
  padding: "10px 20px 12px",
  marginTop: 10,
};

function SecHead({ num, title, tag }: { num: string; title: string; tag?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 8 }}>
      <div
        style={{
          width: 21, height: 21, borderRadius: 6, background: NAVY, color: "#fff",
          fontSize: 11, fontWeight: 800, textAlign: "center", lineHeight: "21px", flex: "none",
        }}
      >
        {num}
      </div>
      <div style={{ fontSize: 13.5, fontWeight: 800, color: NAVY }}>{title}</div>
      {tag && (
        <div
          style={{
            marginLeft: "auto", fontSize: 9.5, fontWeight: 700, letterSpacing: 0.6, color: "#C2410C",
            background: "#FFF7ED", border: "1px solid #FFEDD5", padding: "4px 9px", borderRadius: 6, lineHeight: 1.45,
            textTransform: "uppercase", whiteSpace: "nowrap",
          }}
        >
          {tag}
        </div>
      )}
    </div>
  );
}

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 9.5, textTransform: "uppercase", letterSpacing: 0.9, color: FAINT, fontWeight: 700, lineHeight: 1.45 }}>{k}</div>
      <div
        style={{
          // Long values (emails especially) wrap cleanly and shrink a step —
          // never a mid-string ellipsis cut (matches the template, whose
          // field values simply wrap).
          fontSize: v.length > 30 ? 11 : 12, fontWeight: 600, color: "#111827", marginTop: 2, paddingBottom: 5, lineHeight: 1.5,
          borderBottom: "1px solid #E5E7EB", overflowWrap: "break-word",
        }}
      >
        {v}
      </div>
    </div>
  );
}

/** Summary-strip chip — metrics copied from the approved template:
 *  padding 1.6mm/3.4mm, radius 2.4mm, value 10.6pt/800 lh 1.15 nowrap,
 *  with the value's tail (%, "of N") in the template's 9pt/700 small span.
 *  No overflow hidden / ellipsis: values always render in full. */
function Chip({ k, red, children }: { k: string; red?: boolean; children: React.ReactNode }) {
  return (
    <div style={{ flex: 1, background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 9, padding: "6px 13px", minWidth: 0 }}>
      <div style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 1, color: FAINT, fontWeight: 700 }}>{k}</div>
      <div style={{ fontSize: 14, fontWeight: 800, color: red ? RED : NAVY, marginTop: 3, lineHeight: 1.15, whiteSpace: "nowrap" }}>
        {children}
      </div>
    </div>
  );
}

function ChipSmall({ children }: { children: React.ReactNode }) {
  return <span style={{ fontSize: 12, fontWeight: 700 }}>{children}</span>;
}

function ImageFrame({ img, caption, missingText }: { img: string | null; caption: React.ReactNode; missingText: string }) {
  return (
    <div style={{ flex: 1, border: `1px solid ${BORDER}`, borderRadius: 10, overflow: "hidden", background: "#fff", minWidth: 0 }}>
      <div style={{ width: "100%", aspectRatio: "1 / 1", background: "#0b1220", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" style={{ width: "100%", height: "100%", display: "block" }} />
        ) : (
          <div style={{ color: "#9CA3AF", fontSize: 11.5, fontWeight: 600, textAlign: "center", padding: "0 18px", lineHeight: 1.55 }}>{missingText}</div>
        )}
      </div>
      <div style={{ padding: "6px 12px", fontSize: 11, fontWeight: 700, color: NAVY, background: "#F9FAFB", lineHeight: 1.5 }}>{caption}</div>
    </div>
  );
}

export default function ReportDocument({ data }: { data: ReportDocData }) {
  const r = data.result;
  const flagged = flaggedPredictions(r);
  const rest = r.predictions.filter((p) => !p.flagged);
  const half = Math.ceil(rest.length / 2);
  const restCols = [rest.slice(0, half), rest.slice(half)];
  const imagesMissing = !data.originalImg && !data.gradcamImg;

  return (
    <div
      style={{
        width: 794, background: "#F9FAFB", padding: "18px 30px 62px", color: "#111827",
        fontFamily: "'Inter', 'Noto Sans', Arial, sans-serif",
      }}
    >
      {/* HEADER — geometry and meta styling copied from the approved
          template: card padding 2.2mm/5mm, radius 3mm, the shared frontend
          Logo at 9mm, brand gap 3.2mm, name 13.5pt lh 1.05, meta 8.4pt lh 1.5
          reading dark navy throughout (labels semibold, values bold). */}
      <div
        data-rpt-block
        style={{
          background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 11, padding: "8px 19px",
          display: "flex", alignItems: "center", justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {/* The shared frontend logo (components/Logo) — one mark everywhere. */}
          <span style={{ display: "flex", flex: "none" }}>
            <Logo size={34} />
          </span>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: NAVY, lineHeight: 1.05 }}>
              Med Vision <span style={{ color: ORANGE }}>AI</span>
            </div>
            <div style={{ fontSize: 12, fontWeight: 600, color: MUTED, marginTop: 3 }}>Chest X-Ray Analysis Report</div>
          </div>
        </div>
        <div style={{ fontSize: 11, color: NAVY, lineHeight: 1.5, textAlign: "right" }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: NAVY }}>Report ID: {data.reportId}</div>
          <div>
            <span style={{ fontWeight: 600 }}>Date:</span> <b>{data.dateLong}</b>
          </div>
          <div>
            <span style={{ fontWeight: 600 }}>Model:</span> <b>{data.modelLabel}</b>
          </div>
        </div>
      </div>

      {/* SUMMARY STRIP */}
      <div data-rpt-block style={{ display: "flex", gap: 12, marginTop: 10 }}>
        <Chip k="Verdict" red={data.verdict === "Abnormal"}>
          {data.verdict}
        </Chip>
        <Chip k="Top Finding">
          {data.topText ? (
            <>
              {data.topText} <ChipSmall>{data.topPct}</ChipSmall>
            </>
          ) : (
            "—"
          )}
        </Chip>
        <Chip k="Findings Flagged">
          {data.flaggedCount} <ChipSmall>of {data.totalCount}</ChipSmall>
        </Chip>
        <Chip k="Report Generator">{data.generatorLabel}</Chip>
      </div>

      {/* SECTION 1 — PATIENT DETAILS */}
      <div data-rpt-block style={sectionStyle}>
        <SecHead num="1" title="Patient Details" />
        <div style={{ display: "flex", gap: 24 }}>
          <Field k="Patient Name" v={data.userName} />
          <Field k="Account Email" v={data.userEmail} />
          <Field k="Report Status" v="Final" />
        </div>
        <div style={{ display: "flex", gap: 24, marginTop: 7 }}>
          <Field k="Study" v="Chest X-Ray" />
          <Field k="Image File" v={data.fileName} />
          <Field k="Study Date" v={data.studyDateLong} />
        </div>
      </div>

      {/* SECTION 2 — IMAGE ANALYSIS */}
      <div data-rpt-block style={sectionStyle}>
        <SecHead num="2" title="Image Analysis" tag={data.modelLabel} />
        {imagesMissing ? (
          <div
            style={{
              border: "1px dashed #E5E7EB", background: "#F9FAFB", borderRadius: 10,
              padding: "14px 16px", fontSize: 12, lineHeight: 1.6, color: MUTED,
            }}
          >
            <b style={{ color: NAVY }}>Images were not stored with this record.</b> The scores and report in this
            document are complete — re-run the analysis to include the X-ray and Grad-CAM images here.
          </div>
        ) : (
          <div style={{ display: "flex", gap: 14 }}>
            <ImageFrame
              img={data.originalImg}
              missingText="The original image was not stored with this record."
              caption={<>Original — Chest X-Ray</>}
            />
            <ImageFrame
              img={data.gradcamImg}
              missingText="Grad-CAM was not stored with this record."
              caption={
                <>
                  Grad-CAM — Target: <span style={{ color: ORANGE }}>{data.gradcamTarget ?? "—"}</span>
                </>
              }
            />
          </div>
        )}

        {flagged.length > 0 && (
          <div style={{ marginTop: 10 }}>
            {flagged.map((p) => (
              <div key={p.label} style={{ display: "flex", alignItems: "center", gap: 12, padding: "2.5px 0", fontSize: 12, lineHeight: 1.45 }}>
                <div style={{ width: 132, fontWeight: 700, color: "#374151", flex: "none" }}>{humanize(p.label)}</div>
                <div style={{ flex: 1, height: 9, background: "#F3F4F6", borderRadius: 5, position: "relative" }}>
                  <div
                    style={{
                      position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 5,
                      width: `${Math.min(100, Math.max(0, p.score * 100))}%`,
                      background: "linear-gradient(90deg, #F97316, #EA580C)",
                    }}
                  />
                  <div style={{ position: "absolute", left: `${p.threshold * 100}%`, top: -3, bottom: -3, width: 2, background: NAVY, opacity: 0.5 }} />
                </div>
                <div style={{ width: 52, textAlign: "right", fontWeight: 800, color: NAVY, flex: "none" }}>{(p.score * 100).toFixed(1)}%</div>
                <div style={{ width: 62, fontSize: 9.5, fontWeight: 800, letterSpacing: 0.5, color: RED, flex: "none" }}>FLAGGED</div>
              </div>
            ))}
          </div>
        )}

        {rest.length > 0 && (
          <>
            <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 0.8, textTransform: "uppercase", color: MUTED, margin: "9px 0 4px", lineHeight: 1.45 }}>
              Remaining Scores — {rest.length} Classes Below Threshold
            </div>
            <div style={{ display: "flex", gap: 28 }}>
              {restCols.map((col, ci) => (
                <div key={ci} style={{ flex: 1, minWidth: 0 }}>
                  {col.map((p) => (
                    <div
                      key={p.label}
                      style={{ display: "flex", alignItems: "center", gap: 8, padding: "2.5px 0", borderBottom: "1px solid #E5E7EB", fontSize: 10, lineHeight: 1.5 }}
                    >
                      <div style={{ width: 112, color: "#374151", fontWeight: 600, flex: "none", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {humanize(p.label)}
                      </div>
                      <div style={{ flex: 1, height: 6.5, background: "#F3F4F6", borderRadius: 3.5, position: "relative" }}>
                        <div
                          style={{
                            position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 3.5,
                            width: `${Math.min(100, Math.max(0, p.score * 100))}%`, background: p.flagged ? "#EA580C" : "#F97316",
                          }}
                        />
                      </div>
                      <div style={{ width: 44, textAlign: "right", fontWeight: 700, color: NAVY, flex: "none" }}>{(p.score * 100).toFixed(1)}%</div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* SECTION 3 — PATIENT REPORT */}
      <div data-rpt-block style={sectionStyle}>
        <SecHead num="3" title="Patient Report" tag="Findings Summary" />
        {flagged.length > 0 ? (
          <div>
            <div style={{ display: "flex", background: NAVY, borderRadius: "7px 7px 0 0", color: "#fff", fontSize: 11, letterSpacing: 0.8, textTransform: "uppercase", fontWeight: 700, lineHeight: 1.5 }}>
              <div style={{ width: "34%", padding: "5px 12px" }}>Finding</div>
              <div style={{ width: "20%", padding: "5px 12px" }}>Confidence</div>
              <div style={{ width: "23%", padding: "5px 12px" }}>Status</div>
              <div style={{ width: "23%", padding: "5px 12px" }}>Threshold</div>
            </div>
            {flagged.map((p, i) => (
              <div
                key={p.label}
                style={{
                  display: "flex", fontSize: 12.5, color: "#374151", alignItems: "center", lineHeight: 1.5,
                  borderBottom: i === flagged.length - 1 ? "none" : "1px solid #E5E7EB",
                }}
              >
                <div style={{ width: "34%", padding: "4px 12px", fontWeight: 700, color: NAVY }}>{humanize(p.label)}</div>
                <div style={{ width: "20%", padding: "4px 12px", fontWeight: 800, color: NAVY }}>{(p.score * 100).toFixed(1)}%</div>
                <div style={{ width: "23%", padding: "4px 12px" }}>
                  <span
                    style={{
                      display: "inline-block", background: "#FFF7ED", color: RED, border: "1px solid #FED7AA",
                      fontSize: 10, fontWeight: 800, letterSpacing: 0.5, padding: "2.5px 8px", borderRadius: 5, lineHeight: 1.5,
                    }}
                  >
                    FLAGGED
                  </span>
                </div>
                <div style={{ width: "23%", padding: "4px 12px" }}>{(p.threshold * 100).toFixed(0)}%</div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 12.5, color: "#374151", padding: "2px 0 4px" }}>
            No finding crossed the model&apos;s decision threshold for this study.
          </div>
        )}
        <div
          style={{
            marginTop: 9, background: "#F9FAFB", borderLeft: `3.5px solid ${NAVY}`, borderRadius: "0 7px 7px 0",
            padding: "7px 13px", fontSize: 11.5, lineHeight: 1.55, color: "#374151",
          }}
        >
          <b style={{ color: NAVY }}>Impression:</b> {data.impression}
        </div>
      </div>

      {/* SECTION 4 — AI REPORT */}
      <div data-rpt-block style={sectionStyle}>
        <SecHead num="4" title="AI Report" tag={data.generatorTag} />
        <div
          style={{
            background: "#FFF7ED", border: "1px solid #FFEDD5", borderRadius: 9, padding: "10px 14px",
            fontSize: 12, lineHeight: 1.6, color: "#C2410C", whiteSpace: "pre-line",
          }}
        >
          {r.report.text}
        </div>
        <div style={{ marginTop: 8, fontSize: 10.5, color: "#C2410C", display: "flex", alignItems: "center", gap: 7, lineHeight: 1.5 }}>
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: ORANGE, display: "inline-block", flex: "none" }} />
          {data.aiNote}
        </div>
      </div>
    </div>
  );
}
