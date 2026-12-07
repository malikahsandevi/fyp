import Link from "next/link";
import { Activity, Home, ScanLine } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Logo from "@/components/Logo";

/**
 * Custom 404 — a little medical humour, on brand.
 * The ECG trace beats twice, then flatlines.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FFF9F3] dark:bg-[#0B1526]">
      <Header />
      <main className="flex flex-1 items-center justify-center px-5 py-20">
        <div className="w-full max-w-2xl text-center">
          <div className="flex justify-center">
            <Logo size={72} />
          </div>

          <p className="mt-6 text-[92px] font-extrabold leading-none tracking-tight text-[#0F1E33] dark:text-white sm:text-[120px]">
            4<span className="text-[#F97316]">0</span>4
          </p>

          {/* ECG: two heartbeats, then a flatline */}
          <svg
            viewBox="0 0 600 80"
            className="mx-auto mt-2 w-full max-w-md"
            role="img"
            aria-label="An ECG trace that beats twice and then flatlines"
          >
            <path
              className="ecg-flatline"
              d="M4 44 L150 44 L164 44 L174 18 L190 68 L202 44 L268 44 L282 44 L292 22 L306 62 L316 44 L596 44"
              fill="none"
              stroke="#F97316"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6] sm:text-4xl">
            This page has flatlined.
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base leading-[1.7] text-[#374151] dark:text-[#CBD3E1]">
            We scanned every corner of the hospital — even ran it through
            DenseNet twice. Diagnosis: the page you are looking for shows no
            vital signs. It was probably never admitted here.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 text-[13px] font-bold">
            <span className="rounded-full border border-[#FFEDD5] bg-[#FFF7ED] px-3.5 py-1.5 text-[#C2410C] dark:border-[#F97316]/30 dark:bg-[#F97316]/10 dark:text-[#FB923C]">
              Status · 404
            </span>
            <span className="rounded-full border border-[#FFEDD5] bg-[#FFF7ED] px-3.5 py-1.5 text-[#C2410C] dark:border-[#F97316]/30 dark:bg-[#F97316]/10 dark:text-[#FB923C]">
              Pulse · 0 bpm
            </span>
            <span className="rounded-full border border-[#FFEDD5] bg-[#FFF7ED] px-3.5 py-1.5 text-[#C2410C] dark:border-[#F97316]/30 dark:bg-[#F97316]/10 dark:text-[#FB923C]">
              Prognosis · Page not found
            </span>
          </div>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link href="/" className="btn-primary btn-lg">
              <Home size={18} /> Revive me — back to Home
            </Link>
            <Link href="/#analyze" className="btn-outline btn-lg">
              <ScanLine size={18} /> Run an analysis instead
            </Link>
          </div>

          <p className="mt-8 flex items-center justify-center gap-2 text-sm font-medium text-[#6B7280] dark:text-[#94A3B8]">
            <Activity size={16} className="text-[#F97316]" />
            No pages were harmed. This one just never existed.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
