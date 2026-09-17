import type { PortableTextBlock } from "@portabletext/react";

export type OperatingHour = {
  _key: string;
  day: string;
  openTime: string;
  closeTime: string;
  isClosed: boolean;
};

export type SanityImage = {
  _type: "image";
  asset: {
    _ref: string;
    _type: "reference";
  };
  hotspot?: { x: number; y: number; height: number; width: number };
  crop?: { top: number; bottom: number; left: number; right: number };
  alt?: string;
};

export type SocialLinks = {
  instagram?: string;
  facebook?: string;
  youtube?: string;
};

export type RestaurantInfo = {
  _id: string;
  name: string;
  tagline: string;
  phone: string;
  whatsappNumber: string;
  address: string;
  landmarks?: string;
  googleMapsUrl?: string;
  googleMapsEmbed?: string;
  operatingHours: OperatingHour[];
  socialLinks?: SocialLinks;
  heroImages: SanityImage[];
  aboutContent?: PortableTextBlock[];
  aboutImages?: SanityImage[];
  footerText?: string;
  announcement?: string;
};

export type MenuCategory = {
  _id: string;
  name: string;
  nameRegional?: string;
  slug: { current: string };
  order: number;
  image?: SanityImage;
};

export type MenuItemTag = "spicy" | "bestseller" | "chef's special" | "new";

export type MenuItem = {
  _id: string;
  name: string;
  nameRegional?: string;
  description?: string;
  price: number;
  category: MenuCategory;
  image?: SanityImage;
  isVeg: boolean;
  tags?: MenuItemTag[];
  isAvailable: boolean;
  order: number;
};

export type FeaturedItems = {
  _id: string;
  items: MenuItem[];
};
