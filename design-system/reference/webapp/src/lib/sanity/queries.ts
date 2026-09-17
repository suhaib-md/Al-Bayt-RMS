import { client } from "./client";
import type {
  RestaurantInfo,
  MenuCategory,
  MenuItem,
  FeaturedItems,
} from "@/types/sanity";

const REVALIDATE = 60; // seconds

export async function getRestaurantInfo(): Promise<RestaurantInfo | null> {
  return client.fetch(
    `*[_type == "restaurantInfo"][0]`,
    {},
    { next: { revalidate: REVALIDATE } }
  );
}

export async function getMenuCategories(): Promise<MenuCategory[]> {
  return client.fetch(
    `*[_type == "menuCategory"] | order(order asc) {
      _id,
      name,
      nameRegional,
      slug,
      order,
      image
    }`,
    {},
    { next: { revalidate: REVALIDATE } }
  );
}

export async function getMenuItemsByCategory(
  categorySlug: string
): Promise<MenuItem[]> {
  return client.fetch(
    `*[_type == "menuItem" && category->slug.current == $categorySlug] | order(order asc) {
      _id,
      name,
      nameRegional,
      description,
      price,
      category->{_id, name, nameRegional, slug, order},
      image,
      isVeg,
      tags,
      isAvailable,
      order
    }`,
    { categorySlug },
    { next: { revalidate: REVALIDATE } }
  );
}

export async function getAllMenuItems(): Promise<MenuItem[]> {
  return client.fetch(
    `*[_type == "menuItem"] | order(category->order asc, order asc) {
      _id,
      name,
      nameRegional,
      description,
      price,
      category->{_id, name, nameRegional, slug, order},
      image,
      isVeg,
      tags,
      isAvailable,
      order
    }`,
    {},
    { next: { revalidate: REVALIDATE } }
  );
}

export async function getFeaturedItems(): Promise<FeaturedItems | null> {
  return client.fetch(
    `*[_type == "featuredItems"][0] {
      _id,
      items[]->{
        _id,
        name,
        nameRegional,
        description,
        price,
        category->{_id, name, nameRegional, slug, order},
        image,
        isVeg,
        tags,
        isAvailable,
        order
      }
    }`,
    {},
    { next: { revalidate: REVALIDATE } }
  );
}
