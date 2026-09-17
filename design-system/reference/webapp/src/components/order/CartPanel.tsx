"use client";

import type { CartItem } from "@/types/cart";
import { formatPrice } from "@/lib/formatPrice";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { translations } from "@/lib/i18n";

type Props = {
  items: CartItem[];
  onRemove: (itemId: string) => void;
};

export default function CartPanel({ items, onRemove }: Props) {
  const { language } = useLanguage();
  const t = translations[language];
  const total = items.reduce((s, i) => s + i.price * i.quantity, 0);

  if (items.length === 0) {
    return (
      <div className="border border-dashed border-sand bg-cream p-6 text-center text-sm text-warm-gray">
        <p className="text-2xl mb-1">🛒</p>
        <p>{t.cartEmpty}</p>
        <p className="text-xs mt-1 text-warm-gray/70">{t.startAdding}</p>
      </div>
    );
  }

  return (
    <div className="border border-sand overflow-hidden">
      <div className="px-4 py-3 bg-midnight border-b border-charcoal flex items-center justify-between">
        <h3 className="font-display font-normal text-cream text-sm tracking-wide">{t.orderSummary}</h3>
        <span className="text-xs text-warm-gray">
          {items.reduce((s, i) => s + i.quantity, 0)} item(s)
        </span>
      </div>

      <ul className="divide-y divide-sand bg-white">
        {items.map((item) => (
          <li key={item.itemId} className="flex items-center gap-3 px-4 py-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-midnight truncate">{item.name}</p>
              <p className="text-xs text-warm-gray">
                {item.quantity} × {formatPrice(item.price)}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-sm font-semibold text-gold">
                {formatPrice(item.price * item.quantity)}
              </span>
              <button
                onClick={() => onRemove(item.itemId)}
                aria-label={`Remove ${item.name}`}
                className="text-warm-gray/50 hover:text-terracotta transition-colors text-lg leading-none"
              >
                ×
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="px-4 py-3 border-t border-sand flex items-center justify-between bg-sand">
        <span className="text-xs font-semibold text-charcoal uppercase tracking-wider">{t.estimatedTotal}</span>
        <span className="text-base font-bold text-gold">{formatPrice(total)}</span>
      </div>
    </div>
  );
}
