"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Mail, User, UserPlus } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Logo from "@/components/Logo";
import { api } from "@/lib/api";
import { getToken, setSession } from "@/lib/auth";

const inputCls =
  "w-full rounded-2xl border border-[#E5E7EB] bg-white px-4 dark:border-[#26334E] dark:bg-[#1A2A47] py-3 pl-11 text-[15px] font-medium text-[#111827] dark:text-[#F3F4F6] shadow-sm outline-none transition placeholder:font-normal placeholder:text-[#9CA3AF] dark:placeholder:text-[#71809C] focus:border-[#F97316] focus:ring-4 focus:ring-[#F97316]/15";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (getToken()) router.replace("/");
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Please enter your name.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError("Please enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    try {
      const res = await api.register(name.trim(), email.trim(), password);
      setSession(res.access_token, res.user);
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFBF4] to-white dark:from-[#0B1220] dark:to-[#0B1220]">
      <Header />
      <main className="mx-auto flex max-w-7xl items-center justify-center px-5 py-16 lg:px-8">
        <div className="card w-full max-w-md p-8 sm:p-10">
          <div className="flex flex-col items-center text-center">
            <Logo size={52} />
            <h1 className="mt-5 text-[28px] font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">Create your account</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#6B7280] dark:text-[#94A3B8]">
              Register to run chest X-ray analyses — every result is saved to your personal history.
            </p>
          </div>

          {error && (
            <p role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10 p-4 text-sm font-semibold leading-relaxed text-red-700 dark:text-red-300">
              {error}
            </p>
          )}

          <form onSubmit={submit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="name" className="mb-1.5 block text-sm font-bold text-[#374151] dark:text-[#CBD3E1]">Full Name</label>
              <div className="relative">
                <User size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#9CA3AF] dark:text-[#71809C]" />
                <input id="name" type="text" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" className={inputCls} />
              </div>
            </div>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-bold text-[#374151] dark:text-[#CBD3E1]">Email</label>
              <div className="relative">
                <Mail size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#9CA3AF] dark:text-[#71809C]" />
                <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputCls} />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-bold text-[#374151] dark:text-[#CBD3E1]">Password</label>
              <div className="relative">
                <Lock size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#9CA3AF] dark:text-[#71809C]" />
                <input id="password" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" className={inputCls} />
              </div>
              <p className="mt-1.5 text-xs text-[#9CA3AF] dark:text-[#71809C]">Minimum 8 characters.</p>
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full justify-center disabled:cursor-not-allowed disabled:opacity-60">
              {busy ? <Loader2 className="animate-spin" size={18} /> : <UserPlus size={18} />}
              {busy ? "Creating account…" : "Create Account"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#6B7280] dark:text-[#94A3B8]">
            Already have an account?{" "}
            <Link href="/login" className="font-bold text-[#EA580C] hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
