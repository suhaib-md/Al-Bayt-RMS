"use client";

import Link from "next/link";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { translations } from "@/lib/i18n";

type Props = {
  content?: string;
};

export default function AboutBlurb({ content }: Props) {
  const { language } = useLanguage();
  const t = translations[language];

  if (!content) return null;

  return (
    <section className="bg-midnight py-16 px-4">
      <div className="max-w-2xl mx-auto text-center">
        <p className="text-terracotta text-xs tracking-[0.4em] uppercase mb-4">
          Heritage · Feast · Family
        </p>
        <h2 className="font-display text-3xl font-normal text-cream mb-5">
          {t.ourStory}
        </h2>
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="h-px w-8 bg-gold/40" />
          <span className="text-gold text-lg font-display">ب</span>
          <div className="h-px w-8 bg-gold/40" />
        </div>
        <p className="text-warm-gray leading-relaxed text-sm mb-7">{content}</p>
        <Link
          href="/about"
          className="inline-block border border-gold/60 text-gold text-xs uppercase tracking-[0.2em] px-6 py-2.5 hover:bg-gold/10 transition-colors"
        >
          {t.readMore} →
        </Link>
      </div>
    </section>
  );
}
