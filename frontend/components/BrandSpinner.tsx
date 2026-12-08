import Logo from "./Logo";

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
