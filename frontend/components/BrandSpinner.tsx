import Logo from "./Logo";

/**
 * Inline brand loading indicator — the small-context form of BrandLoader:
 * the same MedVision mark with its ECG line drawing itself on a loop
 * (CSS .brand-ecg-line), plus, at section level, the same slim orange
 * indeterminate bar that sweeps under the full-screen loader.
 *
 * This is the ONLY spinner-style indicator in the app: buttons use the
 * bare mark (size ~16–20), section/page waits add the bar. Under
 * prefers-reduced-motion the ECG animation stops and the static mark
 * remains (handled by the reduce block in globals.css).
 */
export default function BrandSpinner({
  size = 40,
  bar = false,
  label = "Loading…",
}: {
  size?: number;
  bar?: boolean;
  label?: string;
}) {
  return (
    <span
      className="inline-flex flex-col items-center justify-center gap-2.5"
      role="status"
      aria-label={label}
    >
      <Logo size={size} animated />
      {bar && (
        <span
          className="block h-1 overflow-hidden rounded-full bg-[#FFEDD5] dark:bg-white/10"
          style={{ width: Math.max(96, size * 3) }}
          aria-hidden="true"
        >
          <span className="brand-bar-fill block h-full w-1/3 rounded-full bg-[#F97316]" />
        </span>
      )}
      <span className="sr-only">{label}</span>
    </span>
  );
}
