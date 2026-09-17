import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import AnnouncementBanner from "@/components/layout/AnnouncementBanner";
import LanguageProvider from "@/components/providers/LanguageProvider";
import { getRestaurantInfo } from "@/lib/sanity/queries";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

// Plausible domain — update this if the domain changes
const PLAUSIBLE_DOMAIN = "al-bayt-restaurant.vercel.app";

export async function generateMetadata(): Promise<Metadata> {
  const info = await getRestaurantInfo();
  return {
    title: {
      default: info?.name ?? "Restaurant",
      template: `%s | ${info?.name ?? "Restaurant"}`,
    },
    description: info?.tagline ?? "Welcome to our restaurant",
    openGraph: {
      siteName: info?.name,
      type: "website",
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const info = await getRestaurantInfo();

  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <head>
        {/* Plausible Analytics — no cookies, GDPR-friendly, lightweight */}
        <script
          defer
          data-domain={PLAUSIBLE_DOMAIN}
          src="https://plausible.io/js/script.js"
        />
      </head>
      <body className="min-h-screen flex flex-col bg-cream antialiased">
        <LanguageProvider>
          {info?.announcement && (
            <AnnouncementBanner message={info.announcement} />
          )}
          {info && <Header restaurantName={info.name} />}
          <main className="flex-1">{children}</main>
          {info && <Footer info={info} />}
        </LanguageProvider>
      </body>
    </html>
  );
}
