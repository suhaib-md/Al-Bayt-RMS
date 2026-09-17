import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PortableText } from "@portabletext/react";
import { getRestaurantInfo } from "@/lib/sanity/queries";
import { urlFor } from "@/lib/sanity/image";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "About",
  description: "Learn more about Al Bayt Restaurant.",
};

export default async function AboutPage() {
  const info = await getRestaurantInfo();

  if (!info) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 text-center text-stone-500">
        Add your restaurant details in Sanity Studio to publish the About page.
      </section>
    );
  }

  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12">
      {/* Header */}
      <div className="space-y-3">
        <p className="text-terracotta text-xs tracking-[0.4em] uppercase">About Us</p>
        <h1 className="font-display text-4xl font-normal text-midnight">{info.name}</h1>
        {info.tagline && (
          <p className="text-warm-gray text-base leading-relaxed">{info.tagline}</p>
        )}
      </div>

      {/* About content — full Portable Text */}
      {info.aboutContent && info.aboutContent.length > 0 ? (
        <div className="prose prose-stone prose-headings:font-display prose-headings:font-normal prose-headings:text-midnight prose-a:text-gold prose-a:no-underline hover:prose-a:underline max-w-none text-base leading-8 text-charcoal">
          <PortableText value={info.aboutContent} />
        </div>
      ) : (
        <p className="rounded-2xl bg-amber-50 p-5 text-stone-600">
          Add your restaurant story in the <code>aboutContent</code> field in
          Sanity Studio and it will appear here.
        </p>
      )}

      {/* Photo gallery */}
      {info.aboutImages && info.aboutImages.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {info.aboutImages.map((img, i) => (
            <div
              key={i}
              className="relative aspect-square overflow-hidden rounded-2xl bg-stone-100"
            >
              <Image
                src={urlFor(img).width(400).height(400).url()}
                alt={img.alt ?? `${info.name} photo ${i + 1}`}
                fill
                className="object-cover"
                sizes="(max-width: 640px) 50vw, 33vw"
                loading={i === 0 ? "eager" : "lazy"}
              />
            </div>
          ))}
        </div>
      )}

      {/* Footer nudge */}
      <div className="border border-sand bg-white p-5 text-sm text-warm-gray">
        Looking for the menu instead?{" "}
        <Link href="/menu" className="font-semibold text-gold hover:underline">
          Browse the full menu
        </Link>
        .
      </div>
    </section>
  );
}
