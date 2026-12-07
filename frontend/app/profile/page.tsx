"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, CheckCircle2, Clock, CloudUpload, HeartPulse, History, KeyRound, Loader2, LogIn, Save, ScanLine, Settings2, User, UserPlus } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PasswordInput from "@/components/PasswordInput";
import Reveal from "@/components/Reveal";
import { api, type AuthUser } from "@/lib/api";
import { getToken, updateStoredUser } from "@/lib/auth";
import { formatDisplayDate, formatMemberSince, initialsOf } from "@/lib/utils";

/**
 * Profile page — the signed-in user's own account, every value from the
 * backend: identity from GET /api/v1/auth/me, activity from
 * GET /api/v1/history/stats (MongoDB). Each fact is shown ONCE: the
 * identity card carries the name + member-since, the details panel the
 * email + status. The page is also the account self-service point:
 * Edit Details (PATCH /api/v1/auth/me — display name; email is the
 * sign-in identifier and stays read-only) and Change Password
 * (POST /api/v1/auth/change-password, current password verified
 * server-side).
 *
 * Signed-out visitors are NOT redirected away: they see a sign-in prompt
 * with Login / Sign Up actions right here.
 */
const ACTIONS = [
  { label: "Upload X-Ray", description: "Run a new chest X-ray analysis", href: "/analyze", icon: CloudUpload },
  { label: "View History", description: "See the analyses saved to your account", href: "/history", icon: History },
];

const inputCls =
  "w-full rounded-2xl border border-[#E5E7EB] bg-white px-4 dark:border-[#26334E] dark:bg-[#1A2A47] py-3 pl-11 text-[15px] font-medium text-[#111827] dark:text-[#F3F4F6] shadow-sm outline-none transition placeholder:font-normal placeholder:text-[#9CA3AF] dark:placeholder:text-[#71809C] focus:border-[#F97316]";

type State =
  | { kind: "loading" }
  | { kind: "signedOut" }
  | { kind: "error"; message: string }
  | { kind: "ready"; user: AuthUser; totalScans: number; lastActivity: string | null };

type Feedback = { ok: boolean; message: string } | null;

