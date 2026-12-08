"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogOut, Menu, X } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import { LogoLockup } from "./Logo";
import { ScrollLock } from "@/lib/useScrollLock";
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
  const [menuOpen, setMenuOpen] = useState(false);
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
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 1280) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [menuOpen]);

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
    setMenuOpen(false);
    if (!isHome) return;
    const sectionId = sectionIdOf(item.href);
    if (sectionId) pinSection(sectionId, 1600);
    else if (item.href === "/") pinSection(null, 1600);
  }

  function logout() {
    setMenuOpen(false);
    clearSession();
    setUser(null);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-50 border-b border-[#E5E7EB] bg-white/85 dark:border-[#26334E] dark:bg-[#0F1E33]/85 shadow-[0_6px_24px_-18px_rgba(17,24,39,0.35)] backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-5 lg:px-8">
        <Link href="/" aria-label="MedVision AI home" className="flex min-h-[44px] shrink-0 items-center">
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
                className={`flex min-h-[44px] items-center rounded-full px-4 text-sm font-semibold transition ${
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
          <div className="hidden items-center gap-2.5 xl:flex">
            {user ? (
              <>
                <Link
                  href="/profile"
                  className="flex min-h-[44px] max-w-[160px] items-center gap-2 truncate rounded-full bg-[#FFF7ED] px-4 text-sm font-bold text-[#111827] dark:text-[#F3F4F6] ring-1 ring-[#FFEDD5] transition hover:bg-[#FFEDD5] dark:bg-[#F97316]/10 dark:ring-[#F97316]/25 dark:hover:bg-[#F97316]/20"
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
                  className="flex min-h-[44px] items-center gap-2 rounded-full bg-[#0F1E33] px-3.5 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(15,30,51,0.8)] transition hover:-translate-y-px hover:bg-[#1B3355] sm:px-5"
                >
                  <LogOut size={15} /> <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="flex min-h-[44px] items-center gap-2 rounded-full bg-[#F97316] px-5 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(249,115,22,0.9)] transition hover:-translate-y-px hover:bg-[#EA580C]"
              >
                Login
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-panel"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#374151] transition hover:bg-[#FFF7ED] hover:text-[#EA580C] dark:text-[#CBD3E1] dark:hover:bg-white/10 dark:hover:text-[#FB923C] xl:hidden"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      {menuOpen && (
        <>
          <ScrollLock />
          <nav
            id="mobile-nav-panel"
            aria-label="Primary mobile"
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-72px)] overflow-y-auto border-b border-[#E5E7EB] bg-white px-4 py-3 shadow-[0_24px_40px_-20px_rgba(17,24,39,0.4)] dark:border-[#26334E] dark:bg-[#0F1E33] xl:hidden"
          >
            <ul className="flex flex-col">
              {nav.map((item) => {
                const active = isActive(item);
                return (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      onClick={() => handleNavClick(item)}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[48px] items-center rounded-xl px-4 text-[15px] font-semibold transition ${
                        active
                          ? "bg-[#F97316] text-white"
                          : "text-[#374151] dark:text-[#CBD3E1] hover:bg-[#FFF7ED] hover:text-[#EA580C] dark:hover:bg-[#F97316]/10 dark:hover:text-[#FB923C]"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 border-t border-[#F3F4F6] pt-3 dark:border-[#26334E]">
              {user ? (
                <div className="flex flex-col">
                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[48px] items-center gap-2.5 rounded-xl px-4 text-[15px] font-semibold text-[#374151] transition hover:bg-[#FFF7ED] hover:text-[#EA580C] dark:text-[#CBD3E1] dark:hover:bg-[#F97316]/10 dark:hover:text-[#FB923C]"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F97316] text-[11px] font-black text-white">
                      {user.name.trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="truncate">{user.name}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    className="flex min-h-[48px] items-center gap-2.5 rounded-xl px-4 text-left text-[15px] font-semibold text-[#374151] transition hover:bg-[#FFF7ED] hover:text-[#EA580C] dark:text-[#CBD3E1] dark:hover:bg-[#F97316]/10 dark:hover:text-[#FB923C]"
                  >
                    <LogOut size={17} /> Logout
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[48px] items-center justify-center rounded-full bg-[#F97316] text-[15px] font-bold text-white shadow-[0_10px_24px_-10px_rgba(249,115,22,0.9)] transition hover:bg-[#EA580C]"
                >
                  Login
                </Link>
              )}
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
