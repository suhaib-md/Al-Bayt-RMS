import type { Metadata } from "next";
import Link from "next/link";
import { getRestaurantInfo } from "@/lib/sanity/queries";
import { formatHoursDisplay, getTodayHours } from "@/lib/hours";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact details, location, and hours for Al Bayt Restaurant.",
};

export default async function ContactPage() {
  const info = await getRestaurantInfo();

  if (!info) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 text-center text-warm-gray">
        Add your restaurant details in Sanity Studio to publish the Contact page.
      </section>
    );
  }

  return (
    <section className="mx-auto grid max-w-5xl gap-6 px-4 py-12 md:grid-cols-[1.1fr,0.9fr]">
      <div className="space-y-6">
        <div className="space-y-3">
          <p className="text-terracotta text-xs tracking-[0.4em] uppercase">Contact</p>
          <h1 className="font-display text-4xl font-normal text-midnight">Visit or Call Us</h1>
          <p className="text-warm-gray text-sm leading-relaxed">
            Find us in Vellore — walk in or call ahead for takeaway.
          </p>
        </div>

        <div className="border border-sand bg-white p-6">
          <div className="space-y-4 text-sm text-charcoal">
            <p className="leading-relaxed">{info.address}</p>
            {info.landmarks && <p className="text-warm-gray">{info.landmarks}</p>}
            <p>
              Call:{" "}
              <a className="font-semibold text-gold hover:underline" href={`tel:${info.phone}`}>
                {info.phone}
              </a>
            </p>
            <p>
              WhatsApp:{" "}
              <a
                className="font-semibold text-gold hover:underline"
                href={`https://wa.me/${info.whatsappNumber}`}
                target="_blank"
                rel="noreferrer"
              >
                Chat now
              </a>
            </p>
            {info.googleMapsUrl && (
              <p>
                Directions:{" "}
                <a
                  className="font-semibold text-gold hover:underline"
                  href={info.googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open in Google Maps
                </a>
              </p>
            )}
          </div>
        </div>

        <div className="border border-sand bg-sand/30 p-6">
          <h2 className="font-display text-2xl font-normal text-midnight mb-1">Opening Hours</h2>
          {(() => {
            const todayEntry = getTodayHours(info.operatingHours ?? []);
            return (
              <div className="mt-4 space-y-1 text-sm">
                {info.operatingHours?.length ? (
                  info.operatingHours.map((entry) => {
                    const isToday = entry.day === todayEntry?.day;
                    return (
                      <div
                        key={entry._key}
                        className={`flex items-center justify-between gap-4 px-2 py-1.5 ${
                          isToday
                            ? "bg-gold/20 font-semibold text-charcoal"
                            : "text-charcoal"
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          {isToday && (
                            <span className="inline-block h-1.5 w-1.5 rounded-full bg-gold" />
                          )}
                          {entry.day}
                        </span>
                        <span className="text-right">
                          {entry.isClosed
                            ? "Closed"
                            : `${formatHoursDisplay(entry.openTime)} – ${formatHoursDisplay(entry.closeTime)}`}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-warm-gray">Add weekly hours in Sanity Studio.</p>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      <div className="space-y-6">
        {info.googleMapsEmbed ? (
          <div className="overflow-hidden border border-sand">
            <iframe
              src={info.googleMapsEmbed}
              title="Restaurant location"
              className="h-[420px] w-full"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        ) : (
          <div className="border border-dashed border-sand bg-cream p-6 text-sm text-warm-gray">
            Add a <code>googleMapsEmbed</code> URL in Sanity to show the map here.
          </div>
        )}

        <div className="bg-midnight p-6 text-sm text-warm-gray">
          Prefer browsing first?{" "}
          <Link href="/menu" className="font-semibold text-gold hover:underline">
            View the menu
          </Link>
          .
        </div>
      </div>
    </section>
  );
}
