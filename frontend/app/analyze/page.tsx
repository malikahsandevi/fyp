import type { Metadata } from "next";
import { Brain, CheckCircle2, FileText, ScanSearch, ScanLine } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import UploadZone from "@/components/UploadZone";

export const metadata: Metadata = {
  title: "Analyze a Chest X-Ray",
  description:
    "Upload a chest X-ray (PNG or JPEG) and run the MedVision AI DenseNet-121 model: scored findings for 14 chest conditions, Grad-CAM heatmaps and an evidence-grounded report.",
  alternates: { canonical: "/analyze" },
  openGraph: {
    title: "Analyze a Chest X-Ray — MedVision AI",
    description:
      "Run the DenseNet-121 chest X-ray analysis: 14 scored findings, Grad-CAM heatmaps and a report grounded in retrieved medical evidence.",
    url: "/analyze",
    type: "website",
  },
};

const points = [
  { Icon: Brain, text: "DenseNet-121 scores 14 chest findings on your scan" },
  { Icon: ScanSearch, text: "Grad-CAM heatmaps show where the model looked" },
  { Icon: FileText, text: "Your report is grounded in retrieved medical evidence" },
];

export default function AnalyzePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFBF4] to-white dark:from-[#0B1220] dark:to-[#0B1220]">
      <Header />
      <main className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] text-[#F97316] ring-1 ring-[#FFEDD5] dark:from-[#F97316]/15 dark:to-[#F97316]/5 dark:ring-[#F97316]/25">
            <ScanLine size={27} />
          </span>
          <div>
            <h1 className="text-[32px] font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">Analyze Chest X-Ray</h1>
            <p className="text-sm text-[#6B7280] dark:text-[#94A3B8]">Upload a scan and the MedVision AI model writes your report</p>
          </div>
        </div>

        <section className="relative mt-9 overflow-hidden rounded-[24px] bg-gradient-to-br from-[#FFF7ED] via-[#FFF3E8] to-[#FDEBD7] p-8 shadow-[0_24px_50px_-30px_rgba(249,115,22,0.5)] ring-1 ring-[#FFEDD5] dark:from-[#F97316]/15 dark:via-[#F97316]/10 dark:to-[#F97316]/5 dark:ring-[#F97316]/25 sm:p-12">
          <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.35fr]">
            <div>
              <span className="eyebrow">Live Demo</span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">Run an analysis</h2>
              <ul className="mt-6 space-y-3.5">
                {points.map(({ Icon, text }) => (
                  <li key={text} className="flex items-start gap-2.5 text-sm font-semibold leading-relaxed text-[#374151] dark:text-[#CBD3E1]">
                    <Icon size={18} className="mt-0.5 shrink-0 text-[#F97316]" />
                    {text}
                  </li>
                ))}
              </ul>
              <p className="mt-6 flex items-start gap-2.5 text-sm font-semibold leading-relaxed text-[#374151] dark:text-[#CBD3E1]">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#F97316]" />
                PNG or JPEG, up to 10 MB. Your result opens automatically and is saved to your history.
              </p>
            </div>
            <UploadZone />
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
