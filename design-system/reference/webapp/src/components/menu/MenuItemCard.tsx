"use client";

import Image from "next/image";
import type { MenuItem } from "@/types/sanity";
import { urlFor } from "@/lib/sanity/image";
import { formatPrice } from "@/lib/formatPrice";
import { MENU_ITEM_TAGS } from "@/lib/constants";
import { useLanguage } from "@/components/providers/LanguageProvider";
import DietaryDot from "./DietaryDot";

type Props = {
  item: MenuItem;
  showRegional?: boolean;
};

export default function MenuItemCard({ item, showRegional = false }: Props) {
  const { language } = useLanguage();
  const isOutOfStock = item.isAvailable === false;
  const shouldShowRegional = showRegional || language === "ta";

  return (
    <div
      className={`flex gap-3 p-3 border transition-all ${
        isOutOfStock
          ? "bg-sand/40 border-sand opacity-60"
          : "bg-white border-sand hover:border-gold/40 hover:shadow-sm"
      }`}
    >
      {item.image && (
        <div className="relative w-20 h-20 shrink-0 overflow-hidden bg-sand">
          <Image
            src={urlFor(item.image).width(160).height(160).url()}
            alt={item.name}
            fill
            className="object-cover"
            sizes="80px"
            loading="lazy"
          />
          {isOutOfStock && (
            <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
              <span className="text-xs font-semibold text-charcoal text-center leading-tight px-1">
                Out of Stock
              </span>
            </div>
          )}
        </div>
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <DietaryDot isVeg={item.isVeg} />
            <div className="min-w-0">
              <h3 className={`font-display font-normal text-sm leading-tight ${isOutOfStock ? "text-warm-gray" : "text-midnight"}`}>
                {item.name}
              </h3>
              {shouldShowRegional && item.nameRegional && (
                <p className="text-xs text-warm-gray mt-0.5">{item.nameRegional}</p>
              )}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <span className={`font-semibold text-sm ${isOutOfStock ? "text-warm-gray" : "text-gold"}`}>
              {formatPrice(item.price)}
            </span>
            {isOutOfStock && !item.image && (
              <span className="text-xs bg-sand text-warm-gray px-1.5 py-0.5">Out of Stock</span>
            )}
          </div>
        </div>

        {item.description && (
          <p className="text-xs text-warm-gray mt-1 line-clamp-2 leading-relaxed">
            {item.description}
          </p>
        )}

        {item.tags && item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {item.tags.map((tag) => {
              const tagConfig = MENU_ITEM_TAGS[tag];
              return tagConfig ? (
                <span key={tag} className={`text-xs px-1.5 py-0.5 font-medium ${tagConfig.color}`}>
                  {tagConfig.label}
                </span>
              ) : null;
            })}
          </div>
        )}
      </div>
    </div>
  );
}
