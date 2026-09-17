import type { Metadata } from "next";
import { getRestaurantInfo, getFeaturedItems } from "@/lib/sanity/queries";
import HeroSection from "@/components/home/HeroSection";
import OperatingHoursWidget from "@/components/home/OperatingHoursWidget";
import FeaturedDishes from "@/components/home/FeaturedDishes";
import AboutBlurb from "@/components/home/AboutBlurb";

const BASE_URL = "https://al-bayt-restaurant.vercel.app";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const info = await getRestaurantInfo();
  return {
    title: info?.name ?? "Home",
    description: info?.tagline,
    openGraph: {
      title: info?.name,
      description: info?.tagline,
      url: BASE_URL,
      type: "website",
    },
  };
}

function buildJsonLd(info: Awaited<ReturnType<typeof getRestaurantInfo>>) {
  if (!info) return null;

  const openingHours = info.operatingHours
    ?.filter((h) => !h.isClosed)
    .map((h) => {
      const dayMap: Record<string, string> = {
        Monday: "Mo", Tuesday: "Tu", Wednesday: "We",
        Thursday: "Th", Friday: "Fr", Saturday: "Sa", Sunday: "Su",
      };
      return `${dayMap[h.day] ?? h.day} ${h.openTime}-${h.closeTime}`;
    });

  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: info.name,
    description: info.tagline,
    url: BASE_URL,
    telephone: info.phone,
    address: {
      "@type": "PostalAddress",
      streetAddress: info.address,
      addressCountry: "IN",
    },
    ...(info.googleMapsUrl && { hasMap: info.googleMapsUrl }),
    ...(openingHours?.length && { openingHours }),
    menu: `${BASE_URL}/menu`,
    servesCuisine: "Indian",
    priceRange: "₹",
    currenciesAccepted: "INR",
    paymentAccepted: "Cash, UPI",
  };
}

export default async function HomePage() {
  const [info, featured] = await Promise.all([
    getRestaurantInfo(),
    getFeaturedItems(),
  ]);

  if (!info) {
    return (
      <div className="min-h-screen flex items-center justify-center text-stone-500">
        Setting up… check back soon.
      </div>
    );
  }

  const jsonLd = buildJsonLd(info);

  // Extract plain text blurb from aboutContent for the home page snippet
  const aboutBlurb = info.aboutContent
    ? info.aboutContent
        .filter((block: { _type: string }) => block._type === "block")
        .slice(0, 1)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((block: any) =>
          block.children?.map((c: { text: string }) => c.text).join("") ?? ""
        )
        .join(" ")
    : undefined;

  return (
    <>
      {/* JSON-LD structured data for Google */}
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}

      {/* Hero */}
      <HeroSection info={info} />

      {/* Hours widget */}
      {info.operatingHours?.length > 0 && (
        <div className="py-6 px-4 text-center">
          <OperatingHoursWidget operatingHours={info.operatingHours} />
        </div>
      )}

      {/* Featured dishes */}
      {featured?.items && featured.items.length > 0 && (
        <FeaturedDishes items={featured.items} />
      )}

      {/* About blurb */}
      <AboutBlurb content={aboutBlurb} />

      {/* Google Maps */}
      {info.googleMapsEmbed && (
        <section className="py-10 px-4 max-w-5xl mx-auto">
          <h2 className="font-display text-2xl font-normal text-midnight mb-4 text-center">
            Find Us
          </h2>
          <div className="overflow-hidden shadow-sm border border-sand h-64 md:h-80">
            <iframe
              src={info.googleMapsEmbed}
              width="100%"
              height="100%"
              style={{ border: 0 }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="Restaurant location"
            />
          </div>
        </section>
      )}
    </>
  );
}
