import Link from "next/link";
import { Github, Linkedin, Youtube } from "lucide-react";
import { LogoLockup } from "./Logo";

const links = [
  { label: "Home", href: "/" },
  { label: "Features", href: "/#features" },
  { label: "Analyze", href: "/#analyze" },
  { label: "About", href: "/#about" },
  { label: "History", href: "/history" },
  { label: "Contact", href: "/#contact" },
];

export default function Footer() {
  return (
    <footer id="contact" className="relative bg-[#0F1E33] text-white">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#F97316] via-[#FB923C] to-[#F97316]" aria-hidden="true" />
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-10 gap-y-8 px-5 py-12 lg:px-8">
        <div>
          <LogoLockup light />
          <p className="mt-2.5 text-sm text-white/65">Smarter Diagnosis. Healthier Tomorrow.</p>
        </div>
        <nav className="mx-auto flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium" aria-label="Footer">
          {links.map((l, i) => (
            <span key={l.label} className="flex items-center gap-5">
              {i > 0 && <span className="text-white/20">|</span>}
              <Link href={l.href} className="py-1 transition hover:text-[#FB923C]">
                {l.label}
              </Link>
            </span>
          ))}
        </nav>
        <div className="flex gap-3">
          {[
            { label: "GitHub", Icon: Github },
            { label: "YouTube", Icon: Youtube },
            { label: "LinkedIn", Icon: Linkedin },
          ].map(({ label, Icon }) => (
            <a
              key={label}
              href="#"
              aria-label={label}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition hover:-translate-y-0.5 hover:bg-[#F97316]"
            >
              <Icon size={17} />
            </a>
          ))}
        </div>
      </div>
      <p className="border-t border-white/10 py-5 text-center text-xs text-white/55">
        © 2026 Med Vision AI. All Rights Reserved.
      </p>
    </footer>
  );
}
