"use client";

import { LANGUAGE_LABELS } from "@/lib/i18n";
import { useLanguage } from "@/components/providers/LanguageProvider";

export default function LanguageToggle() {
  const { language, toggleLanguage } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      className="rounded-sm border border-gold/40 px-3 py-1 text-xs font-semibold text-gold tracking-wider uppercase transition-colors hover:bg-gold/10"
      aria-label="Toggle language"
    >
      {LANGUAGE_LABELS[language]}
    </button>
  );
}
