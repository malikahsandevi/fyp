import Logo from "./Logo";
import { ScrollLock } from "@/lib/useScrollLock";

/**
 * Branded loading screen: the MedVision mark large and centred, its ECG
 * line drawing itself on a loop (CSS — see .brand-ecg-line in globals.css),
 * the wordmark, and a slim orange indeterminate bar sweeping underneath.
 *
 * It is a pure loading state (root app/loading.tsx): shown only while the
 * route actually loads, with no timer of its own, so it can never trap the
 * user on a splash screen. Under prefers-reduced-motion every animation
 * stops and the static mark remains. Colours match the app themes
 * (light #FFF9F3 / dark #0B1526).
 */
export default function BrandLoader() {
  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FFF9F3] dark:bg-[#0B1526]"
      role="status"
      aria-label="Loading MedVision AI"
    >
      {/* Full-screen overlay: the page behind it must not scroll while
          it is shown. (It is a loading screen, not a popup — nothing
          dismisses it; it unmounts when the route is ready.) */}
      <ScrollLock />
      <div className="brand-logo-pulse">
        <Logo size={96} animated />
      </div>
      <p className="mt-6 text-[26px] font-extrabold tracking-tight text-[#0F1E33] dark:text-white">
        Med Vision <span className="text-[#F97316]">AI</span>
      </p>
      <div
        className="mt-7 h-1 w-44 overflow-hidden rounded-full bg-[#FFEDD5] dark:bg-white/10"
        aria-hidden="true"
      >
        <div className="brand-bar-fill h-full w-1/3 rounded-full bg-[#F97316]" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
