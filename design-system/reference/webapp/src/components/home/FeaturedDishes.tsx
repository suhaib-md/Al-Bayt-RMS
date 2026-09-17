"use client";

import Image from "next/image";
import Link from "next/link";
import type { MenuItem } from "@/types/sanity";
import { urlFor } from "@/lib/sanity/image";
import { formatPrice } from "@/lib/formatPrice";
import DietaryDot from "@/components/menu/DietaryDot";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { translations } from "@/lib/i18n";

type Props = {
  items: MenuItem[];
};

export default function FeaturedDishes({ items }: Props) {
  const { language } = useLanguage();
  const t = translations[language];

  if (!items?.length) return null;

  return (
    <section className="py-14 px-4 max-w-5xl mx-auto">
      <div className="text-center mb-10">
        <p className="text-terracotta text-xs tracking-[0.4em] uppercase mb-3">
          Our Specialities
        </p>
        <h2 className="font-display text-3xl font-normal text-midnight mb-3">
          {t.featuredDishes}
        </h2>
        <div className="flex items-center justify-center gap-3">
          <div className="h-px w-8 bg-gold/50" />
          <div className="w-1 h-1 rounded-full bg-gold" />
          <div className="h-px w-8 bg-gold/50" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((item) => (
          <div
            key={item._id}
            className="bg-white rounded-sm border border-sand overflow-hidden hover:shadow-md hover:border-gold/30 transition-all"
          >
            {item.image ? (
              <div className="relative h-48 bg-sand">
                <Image
                  src={urlFor(item.image).width(400).height(280).url()}
                  alt={item.name}
                  fill
                  className="object-cover"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                />
              </div>
            ) : (
              <div className="h-48 bg-sand flex items-center justify-center">
                <span className="text-4xl opacity-40">🍽️</span>
              </div>
            )}

            <div className="p-4">
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <DietaryDot isVeg={item.isVeg} />
                  <h3 className="font-display font-normal text-midnight text-sm leading-tight truncate">
                    {language === "ta" && item.nameRegional ? item.nameRegional : item.name}
                  </h3>
                </div>
                <span className="font-semibold text-gold text-sm shrink-0">
                  {formatPrice(item.price)}
                </span>
              </div>
              {item.description && (
                <p className="text-xs text-warm-gray mt-1 line-clamp-2 leading-relaxed">
                  {item.description}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="text-center mt-10">
        <Link
          href="/menu"
          className="inline-block border border-midnight text-midnight font-semibold px-8 py-2.5 text-xs uppercase tracking-[0.15em] hover:bg-midnight hover:text-cream transition-colors"
        >
          {t.viewFullMenu} →
        </Link>
      </div>
    </section>
  );
}
