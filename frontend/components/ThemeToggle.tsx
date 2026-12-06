"use client";

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";

/**
 * Dark / light theme toggle for the header. The theme itself is a `dark`
 * class on <html> (applied before first paint by the inline script in
 * app/layout.tsx from the same localStorage key); this button flips the
 * class and persists the choice.
 *
 * The switch is animated with the same circular reveal as Ahsan's
 * portfolio: a circle expands from the button and covers the viewport,
 * with the NEW theme inside the circle and the old theme outside it
 * (View Transitions API). Where the API is unsupported, where the user
 * prefers reduced motion, or while a PDF report capture is running
 * (lib/report.ts lifts the `dark` class itself during capture), the
 * theme simply flips instantly.
 */
export const THEME_KEY = "medvision-theme";

export default function ThemeToggle() {
  // Starts as light to match the server render; corrected on mount from
  // the class the pre-paint script already applied to <html>.
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const applyTheme = () => {
      const next = !dark;
      setDark(next);
      document.documentElement.classList.toggle("dark", next);
      try {
        localStorage.setItem(THEME_KEY, next ? "dark" : "light");
      } catch {
        /* storage unavailable — the class flip above still applies */
      }
    };

    const doc = document as Document & {
      startViewTransition?: (callback: () => void) => {
        ready: Promise<void>;
      };
    };
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const capturing = document.documentElement.hasAttribute(
      "data-report-capture"
    );
    if (!doc.startViewTransition || reduceMotion || capturing) {
      applyTheme();
      return;
    }

    // Circle origin: the click point (keyboard clicks report 0,0 — fall
    // back to the button's centre).
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX || rect.left + rect.width / 2;
    const y = event.clientY || rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = doc.startViewTransition(() => {
      flushSync(applyTheme);
    });
    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 650,
            easing: "ease-in-out",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {
        /* transition skipped — the theme has already changed */
      });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#374151] transition hover:bg-[#FFF7ED] hover:text-[#EA580C] dark:text-[#CBD3E1] dark:hover:bg-white/10 dark:hover:text-[#FB923C]"
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
