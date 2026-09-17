"use client";

import { useEffect, useRef, useState } from "react";
import type { MenuCategory } from "@/types/sanity";
import { useLanguage } from "@/components/providers/LanguageProvider";

type Props = {
  categories: MenuCategory[];
};

export default function CategoryNav({ categories }: Props) {
  const { language } = useLanguage();
  const [activeSlug, setActiveSlug] = useState<string>(
    categories[0]?.slug.current ?? ""
  );
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    categories.forEach((cat) => {
      const el = document.getElementById(cat.slug.current);
      if (!el) return;
      const observer = new IntersectionObserver(
        ([entry]) => { if (entry.isIntersecting) setActiveSlug(cat.slug.current); },
        { rootMargin: "-30% 0px -60% 0px", threshold: 0 }
      );
      observer.observe(el);
      observers.push(observer);
    });
    return () => observers.forEach((o) => o.disconnect());
  }, [categories]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const activeBtn = nav.querySelector(`[data-slug="${activeSlug}"]`) as HTMLElement;
    if (activeBtn) activeBtn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [activeSlug]);

  function scrollToSection(slug: string) {
    document.getElementById(slug)?.scrollIntoView({ behavior: "smooth" });
    setActiveSlug(slug);
  }

  return (
    <div ref={navRef} className="flex gap-2 overflow-x-auto scrollbar-hide px-4 pb-2">
      {categories.map((cat) => {
        const isActive = activeSlug === cat.slug.current;
        return (
          <button
            key={cat._id}
            data-slug={cat.slug.current}
            onClick={() => scrollToSection(cat.slug.current)}
            className={`shrink-0 px-4 py-1.5 text-xs font-medium uppercase tracking-[0.12em] transition-all ${
              isActive
                ? "bg-gold text-midnight shadow-sm"
                : "bg-sand text-charcoal hover:bg-[#ddd0b8]"
            }`}
          >
            {language === "ta" && cat.nameRegional ? cat.nameRegional : cat.name}
          </button>
        );
      })}
    </div>
  );
}
