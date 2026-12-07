"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CloudUpload, Lock } from "lucide-react";
import Logo from "./Logo";
import { api } from "@/lib/api";
import { getToken, loginRedirect } from "@/lib/auth";
import { setLastFile, stashLastResult } from "@/lib/utils";

/**
 * Drag & drop / click-to-browse upload zone.
 * The chosen image is sent to the REAL FastAPI backend
 * (POST /api/v1/analyze, login required). The backend saves the analysis
 * to the user's server-side history (MongoDB) and returns its id; the
 * user is taken to that record's result view.
 * The backend only accepts PNG / JPEG, up to 10 MB.
 */
export default function UploadZone({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    setLoggedIn(getToken() !== null);
  }, []);

  async function handleFile(file: File) {
    setError(null);
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setError("Please choose a PNG or JPEG image — the analysis backend accepts those formats only.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Image must be 10 MB or smaller.");
      return;
    }
    if (!getToken()) {
      router.push(loginRedirect());
      return;
    }
    setFileName(file.name);
    setPreview(URL.createObjectURL(file));
    setBusy(true);
    try {
      const result = await api.analyze(file);
      setLastFile(file);
      stashLastResult({ fileName: file.name, createdAt: new Date().toISOString(), result });
      router.push(result.analysis_id ? `/result?id=${encodeURIComponent(result.analysis_id)}` : "/result");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Analysis failed. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="w-full">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a chest X-ray image"
        onClick={() => !busy && inputRef.current?.click()}
        onKeyDown={(e) => e.key === "Enter" && !busy && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f && !busy) void handleFile(f);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-[20px] border-2 border-dashed bg-white dark:bg-[#14213D] px-6 text-center shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition ${
          compact ? "py-8" : "py-12"
        } ${
          dragOver
            ? "scale-[1.01] border-[#F97316] bg-[#FFF7ED] shadow-[0_18px_40px_-18px_rgba(249,115,22,0.5)] dark:bg-[#F97316]/10"
            : "border-[#FDBA74] hover:border-[#F97316] hover:bg-[#FFFDF9] dark:hover:bg-[#182747] hover:shadow-[0_16px_36px_-20px_rgba(249,115,22,0.45)]"
        }`}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Selected X-ray preview" className="mb-4 max-h-44 rounded-2xl object-contain shadow" />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF7ED] ring-1 ring-[#FFEDD5] dark:bg-[#F97316]/10 dark:ring-[#F97316]/25">
            <CloudUpload size={34} className="text-[#F97316]" strokeWidth={1.7} />
          </span>
        )}
        <p className="mt-3 text-base font-bold text-[#111827] dark:text-[#F3F4F6]">
          {busy ? "Analyzing your X-ray…" : (fileName ?? "Drag & Drop your X-Ray here")}
        </p>
        <p className="mt-1 text-sm text-[#6B7280] dark:text-[#94A3B8]">or click to browse — PNG or JPEG, up to 10 MB</p>
        {busy && (
          <span className="mt-5 flex flex-col items-center gap-2.5" role="status" aria-label="Analyzing your X-ray">
            <Logo size={46} animated />
            <span className="text-sm font-semibold text-[#EA580C] dark:text-[#FB923C]">
              Running DenseNet-121 inference — writing your report…
            </span>
            <span className="block h-1 w-40 overflow-hidden rounded-full bg-[#FFEDD5] dark:bg-white/10" aria-hidden="true">
              <span className="brand-bar-fill block h-full w-1/3 rounded-full bg-[#F97316]" />
            </span>
          </span>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = "";
        }}
      />
      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      {!loggedIn && (
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[13px] font-medium text-[#6B7280] dark:text-[#94A3B8]">
          <Lock size={13} className="text-[#F97316]" />
          Analysis needs an account —{" "}
          <Link href="/login" className="font-bold text-[#EA580C] hover:underline">
            Log in
          </Link>{" "}
          or{" "}
          <Link href="/register" className="font-bold text-[#EA580C] hover:underline">
            create one free
          </Link>
          . Results are saved to your history.
        </p>
      )}
    </div>
  );
}
