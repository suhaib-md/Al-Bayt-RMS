import type { MenuItem } from "@/types/sanity";
import MenuItemCard from "./MenuItemCard";

type Props = {
  categoryName: string;
  categorySlug: string;
  items: MenuItem[];
  showRegional?: boolean;
};

export default function MenuSection({
  categoryName,
  categorySlug,
  items,
  showRegional = false,
}: Props) {
  return (
    <section id={categorySlug} className="scroll-mt-16">
      <h2 className="font-display text-2xl font-bold text-stone-800 mb-4 px-1">
        {categoryName}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((item) => (
          <MenuItemCard key={item._id} item={item} showRegional={showRegional} />
        ))}
      </div>
    </section>
  );
}
