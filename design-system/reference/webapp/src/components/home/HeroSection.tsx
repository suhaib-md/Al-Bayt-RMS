"use client";

import Image from "next/image";
import Link from "next/link";
import type { RestaurantInfo } from "@/types/sanity";
import { urlFor } from "@/lib/sanity/image";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { translations } from "@/lib/i18n";

type Props = {
  info: RestaurantInfo;
};

export default function HeroSection({ info }: Props) {
  const { language } = useLanguage();
  const t = translations[language];
  const heroImage = info.heroImages?.[0];

  return (
    <section className="relative min-h-[80vh] flex items-center justify-center overflow-hidden bg-midnight">
      {heroImage && (
        <Image
          src={urlFor(heroImage).width(1200).height(800).url()}
          alt={`${info.name} restaurant`}
          fill
          className="object-cover opacity-30"
          priority
          placeholder="blur"
          blurDataURL={urlFor(heroImage).width(20).height(14).blur(10).url()}
        />
      )}

      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-linear-to-b from-midnight/50 to-midnight/80" />

      {/* Decorative top line */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-16 bg-linear-to-b from-transparent to-gold/60" />

      {/* Banana leaf decorative elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
        {/* Bottom-left leaf */}
        <svg
          viewBox="0 0 500 200"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute -bottom-6 -left-28 w-[520px] text-gold opacity-[0.13] -rotate-[15deg]"
        >
          <path
            d="M 10,100 C 80,30 220,8 380,38 C 440,50 492,76 495,100 C 492,124 440,150 380,162 C 220,192 80,170 10,100 Z"
            stroke="currentColor" strokeWidth="1" fill="currentColor" fillOpacity="0.07"
          />
          <path d="M 10,100 Q 250,97 495,100" stroke="currentColor" strokeWidth="1.5" fill="none" />
          <line x1="70" y1="87" x2="50" y2="50" stroke="currentColor" strokeWidth="0.7" />
          <line x1="115" y1="75" x2="102" y2="35" stroke="currentColor" strokeWidth="0.7" />
          <line x1="165" y1="65" x2="162" y2="22" stroke="currentColor" strokeWidth="0.7" />
          <line x1="220" y1="60" x2="225" y2="16" stroke="currentColor" strokeWidth="0.7" />
          <line x1="275" y1="58" x2="283" y2="14" stroke="currentColor" strokeWidth="0.7" />
          <line x1="330" y1="59" x2="342" y2="18" stroke="currentColor" strokeWidth="0.7" />
          <line x1="378" y1="65" x2="394" y2="32" stroke="currentColor" strokeWidth="0.7" />
          <line x1="420" y1="74" x2="440" y2="48" stroke="currentColor" strokeWidth="0.7" />
          <line x1="70" y1="113" x2="50" y2="150" stroke="currentColor" strokeWidth="0.7" />
          <line x1="115" y1="125" x2="102" y2="165" stroke="currentColor" strokeWidth="0.7" />
          <line x1="165" y1="135" x2="162" y2="178" stroke="currentColor" strokeWidth="0.7" />
          <line x1="220" y1="140" x2="225" y2="184" stroke="currentColor" strokeWidth="0.7" />
          <line x1="275" y1="142" x2="283" y2="186" stroke="currentColor" strokeWidth="0.7" />
          <line x1="330" y1="141" x2="342" y2="182" stroke="currentColor" strokeWidth="0.7" />
          <line x1="378" y1="135" x2="394" y2="168" stroke="currentColor" strokeWidth="0.7" />
          <line x1="420" y1="126" x2="440" y2="152" stroke="currentColor" strokeWidth="0.7" />
        </svg>

        {/* Top-right leaf */}
        <svg
          viewBox="0 0 500 200"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute -top-6 -right-28 w-[520px] text-gold opacity-[0.13] rotate-[165deg]"
        >
          <path
            d="M 10,100 C 80,30 220,8 380,38 C 440,50 492,76 495,100 C 492,124 440,150 380,162 C 220,192 80,170 10,100 Z"
            stroke="currentColor" strokeWidth="1" fill="currentColor" fillOpacity="0.07"
          />
          <path d="M 10,100 Q 250,97 495,100" stroke="currentColor" strokeWidth="1.5" fill="none" />
          <line x1="70" y1="87" x2="50" y2="50" stroke="currentColor" strokeWidth="0.7" />
          <line x1="115" y1="75" x2="102" y2="35" stroke="currentColor" strokeWidth="0.7" />
          <line x1="165" y1="65" x2="162" y2="22" stroke="currentColor" strokeWidth="0.7" />
          <line x1="220" y1="60" x2="225" y2="16" stroke="currentColor" strokeWidth="0.7" />
          <line x1="275" y1="58" x2="283" y2="14" stroke="currentColor" strokeWidth="0.7" />
          <line x1="330" y1="59" x2="342" y2="18" stroke="currentColor" strokeWidth="0.7" />
          <line x1="378" y1="65" x2="394" y2="32" stroke="currentColor" strokeWidth="0.7" />
          <line x1="420" y1="74" x2="440" y2="48" stroke="currentColor" strokeWidth="0.7" />
          <line x1="70" y1="113" x2="50" y2="150" stroke="currentColor" strokeWidth="0.7" />
          <line x1="115" y1="125" x2="102" y2="165" stroke="currentColor" strokeWidth="0.7" />
          <line x1="165" y1="135" x2="162" y2="178" stroke="currentColor" strokeWidth="0.7" />
          <line x1="220" y1="140" x2="225" y2="184" stroke="currentColor" strokeWidth="0.7" />
          <line x1="275" y1="142" x2="283" y2="186" stroke="currentColor" strokeWidth="0.7" />
          <line x1="330" y1="141" x2="342" y2="182" stroke="currentColor" strokeWidth="0.7" />
          <line x1="378" y1="135" x2="394" y2="168" stroke="currentColor" strokeWidth="0.7" />
          <line x1="420" y1="126" x2="440" y2="152" stroke="currentColor" strokeWidth="0.7" />
        </svg>
      </div>

      {/* Content */}
      <div className="relative z-10 text-center px-4 max-w-2xl mx-auto">
        <p className="text-gold text-xs tracking-[0.5em] uppercase mb-5 font-light">
          Vellore · Est. 2026
        </p>

        <h1 className="font-display text-5xl md:text-7xl font-normal text-cream mb-2 tracking-[0.15em] uppercase drop-shadow-lg">
          {info.name}
        </h1>

        {info.tagline && (
          <p className="text-xs md:text-sm text-gold tracking-[0.3em] uppercase mb-8 font-light">
            {info.tagline}
          </p>
        )}

        {/* Decorative divider */}
        <div className="flex items-center justify-center gap-4 mb-8">
          <div className="h-px w-12 bg-gold/50" />
          <div className="w-1 h-1 rounded-full bg-gold/50" />
          <div className="h-px w-12 bg-gold/50" />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/menu"
            className="bg-gold text-midnight font-semibold px-8 py-3 uppercase tracking-[0.15em] text-xs hover:bg-[#b8943c] transition-colors shadow-lg"
          >
            {t.viewMenu}
          </Link>
          <Link
            href="/order"
            className="border border-cream/60 text-cream font-semibold px-8 py-3 uppercase tracking-[0.15em] text-xs hover:bg-cream/10 transition-colors"
          >
            {t.orderTakeaway}
          </Link>
        </div>
      </div>
    </section>
  );
}
