"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import LanguageToggle from "./LanguageToggle";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { translations } from "@/lib/i18n";

type Props = {
  restaurantName: string;
};

export default function Header({ restaurantName }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const { language } = useLanguage();
  const t = translations[language];

  const NAV_LINKS = [
    { href: "/", label: t.home },
    { href: "/menu", label: t.menu },
    { href: "/about", label: t.about },
    { href: "/contact", label: t.contact },
  ];

  return (
    <header className="bg-midnight sticky top-0 z-40 border-b border-charcoal">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link
          href="/"
          className="font-display text-lg text-cream tracking-[0.2em] uppercase hover:text-gold transition-colors"
        >
          {restaurantName}
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-6">
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={`text-sm tracking-wide transition-colors ${
                pathname === href
                  ? "text-gold"
                  : "text-warm-gray hover:text-gold"
              }`}
            >
              {label}
            </Link>
          ))}
          <Link
            href="/order"
            className="bg-gold text-midnight text-xs font-semibold px-5 py-2 rounded-sm uppercase tracking-[0.15em] hover:bg-[#b8943c] transition-colors"
          >
            {t.orderTakeaway}
          </Link>
          <LanguageToggle />
        </nav>

        {/* Mobile hamburger */}
        <button
          className="md:hidden p-2 text-warm-gray hover:text-gold transition-colors"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Toggle menu"
        >
          {menuOpen ? (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="md:hidden bg-midnight border-t border-charcoal px-4 py-5 flex flex-col gap-4">
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setMenuOpen(false)}
              className={`text-base tracking-wide py-1 transition-colors ${
                pathname === href ? "text-gold" : "text-warm-gray hover:text-gold"
              }`}
            >
              {label}
            </Link>
          ))}
          <Link
            href="/order"
            onClick={() => setMenuOpen(false)}
            className="bg-gold text-midnight text-center text-sm font-semibold px-4 py-2.5 uppercase tracking-[0.15em] hover:bg-[#b8943c] transition-colors rounded-sm"
          >
            {t.orderTakeaway}
          </Link>
          <div className="pt-1">
            <LanguageToggle />
          </div>
        </div>
      )}
    </header>
  );
}
