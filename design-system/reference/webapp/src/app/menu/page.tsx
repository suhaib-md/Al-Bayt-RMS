import type { Metadata } from "next";
import { getMenuCategories, getAllMenuItems } from "@/lib/sanity/queries";
import CategoryNav from "@/components/menu/CategoryNav";
import MenuSection from "@/components/menu/MenuSection";
import FloatingOrderButton from "@/components/ui/FloatingOrderButton";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Menu",
  description: "Browse our full menu — Starters, Biryani, Breads, Beverages, and more.",
};

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string }>;
}) {
  // table param is captured for future analytics (not used in UI)
  await searchParams;

  const [categories, allItems] = await Promise.all([
    getMenuCategories(),
    getAllMenuItems(),
  ]);

  // Group items by category slug
  const itemsByCategory = categories.map((cat) => ({
    category: cat,
    items: allItems.filter((item) => item.category?.slug?.current === cat.slug.current),
  }));

  if (!categories.length) {
    return (
      <div className="min-h-screen flex items-center justify-center text-stone-500 px-4 text-center">
        <div>
          <p className="text-2xl mb-2">🍽️</p>
          <p>Menu is being set up. Check back soon!</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-24">
      {/* Sticky category nav */}
      <div className="sticky top-16 z-30 bg-cream/95 backdrop-blur-sm border-b border-sand py-3">
        <CategoryNav categories={categories} />
      </div>

      {/* Menu sections */}
      <div className="max-w-3xl mx-auto px-4 pt-8 space-y-10">
        {itemsByCategory.map(({ category, items }) =>
          items.length > 0 ? (
            <MenuSection
              key={category._id}
              categoryName={category.name}
              categorySlug={category.slug.current}
              items={items}
            />
          ) : null
        )}
      </div>

      {/* Floating WhatsApp order button */}
      <FloatingOrderButton />
    </div>
  );
}
