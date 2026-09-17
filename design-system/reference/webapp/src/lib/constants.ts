export const MAX_FEATURED_ITEMS = 6;
export const MAX_HERO_IMAGES = 3;
export const MENU_REVALIDATE_SECONDS = 60;
export const PICKUP_TIME_OPTIONS = [
  "15 mins",
  "30 mins",
  "45 mins",
  "1 hour",
  "I'll confirm on WhatsApp",
] as const;

export const MENU_ITEM_TAGS = {
  spicy: { label: "Spicy", color: "bg-terracotta/10 text-terracotta" },
  bestseller: { label: "Bestseller", color: "bg-gold/15 text-[#8a6b1a]" },
  "chef's special": { label: "Chef's Special", color: "bg-deep-plum/10 text-deep-plum" },
  new: { label: "New", color: "bg-olive/10 text-olive" },
} as const;