function FeedbackLine({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  return (
    <p
      role={feedback.ok ? "status" : "alert"}
      className={`mt-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
        feedback.ok
          ? "border-green-200 bg-green-50 text-green-700 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-300"
          : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
      }`}
    >
      {feedback.ok && <CheckCircle2 size={17} className="mt-0.5 shrink-0" />}
      {feedback.message}
    </p>
  );
}

export default function ProfilePage() {
  const [state, setState] = useState<State>({ kind: "loading" });

  // Edit-details form
  const [editName, setEditName] = useState("");
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsFeedback, setDetailsFeedback] = useState<Feedback>(null);

  // Change-password form
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<Feedback>(null);

  useEffect(() => {
    if (!getToken()) {
      setState({ kind: "signedOut" });
      return;
    }
    (async () => {
      try {
        const [me, stats] = await Promise.all([api.me(), api.historyStats()]);
        setState({ kind: "ready", user: me, totalScans: stats.total_scans, lastActivity: stats.last_activity });
        setEditName(me.name);
      } catch (e) {
        // api.request clears a stale/expired session on 401 — in that case
        // simply show the signed-out state instead of an error.
        if (!getToken()) {
          setState({ kind: "signedOut" });
        } else {
          setState({ kind: "error", message: e instanceof Error ? e.message : "Could not load your profile." });
        }
      }
    })();
  }, []);

  const user = state.kind === "ready" ? state.user : null;

  async function saveDetails(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const name = editName.trim();
    if (!name) {
      setDetailsFeedback({ ok: false, message: "Name cannot be empty." });
      return;
    }
    setSavingDetails(true);
    setDetailsFeedback(null);
    try {
      const updated = await api.updateProfile(name);
      setState((s) => (s.kind === "ready" ? { ...s, user: updated } : s));
      setEditName(updated.name);
      updateStoredUser(updated); // header chip picks the new name up at once
      setDetailsFeedback({ ok: true, message: "Your details have been saved." });
    } catch (err) {
      setDetailsFeedback({ ok: false, message: err instanceof Error ? err.message : "Could not save your details." });
    } finally {
      setSavingDetails(false);
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    if (newPw.length < 8) {
      setPwFeedback({ ok: false, message: "New password must be at least 8 characters." });
      return;
    }
    if (newPw !== confirmPw) {
      setPwFeedback({ ok: false, message: "New password and confirmation do not match." });
      return;
    }
    if (newPw === currentPw) {
      setPwFeedback({ ok: false, message: "New password must be different from the current password." });
      return;
    }
    setSavingPw(true);
    setPwFeedback(null);
    try {
      await api.changePassword(currentPw, newPw);
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      setPwFeedback({ ok: true, message: "Your password has been changed. Use it the next time you log in." });
    } catch (err) {
      setPwFeedback({ ok: false, message: err instanceof Error ? err.message : "Could not change your password." });
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFBF4] to-white dark:from-[#0B1220] dark:to-[#0B1220]">
      <Header />
      <main className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] text-[#F97316] ring-1 ring-[#FFEDD5] dark:from-[#F97316]/15 dark:to-[#F97316]/5 dark:ring-[#F97316]/25">
            <User size={27} />
          </span>
          <div>
            <h1 className="text-[32px] font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">My Profile</h1>
            <p className="text-sm text-[#6B7280] dark:text-[#94A3B8]">Your account details and analysis activity</p>
          </div>
        </div>

        {state.kind === "error" && (
          <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">
            {state.message}
          </p>
        )}

        {state.kind === "loading" && (
          <div className="flex items-center justify-center py-32">
            <Loader2 className="animate-spin text-[#F97316]" size={32} />
          </div>
        )}

        {state.kind === "signedOut" && (
          <Reveal className="card mx-auto mt-12 w-full max-w-md p-8 text-center sm:p-10">
            <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] text-[#F97316] ring-1 ring-[#FFEDD5] dark:from-[#F97316]/15 dark:to-[#F97316]/5 dark:ring-[#F97316]/25">
              <User size={36} />
            </span>
            <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">You&apos;re not signed in</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6B7280] dark:text-[#94A3B8]">
              Log in or create an account to see your profile, run chest X-ray analyses and keep your scan
              history saved to your account.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link href="/login" className="btn-primary justify-center">
                <LogIn size={17} /> Login
              </Link>
              <Link href="/register" className="btn-outline justify-center">
                <UserPlus size={17} /> Sign Up
              </Link>
            </div>
          </Reveal>
        )}

        {state.kind === "ready" && user && (
          <Reveal className="mt-9 grid items-start gap-6 lg:grid-cols-3">
            {/* Identity card — name + member-since live here, nowhere else */}
            <section className="card relative flex flex-col items-center overflow-hidden px-7 pb-7 text-center">
              <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-br from-[#FFF7ED] via-[#FFF3E8] to-[#FDEBD7] dark:from-[#F97316]/15 dark:via-[#F97316]/10 dark:to-[#F97316]/5" aria-hidden="true" />
              <span className="relative mt-10 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#FB923C] to-[#EA580C] text-3xl font-black text-white shadow-[0_16px_34px_-12px_rgba(249,115,22,0.95)] ring-4 ring-white dark:ring-[#14213D]">
                {initialsOf(user.name)}
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">{user.name}</h2>
              <span className="mt-3.5 flex items-center gap-1.5 rounded-full bg-[#FFF7ED] px-4 py-1.5 text-xs font-bold text-[#EA580C] ring-1 ring-[#FFEDD5] dark:bg-[#F97316]/10 dark:text-[#FB923C] dark:ring-[#F97316]/25">
                <CalendarDays size={13} /> Member since {formatMemberSince(user.created_at)}
              </span>
              <div className="mt-8 w-full">
                <div className="rounded-[20px] bg-gradient-to-br from-[#FFF7ED] to-[#FDEBD7] px-5 py-6 ring-1 ring-[#FFEDD5] dark:from-[#F97316]/15 dark:to-[#F97316]/5 dark:ring-[#F97316]/25">
                  <HeartPulse size={34} className="mx-auto text-[#F97316]" strokeWidth={1.7} />
                  <p className="mt-3 text-[15px] font-extrabold leading-snug text-[#111827] dark:text-[#F3F4F6]">
                    Healthy Today,<br />Stronger Tomorrow
                  </p>
                </div>
              </div>
            </section>

            <div className="space-y-6 lg:col-span-2">
              {/* Stats row — from this account's server-side history */}
              <section className="grid gap-6 sm:grid-cols-2">
                <div className="card card-hover flex items-center gap-5 p-6">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] text-[#F97316] ring-1 ring-[#FFEDD5] dark:from-[#F97316]/15 dark:to-[#F97316]/5 dark:ring-[#F97316]/25">
                    <ScanLine size={28} />
                  </span>
                  <div>
                    <p className="text-4xl font-black leading-none text-[#111827] dark:text-[#F3F4F6]">{state.totalScans}</p>
                    <p className="mt-1.5 text-sm font-semibold text-[#6B7280] dark:text-[#94A3B8]">Total Scans</p>
                  </div>
                </div>
                <div className="card card-hover flex items-center gap-5 p-6">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] text-[#F97316] ring-1 ring-[#FFEDD5] dark:from-[#F97316]/15 dark:to-[#F97316]/5 dark:ring-[#F97316]/25">
                    <Clock size={28} />
                  </span>
                  <div>
                    <p className="text-lg font-extrabold leading-snug text-[#111827] dark:text-[#F3F4F6]">
                      {state.lastActivity ? formatDisplayDate(state.lastActivity) : "No scans yet"}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#6B7280] dark:text-[#94A3B8]">Last Activity</p>
                  </div>
                </div>
              </section>

              {/* Account details + edit — email and status live here, nowhere else */}
              <section className="card p-7 sm:p-8">
                <h2 className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#F97316] ring-1 ring-[#FFEDD5] dark:bg-[#F97316]/10 dark:ring-[#F97316]/25">
                    <Settings2 size={19} />
                  </span>
                  Account Details
                </h2>
                <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
                  <div className="rounded-2xl bg-[#F9FAFB] p-4 ring-1 ring-[#E5E7EB] dark:bg-[#1A2A47] dark:ring-[#26334E]">
                    <dt className="text-xs font-bold uppercase tracking-wide text-[#6B7280] dark:text-[#94A3B8]">Email</dt>
                    <dd className="mt-1 break-all font-bold leading-relaxed text-[#111827] dark:text-[#F3F4F6]">{user.email}</dd>
                    <dd className="mt-0.5 text-xs text-[#9CA3AF] dark:text-[#71809C]">Your sign-in email — it can&apos;t be changed here.</dd>
                  </div>
                  <div className="rounded-2xl bg-[#F9FAFB] p-4 ring-1 ring-[#E5E7EB] dark:bg-[#1A2A47] dark:ring-[#26334E]">
                    <dt className="text-xs font-bold uppercase tracking-wide text-[#6B7280] dark:text-[#94A3B8]">Account Status</dt>
                    <dd className="mt-1 font-bold leading-relaxed text-[#111827] dark:text-[#F3F4F6]">Signed in</dd>
                    <dd className="mt-0.5 text-xs text-[#9CA3AF] dark:text-[#71809C]">Your analyses are saved to this account only.</dd>
                  </div>
                  <div className="rounded-2xl bg-[#F9FAFB] p-4 ring-1 ring-[#E5E7EB] dark:bg-[#1A2A47] dark:ring-[#26334E] sm:col-span-2">
                    <dt className="text-xs font-bold uppercase tracking-wide text-[#6B7280] dark:text-[#94A3B8]">User ID</dt>
                    <dd className="mt-1 break-all font-mono text-[13px] font-semibold leading-relaxed text-[#111827] dark:text-[#F3F4F6]">{user.id}</dd>
                  </div>
                </dl>

                <form onSubmit={saveDetails} className="mt-7 border-t border-[#F3F4F6] pt-6 dark:border-[#26334E]">
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#374151] dark:text-[#CBD3E1]">Edit Details</h3>
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <label htmlFor="profile-name" className="mb-1.5 block text-sm font-bold text-[#374151] dark:text-[#CBD3E1]">Display name</label>
                      <div className="relative">
                        <User size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#9CA3AF] dark:text-[#71809C]" />
                        <input
                          id="profile-name"
                          type="text"
                          required
                          maxLength={80}
                          autoComplete="name"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Your name"
                          className={inputCls}
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={savingDetails || editName.trim() === user.name}
                      className="btn-primary justify-center disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {savingDetails ? <Loader2 className="animate-spin" size={17} /> : <Save size={17} />}
                      {savingDetails ? "Saving…" : "Save Changes"}
                    </button>
                  </div>
                  <FeedbackLine feedback={detailsFeedback} />
                </form>
              </section>

              {/* Change password */}
              <section className="card p-7 sm:p-8">
                <h2 className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#F97316] ring-1 ring-[#FFEDD5] dark:bg-[#F97316]/10 dark:ring-[#F97316]/25">
                    <KeyRound size={19} />
                  </span>
                  Change Password
                </h2>
                <form onSubmit={savePassword} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="pw-current" className="mb-1.5 block text-sm font-bold text-[#374151] dark:text-[#CBD3E1]">Current password</label>
                    <PasswordInput id="pw-current" required autoComplete="current-password" value={currentPw} onChange={setCurrentPw} placeholder="Your current password" className={inputCls} />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="pw-new" className="mb-1.5 block text-sm font-bold text-[#374151] dark:text-[#CBD3E1]">New password</label>
                      <PasswordInput id="pw-new" required minLength={8} autoComplete="new-password" value={newPw} onChange={setNewPw} placeholder="At least 8 characters" className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="pw-confirm" className="mb-1.5 block text-sm font-bold text-[#374151] dark:text-[#CBD3E1]">Confirm new password</label>
                      <PasswordInput id="pw-confirm" required minLength={8} autoComplete="new-password" value={confirmPw} onChange={setConfirmPw} placeholder="Repeat the new password" className={inputCls} />
                    </div>
                  </div>
                  <FeedbackLine feedback={pwFeedback} />
                  <button type="submit" disabled={savingPw} className="btn-primary justify-center disabled:cursor-not-allowed disabled:opacity-60">
                    {savingPw ? <Loader2 className="animate-spin" size={17} /> : <KeyRound size={17} />}
                    {savingPw ? "Updating…" : "Update Password"}
                  </button>
                </form>
              </section>

              {/* Quick actions — two cards filling the row */}
              <section className="card p-7 sm:p-8">
                <h2 className="text-xl font-extrabold tracking-tight text-[#111827] dark:text-[#F3F4F6]">Quick Actions</h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {ACTIONS.map(({ label, description, href, icon: Icon }) => (
                    <Link
                      key={label}
                      href={href}
                      className="group relative h-full rounded-[20px] border border-[#E5E7EB] p-5 transition hover:-translate-y-1 hover:border-[#FDBA74] hover:bg-[#FFF7ED] dark:border-[#26334E] dark:hover:border-[#F97316]/50 dark:hover:bg-[#F97316]/10 hover:shadow-[0_16px_34px_-20px_rgba(249,115,22,0.55)]"
                    >
                      <ArrowUpRight size={16} className="absolute right-4 top-4 text-[#9CA3AF] dark:text-[#71809C] transition group-hover:text-[#F97316]" />
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#F97316] ring-1 ring-[#FFEDD5] dark:bg-[#F97316]/10 dark:ring-[#F97316]/25 transition group-hover:bg-white dark:group-hover:bg-[#F97316]/20">
                        <Icon size={22} />
                      </span>
                      <p className="mt-3.5 text-sm font-bold text-[#111827] dark:text-[#F3F4F6]">{label}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#6B7280] dark:text-[#94A3B8]">{description}</p>
                    </Link>
                  ))}
                </div>
              </section>
            </div>
          </Reveal>
        )}
      </main>
      <Footer />
    </div>
  );
}
