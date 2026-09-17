"use client";

import { useEffect, useState } from "react";
import type { OperatingHour } from "@/types/sanity";
import { isRestaurantOpen, getTodayHours, formatHoursDisplay } from "@/lib/hours";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { translations } from "@/lib/i18n";

type Props = {
  operatingHours: OperatingHour[];
};

export default function OperatingHoursWidget({ operatingHours }: Props) {
  const { language } = useLanguage();
  const t = translations[language];
  const [open, setOpen] = useState<boolean | null>(null);

  useEffect(() => {
    setOpen(isRestaurantOpen(operatingHours));
    const interval = setInterval(() => {
      setOpen(isRestaurantOpen(operatingHours));
    }, 60_000);
    return () => clearInterval(interval);
  }, [operatingHours]);

  const todayHours = getTodayHours(operatingHours);

  return (
    <div className="inline-flex items-center gap-3 bg-white border border-sand rounded-sm px-5 py-3 shadow-sm">
      <span
        className={`w-2 h-2 rounded-full shrink-0 ${
          open === null ? "bg-warm-gray" : open ? "bg-green-500" : "bg-terracotta"
        }`}
      />
      <div className="text-sm">
        {open === null ? (
          <span className="text-warm-gray">{t.checkingHours}</span>
        ) : open ? (
          <span className="text-green-700 font-semibold tracking-wide">{t.openNow}</span>
        ) : (
          <span className="text-terracotta font-semibold tracking-wide">{t.closedNow}</span>
        )}
        {todayHours && !todayHours.isClosed && (
          <span className="text-warm-gray ml-2 text-xs">
            · {formatHoursDisplay(todayHours.openTime)} – {formatHoursDisplay(todayHours.closeTime)}
          </span>
        )}
        {todayHours?.isClosed && (
          <span className="text-warm-gray ml-2 text-xs">· {t.closedToday}</span>
        )}
      </div>
    </div>
  );
}
