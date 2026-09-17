import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getMenuCategories,
  getMenuItemsByCategory,
} from "@/lib/sanity/queries";
import MenuSection from "@/components/menu/MenuSection";
import FloatingOrderButton from "@/components/ui/FloatingOrderButton";
import Link from "next/link";

export const revalidate = 60;

export async function generateStaticParams() {
  const categories = await getMenuCategories();
  return categories.map((cat) => ({ category: cat.slug.current }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category: slug } = await params;
  const categories = await getMenuCategories();
  const cat = categories.find((c) => c.slug.current === slug);
  if (!cat) return { title: "Menu" };
  return {
    title: `${cat.name} Menu`,
    description: `Browse our ${cat.name} selection`,
  };
}

export default async function CategoryMenuPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category: slug } = await params;
  const [categories, items] = await Promise.all([
    getMenuCategories(),
    getMenuItemsByCategory(slug),
  ]);

  const category = categories.find((c) => c.slug.current === slug);
  if (!category) notFound();

  return (
    <div className="pb-24">
      {/* Back link + breadcrumb */}
      <div className="max-w-3xl mx-auto px-4 pt-6 mb-4">
        <Link href="/menu" className="text-sm text-amber-700 hover:underline">
          ← Full Menu
        </Link>
      </div>

      <div className="max-w-3xl mx-auto px-4">
        <MenuSection
          categoryName={category.name}
          categorySlug={category.slug.current}
          items={items}
        />
      </div>

      <FloatingOrderButton />
    </div>
  );
}
