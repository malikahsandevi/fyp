"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogOut } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import { LogoLockup } from "./Logo";
import { clearSession, getStoredUser, getToken, SESSION_EVENT, type AuthUser } from "@/lib/auth";

const nav = [
  { label: "Home", href: "/" },
  { label: "Features", href: "/#features" },
  { label: "Analyze", href: "/#analyze" },
  { label: "About", href: "/#about" },
  { label: "History", href: "/history" },
  { label: "Contact", href: "/#contact" },
];

const SECTION_IDS = ["features", "analyze", "about", "contact"] as const;

const SPY_LINE_MIN_PX = 120;
const SPY_LINE_RATIO = 0.4;

function sectionIdOf(href: string): string | null {
  return href.startsWith("/#") ? href.slice(2) : null;
}

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const isHome = pathname === "/";

  const [activeSection, setActiveSection] = useState<string | null>(null);
  const pinRef = useRef<{ id: string | null; until: number } | null>(null);

  const recomputeActive = useCallback(() => {
    const line = Math.max(SPY_LINE_MIN_PX, Math.round(window.innerHeight * SPY_LINE_RATIO));
    let current: string | null = null;
    for (const id of SECTION_IDS) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= line) current = id;
    }
    const atBottom =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 4;
    const pin = pinRef.current;
    if (atBottom) {
      if (pin && (pin.id === "about" || pin.id === "contact")) {
        setActiveSection(pin.id);
        return;
      }
      setActiveSection("contact");
      return;
    }
    if (pin) {
      if (Date.now() < pin.until) {
        if (pin.id === current) {
          pinRef.current = null;
        } else {
          setActiveSection(pin.id);
          return;
        }
      } else {
        pinRef.current = null;
      }
    }
    setActiveSection(current);
  }, []);

  const pinSection = useCallback((id: string | null, durationMs: number) => {
    pinRef.current = { id, until: Date.now() + durationMs };
    setActiveSection(id);
  }, []);

  useEffect(() => {
    const sync = () => setUser(getToken() ? getStoredUser() : null);
    sync();
    window.addEventListener(SESSION_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SESSION_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [pathname]);

  useEffect(() => {
    if (!isHome) return;
    const applyHash = () => {
      const id = window.location.hash.replace("#", "");
      if ((SECTION_IDS as readonly string[]).includes(id)) pinSection(id, 3000);
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    window.addEventListener("popstate", applyHash);
    return () => {
      window.removeEventListener("hashchange", applyHash);
      window.removeEventListener("popstate", applyHash);
    };
  }, [isHome, pinSection]);

  useEffect(() => {
    if (!isHome) return;
    window.addEventListener("scroll", recomputeActive, { passive: true });
    window.addEventListener("resize", recomputeActive);
    recomputeActive();
    return () => {
      window.removeEventListener("scroll", recomputeActive);
      window.removeEventListener("resize", recomputeActive);
    };
  }, [isHome, recomputeActive]);

  function isActive(item: (typeof nav)[number]): boolean {
    const sectionId = sectionIdOf(item.href);
    if (sectionId) return isHome && activeSection === sectionId;
    if (item.href === "/") return isHome && activeSection === null;
    return pathname === item.href;
  }

  function handleNavClick(item: (typeof nav)[number]) {
    if (!isHome) return;
    const sectionId = sectionIdOf(item.href);
    if (sectionId) pinSection(sectionId, 1600);
    else if (item.href === "/") pinSection(null, 1600);
  }

  function logout() {
    clearSession();
    setUser(null);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-50 border-b border-[#E5E7EB] bg-white/85 dark:border-[#26334E] dark:bg-[#0F1E33]/85 shadow-[0_6px_24px_-18px_rgba(17,24,39,0.35)] backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-5 lg:px-8">
        <Link href="/" aria-label="MedVision AI home" className="shrink-0">
          <LogoLockup />
        </Link>
        <nav className="hidden items-center gap-1 xl:flex" aria-label="Primary">
          {nav.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => handleNavClick(item)}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-4 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-[#F97316] text-white shadow-[0_10px_22px_-10px_rgba(249,115,22,0.9)]"
                    : "text-[#374151] dark:text-[#CBD3E1] hover:bg-[#FFF7ED] hover:text-[#EA580C] dark:hover:bg-[#F97316]/10 dark:hover:text-[#FB923C]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex shrink-0 items-center gap-2.5">
          <ThemeToggle />
          {user ? (
            <>
              <Link
                href="/profile"
                className="hidden max-w-[160px] items-center gap-2 truncate rounded-full bg-[#FFF7ED] px-4 py-2.5 text-sm font-bold text-[#111827] dark:text-[#F3F4F6] ring-1 ring-[#FFEDD5] transition hover:bg-[#FFEDD5] dark:bg-[#F97316]/10 dark:ring-[#F97316]/25 dark:hover:bg-[#F97316]/20 sm:flex"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F97316] text-[11px] font-black text-white">
                  {user.name.trim().charAt(0).toUpperCase()}
                </span>
                <span className="truncate">{user.name}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                aria-label="Logout"
                className="flex items-center gap-2 rounded-full bg-[#0F1E33] px-3.5 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(15,30,51,0.8)] transition hover:-translate-y-px hover:bg-[#1B3355] sm:px-5"
              >
                <LogOut size={15} /> <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-2 rounded-full bg-[#F97316] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(249,115,22,0.9)] transition hover:-translate-y-px hover:bg-[#EA580C]"
            >
              Login
            </Link>
          )}
        </div>
      </div>
      <nav className="flex items-center gap-1 overflow-x-auto border-t border-[#F3F4F6] dark:border-[#26334E] px-4 py-2 xl:hidden" aria-label="Primary mobile">
        {nav.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            onClick={() => handleNavClick(item)}
            aria-current={isActive(item) ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold transition ${
              isActive(item) ? "bg-[#F97316] text-white" : "text-[#374151] dark:text-[#CBD3E1] hover:bg-[#FFF7ED] hover:text-[#EA580C] dark:hover:bg-[#F97316]/10 dark:hover:text-[#FB923C]"
            }`}
          >
            {item.label}
          </Link>
        ))}
        {user ? (
          <>
            <Link href="/profile" className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold text-[#374151] dark:text-[#CBD3E1] transition hover:bg-[#FFF7ED] hover:text-[#EA580C] dark:hover:bg-[#F97316]/10 dark:hover:text-[#FB923C]">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F97316] text-[10px] font-black text-white">
                {user.name.trim().charAt(0).toUpperCase()}
              </span>
              {user.name}
            </Link>
            <button type="button" onClick={logout} className="whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold text-[#374151] dark:text-[#CBD3E1] transition hover:bg-[#FFF7ED] hover:text-[#EA580C] dark:hover:bg-[#F97316]/10 dark:hover:text-[#FB923C]">
              Logout
            </button>
          </>
        ) : (
          <Link href="/login" className="whitespace-nowrap rounded-full bg-[#F97316] px-4 py-2 text-[13px] font-bold text-white shadow-[0_10px_24px_-10px_rgba(249,115,22,0.9)] transition hover:bg-[#EA580C]">
            Login
          </Link>
        )}
      </nav>
    </header>
  );
}
