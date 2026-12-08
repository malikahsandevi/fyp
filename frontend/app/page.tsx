"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  Brain, CheckCircle2, CloudUpload, FileText, HeartPulse, Layers, Play,
  ScanSearch, ShieldCheck, Stethoscope, UploadCloud, Zap,
} from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import UploadZone from "@/components/UploadZone";

/* Key Features — V4 Bento Grid: varied card sizes, one consistent rhythm. */
const features = [
  {
    Icon: Zap,
    title: "Instant Analysis",
    text: "Get results in seconds",
    extra: "Upload a scan and the DenseNet-121 model returns scored findings for 14 chest conditions — no queue, no waiting room.",
    span: "lg:col-span-2",
  },
  {
    Icon: Brain,
    title: "AI Powered",
    text: "Advanced Deep Learning",
    span: "",
  },
  {
    Icon: FileText,
    title: "Detailed Report",
    text: "Clear & Easy to Understand",
    span: "",
  },
  {
    Icon: ShieldCheck,
    title: "Secure & Private",
    text: "Your Data is Safe",
    extra: "Analyses run under your own account and your results are stored privately in your personal history — visible only to you, never published or shared.",
    span: "lg:col-span-2",
  },
];

/* The real analysis pipeline, as implemented in the backend. */
const steps = [
  { Icon: UploadCloud, label: "Upload X-Ray" },
  { Icon: Layers, label: "Preprocessing" },
  { Icon: Brain, label: "DenseNet-121 Inference" },
  { Icon: ScanSearch, label: "Findings & Grad-CAM" },
  { Icon: FileText, label: "Evidence + Report" },
];

const heroFacts = [
  { Icon: Brain, label: "14 findings scored" },
  { Icon: ScanSearch, label: "Grad-CAM heatmaps" },
  { Icon: FileText, label: "Evidence-grounded reports" },
];

