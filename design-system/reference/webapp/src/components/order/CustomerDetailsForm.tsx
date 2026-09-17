"use client";

import type { CustomerDetails } from "@/types/cart";
import { PICKUP_TIME_OPTIONS } from "@/lib/constants";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { translations } from "@/lib/i18n";

type Errors = Partial<Record<keyof CustomerDetails, string>>;

type Props = {
  value: CustomerDetails;
  errors: Errors;
  onChange: (updated: CustomerDetails) => void;
};

export default function CustomerDetailsForm({ value, errors, onChange }: Props) {
  const { language } = useLanguage();
  const t = translations[language];

  function set(field: keyof CustomerDetails, val: string) {
    onChange({ ...value, [field]: val });
  }

  const inputClass = (hasError: boolean) =>
    `w-full border px-4 py-2.5 text-sm outline-none focus:ring-1 focus:ring-gold transition bg-cream text-midnight placeholder:text-warm-gray/60 ${
      hasError ? "border-terracotta" : "border-sand"
    }`;

  return (
    <div className="space-y-4">
      <h3 className="font-display font-normal text-midnight text-base tracking-wide">{t.yourDetails}</h3>

      <div>
        <label className="block text-xs font-medium text-charcoal mb-1 uppercase tracking-wider">
          {t.yourName} <span className="text-terracotta">*</span>
        </label>
        <input
          type="text"
          value={value.name}
          onChange={(e) => set("name", e.target.value)}
          placeholder={t.yourName}
          className={inputClass(!!errors.name)}
        />
        {errors.name && <p className="text-xs text-terracotta mt-1">{errors.name}</p>}
      </div>

      <div>
        <label className="block text-xs font-medium text-charcoal mb-1 uppercase tracking-wider">
          {t.yourPhone} <span className="text-terracotta">*</span>
        </label>
        <input
          type="tel"
          value={value.phone}
          onChange={(e) => set("phone", e.target.value.replace(/\D/g, ""))}
          placeholder="10-digit mobile number"
          maxLength={10}
          inputMode="numeric"
          className={inputClass(!!errors.phone)}
        />
        {errors.phone && <p className="text-xs text-terracotta mt-1">{errors.phone}</p>}
      </div>

      <div>
        <label className="block text-xs font-medium text-charcoal mb-1 uppercase tracking-wider">
          {t.pickupTime}
        </label>
        <select
          value={value.pickupTime}
          onChange={(e) => set("pickupTime", e.target.value)}
          className="w-full border border-sand px-4 py-2.5 text-sm outline-none focus:ring-1 focus:ring-gold bg-cream text-midnight transition"
        >
          {PICKUP_TIME_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-charcoal mb-1 uppercase tracking-wider">
          {t.notes} <span className="text-warm-gray">(optional)</span>
        </label>
        <textarea
          value={value.notes ?? ""}
          onChange={(e) => set("notes", e.target.value)}
          placeholder="e.g. Extra raita, less spicy, pack separately…"
          rows={2}
          className="w-full border border-sand px-4 py-2.5 text-sm outline-none focus:ring-1 focus:ring-gold bg-cream text-midnight placeholder:text-warm-gray/60 resize-none transition"
        />
      </div>
    </div>
  );
}
