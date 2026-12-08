"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useScrollLock } from "@/lib/useScrollLock";

/**
 * Custom dropdown in the MedVision design — replaces the native <select>
 * (whose open list is rendered by the OS, outside the site's styling).
 * Button + listbox pattern: focus stays on the button, the highlighted
 * option is exposed via aria-activedescendant, arrow keys move it,
 * Enter/Space selects, Escape closes, and an outside click dismisses.
 */
type CustomSelectProps<T extends string> = {
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
};

export default function CustomSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className,
}: CustomSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Popup rule: while the listbox is open the page behind it must not
  // scroll (the panel is anchored to the button — a scrolling page
  // would detach it). Dismissal stays as built for a form control:
  // an outside pointer-down or Escape closes it.
  useScrollLock(open);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  // Dismiss on any pointer-down outside the component.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open ]);

  function openMenu() {
    setActiveIndex(Math.max(0, options.indexOf(value)));
    setOpen(true);
  }

  function select(index: number) {
    const opt = options[index];
    if (opt !== undefined) onChange(opt);
    setOpen(false);
    buttonRef.current?.focus();
  }

  function onButtonKeyDown(e: React.KeyboardEvent) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActiveIndex((i) => Math.min(options.length - 1, i + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
        break;
      case "Home":
        e.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        e.preventDefault();
        setActiveIndex(options.length - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        select(activeIndex);
        break;
      case "Escape":
        e.preventDefault();
        setOpen(false);
        break;
      case "Tab":
        setOpen(false);
        break;
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className ?? ""}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-opt-${activeIndex}` : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onButtonKeyDown}
        className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-full border border-[#E5E7EB] bg-white py-2.5 pl-4 pr-3 dark:border-[#26334E] dark:bg-[#14213D] dark:hover:border-[#F97316]/60 text-sm font-semibold text-[#374151] shadow-sm outline-none transition hover:border-[#FDBA74] focus:border-[#F97316]"
      >
        <span className="truncate">{value}</span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-[#F97316] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white p-1.5 dark:border-[#26334E] dark:bg-[#16283F] shadow-[0_24px_48px_-20px_rgba(17,24,39,0.35)]"
        >
          {options.map((opt, i) => {
            const selected = opt === value;
            const active = i === activeIndex;
            return (
              <li
                key={opt}
                id={`${listId}-opt-${i}`}
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActiveIndex(i)}
                onClick={() => select(i)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  selected ? "text-[#EA580C] dark:text-[#FB923C]" : "text-[#374151] dark:text-[#CBD3E1]"
                } ${active ? "bg-[#FFF7ED] dark:bg-[#F97316]/10" : ""}`}
              >
                <span>{opt}</span>
                {selected && <Check size={15} className="shrink-0 text-[#F97316]" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