export default function Home() {
  // With prefers-reduced-motion, nothing starts hidden and nothing moves:
  // every motion element below gets initial={false} and renders statically.
  const reduce = useReducedMotion();
  return (
    <div className="min-h-screen">
      <Header />
      <main>
        {/* HERO — V3 Modern SaaS, V12 accents on the visual only */}
        <section className="relative overflow-hidden bg-gradient-to-b from-[#FFF7ED] via-[#FFFBF4] to-white dark:from-[#16233C] dark:via-[#0E1930] dark:to-[#0B1220]">
          <div className="dotgrid pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 opacity-60 [mask-image:linear-gradient(to_left,black,transparent)] lg:block" aria-hidden="true" />
          <div className="pointer-events-none absolute -left-28 top-48 h-80 w-80 rounded-full bg-[#FDEBD7] blur-3xl dark:bg-[#F97316]/10" aria-hidden="true" />
          <div className="pointer-events-none absolute -right-20 top-10 h-72 w-72 rounded-full bg-[#FFEDD5] blur-3xl dark:bg-[#F97316]/10" aria-hidden="true" />

          <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-14 lg:grid-cols-2 lg:px-8 lg:pb-24 lg:pt-20">
            <motion.div initial={reduce ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
              <span className="chip">
                <span className="pulse-dot h-2 w-2 rounded-full bg-[#F97316]" />
                AI Powered · DenseNet-121
              </span>
              <h1 className="mt-6 text-5xl font-black leading-[1.04] tracking-tight text-[#111827] dark:text-[#F3F4F6] sm:text-6xl lg:text-[68px]">
                Med Vision <span className="text-gradient">AI</span>
              </h1>
              <p className="mt-4 text-[26px] font-extrabold leading-snug tracking-tight text-[#111827] dark:text-[#F3F4F6] sm:text-[30px]">
                Intelligent Medical Image<br />Analysis <span className="text-gradient">Assistant</span>
              </p>
              <p className="mt-5 max-w-md text-[17px] leading-[1.65] text-[#374151] dark:text-[#CBD3E1]">
                Upload a chest X-ray and get instant analysis with detailed insights — scored findings,
                Grad-CAM heatmaps, and a report grounded in retrieved medical evidence.
              </p>
              <div className="mt-9 flex flex-wrap gap-4">
                <a href="#analyze" className="btn-primary btn-lg">
                  <CloudUpload size={19} /> Upload X-Ray
                </a>
                <a href="#about" className="btn-outline btn-lg">
                  <Play size={16} /> Learn More
                </a>
              </div>
              <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-3">
                {heroFacts.map(({ Icon, label }) => (
                  <li key={label} className="flex items-center gap-2 text-sm font-semibold text-[#374151] dark:text-[#CBD3E1]">
                    <Icon size={17} className="text-[#F97316]" /> {label}
                  </li>
                ))}
              </ul>
            </motion.div>

            <motion.div
              initial={reduce ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.15 }}
              className="relative mx-auto w-full max-w-[540px]"
            >
              <div className="absolute left-1/2 top-1/2 h-[115%] w-[115%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FDEBD7]/80 blur-2xl dark:bg-[#F97316]/10" aria-hidden="true" />
              <div className="hero-frame-breathe relative rotate-[2.5deg] rounded-[24px] bg-[#0F1E33] p-2.5 shadow-[0_36px_70px_-28px_rgba(15,30,51,0.55)] ring-1 ring-white/10" style={{ boxShadow: "0 36px 70px -28px rgba(15,30,51,0.55), 0 24px 60px -20px rgba(249,115,22,0.45)" }}>
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[16px] bg-[#0b0e13]">
                  {/* Real chest radiograph (Wikimedia Commons sample set) — shown
                      as-is: no colour overlays, no drawn elements on the image. */}
                  <img src="/images/hero-xray.jpg" alt="Chest X-ray in the Med Vision AI analysis frame" className="h-full w-full object-cover" />
                  <span className="hero-scanline" aria-hidden="true" />
                </div>
                <span className="absolute -left-3 -top-3 h-9 w-9 rounded-tl-[20px] border-l-4 border-t-4 border-[#F97316]" aria-hidden="true" />
                <span className="absolute -right-3 -top-3 h-9 w-9 rounded-tr-[20px] border-r-4 border-t-4 border-[#F97316]" aria-hidden="true" />
                <span className="absolute -bottom-3 -left-3 h-9 w-9 rounded-bl-[20px] border-b-4 border-l-4 border-[#F97316]" aria-hidden="true" />
                <span className="absolute -bottom-3 -right-3 h-9 w-9 rounded-br-[20px] border-b-4 border-r-4 border-[#F97316]" aria-hidden="true" />
              </div>
              <div className="glass-chip float-slow absolute -left-3 top-8 -rotate-2 sm:-left-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F97316] text-white">
                  <Brain size={20} />
                </span>
                <span>
                  <span className="block text-[15px] font-extrabold leading-tight text-[#111827] dark:text-[#F3F4F6]">AI Powered</span>
                  <span className="block text-xs text-[#6B7280] dark:text-[#94A3B8]">DenseNet-121</span>
                </span>
              </div>
              <div className="glass-chip float-slower absolute -bottom-5 right-3 rotate-1">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F97316] text-white">
                  <ScanSearch size={19} />
                </span>
                <span>
                  <span className="block text-[15px] font-extrabold leading-tight text-[#111827] dark:text-[#F3F4F6]">Grad-CAM</span>
                  <span className="block text-xs text-[#6B7280] dark:text-[#94A3B8]">See where the model looked</span>
                </span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* KEY FEATURES — V4 Bento Grid */}
        <section id="features" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 lg:px-8 lg:py-24">
          <div className="flex items-center justify-center gap-4">
            <span className="h-px w-14 bg-gradient-to-r from-transparent to-[#F97316]" />
            <h2 className="text-[32px] font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">Key Features</h2>
            <span className="h-px w-14 bg-gradient-to-l from-transparent to-[#F97316]" />
          </div>
          <p className="mt-3 text-center text-[15px] text-[#6B7280] dark:text-[#94A3B8]">Everything you need for smart and easy diagnosis</p>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ Icon, title, text, extra, span }, i) => (
              <motion.article
                key={title}
                initial={reduce ? false : { opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.45, delay: i * 0.08 }}
                className={`card card-hover group p-8 ${span}`}
              >
                <div className="flex items-start gap-5">
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[20px] bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] text-[#F97316] ring-1 ring-[#FFEDD5] dark:from-[#F97316]/15 dark:to-[#F97316]/5 dark:ring-[#F97316]/25 transition group-hover:scale-105">
                    <Icon size={30} strokeWidth={1.8} />
                  </span>
                  <div>
                    <h3 className="text-xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">{title}</h3>
                    <p className="mt-1 text-[15px] font-medium text-[#6B7280] dark:text-[#94A3B8]">{text}</p>
                    {extra && <p className="mt-3 max-w-md text-[15px] leading-[1.65] text-[#374151] dark:text-[#CBD3E1]">{extra}</p>}
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        {/* HOW IT WORKS — the real pipeline */}
        <section className="border-y border-[#E5E7EB] bg-[#F9FAFB] dark:border-[#26334E] dark:bg-[#0F1E33]">
          <div className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
            <div className="text-center">
              <span className="eyebrow">How It Works</span>
              <h2 className="mt-3 text-[28px] font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">From upload to report in five steps</h2>
            </div>
            <ol className="relative mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6">
              <span className="absolute left-0 right-0 top-7 hidden border-t-2 border-dashed border-[#FED7AA] dark:border-[#F97316]/30 lg:block" aria-hidden="true" />
              {steps.map(({ Icon, label }, i) => (
                <motion.li
                  key={label}
                  initial={reduce ? false : { opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.45, delay: i * 0.12, ease: "easeOut" }}
                  className="relative flex flex-col items-center text-center"
                >
                  <span className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#F97316] shadow-[0_10px_24px_-12px_rgba(17,24,39,0.35)] ring-1 ring-[#E5E7EB] transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_30px_-12px_rgba(249,115,22,0.55)] dark:bg-[#14213D] dark:ring-[#26334E]">
                    <Icon size={24} />
                    <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#F97316] text-[11px] font-extrabold text-white">
                      {i + 1}
                    </span>
                  </span>
                  <p className="mt-4 text-sm font-bold text-[#111827] dark:text-[#F3F4F6]">{label}</p>
                </motion.li>
              ))}
            </ol>
          </div>
        </section>

        {/* TRY IT NOW */}
        <section id="analyze" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 lg:px-8">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#FFF7ED] via-[#FFF3E8] to-[#FDEBD7] p-8 shadow-[0_24px_50px_-30px_rgba(249,115,22,0.5)] ring-1 ring-[#FFEDD5] dark:from-[#F97316]/15 dark:via-[#F97316]/10 dark:to-[#F97316]/5 dark:ring-[#F97316]/25 sm:p-12"
          >
            <div className="dotgrid pointer-events-none absolute -right-10 -top-10 h-56 w-56 opacity-70 [mask-image:radial-gradient(black,transparent_70%)]" aria-hidden="true" />
            <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.35fr]">
              <div>
                <span className="eyebrow">Live Demo</span>
                <h2 className="mt-3 text-4xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">Try It Now</h2>
                <p className="mt-4 max-w-xs text-base leading-[1.65] text-[#374151] dark:text-[#CBD3E1]">
                  Upload a chest X-ray image and see the magic of AI.
                </p>
                <p className="mt-6 flex items-start gap-2.5 text-sm font-semibold leading-relaxed text-[#374151] dark:text-[#CBD3E1]">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#F97316]" />
                  Use the upload panel — your result opens automatically.
                </p>
                <p className="mt-3 flex items-start gap-2.5 text-sm font-semibold leading-relaxed text-[#374151] dark:text-[#CBD3E1]">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#F97316]" />
                  PNG or JPEG, up to 10 MB.
                </p>
              </div>
              <UploadZone />
            </div>
          </motion.div>
        </section>

        {/* ABOUT */}
        <section id="about" className="mx-auto grid max-w-7xl scroll-mt-24 items-center gap-12 px-5 pb-24 lg:grid-cols-2 lg:px-8">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="relative mx-auto flex h-[320px] w-full max-w-[420px] items-center justify-center"
          >
            <div className="absolute left-2 top-8 h-56 w-56 rounded-full bg-[#FDEBD7] dark:bg-[#F97316]/10" aria-hidden="true" />
            <div className="absolute bottom-4 right-6 h-32 w-32 rounded-full bg-[#FFF3E8] dark:bg-[#F97316]/10" aria-hidden="true" />
            <div className="card relative flex h-60 w-60 flex-col items-center justify-center" style={{ borderRadius: "9999px" }}>
              <Stethoscope size={84} className="text-[#0F1E33] dark:text-[#E5E7EB]" strokeWidth={1.2} />
              <HeartPulse size={34} className="mt-2 text-[#F97316]" />
            </div>
            <span className="absolute right-10 top-6 flex h-16 w-16 items-center justify-center rounded-[20px] bg-[#F97316] text-4xl font-extrabold text-white shadow-[0_18px_36px_-14px_rgba(249,115,22,0.9)]">+</span>
          </motion.div>
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.55, delay: 0.12, ease: "easeOut" }}
          >
            <span className="eyebrow">About</span>
            <h2 className="mt-3 text-4xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
              About Med Vision <span className="text-gradient">AI</span>
            </h2>
            <p className="mt-4 max-w-lg text-base leading-[1.7] text-[#374151] dark:text-[#CBD3E1]">
              Med Vision AI is an intelligent medical image analysis assistant that helps in early detection of chest
              abnormalities using advanced AI technology.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                "Scores 14 chest findings on every scan",
                "Grad-CAM heatmaps explain each prediction",
                "Reports grounded in retrieved medical evidence",
              ].map((t) => (
                <li key={t} className="flex items-center gap-2.5 text-[15px] font-semibold text-[#374151] dark:text-[#CBD3E1]">
                  <CheckCircle2 size={18} className="shrink-0 text-[#F97316]" /> {t}
                </li>
              ))}
            </ul>
          </motion.div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
