import { shopCategoryOf } from "@/lib/categories";
import { isProductPublished } from "@/lib/product-editorial";
import { productHasAcceptableStorefrontImage } from "@/lib/product-image";
import type { ProductRow } from "@/types/commerce";

/** Whether a product appears on the public shop, search, and PDP (catalog listed; image optional). */
export function isStorefrontListedProduct(row: ProductRow): boolean {
  if (!isProductPublished(row)) return false;
  if (!row.slug?.trim() || !row.title?.trim()) return false;
  // Only the owner's shop categories are sold on the site; the rest stay in admin, hidden.
  if (!isInShopCategories(row)) return false;
  return true;
}

/** Product belongs to one of the shop menu categories (`STORE_NAV`). */
export function isInShopCategories(row: { category?: string | null; title?: string | null }) {
  return shopCategoryOf(String(row.category ?? ""), String(row.title ?? "")) !== null;
}

/** Admin: product has a photo we consider storefront-ready (import / packshot / vendor URL). */
export function hasStorefrontQualityImage(row: ProductRow): boolean {
  return productHasAcceptableStorefrontImage(row);
}

/**
 * Storefront rule: an "In stock" product with 0 units left is hidden from the shop (lists, home,
 * search, related). Products the owner set to "On demand" / "Coming soon" stay visible.
 */
export function isSoldOutInStock(p: { availability?: string | null; stock?: number | null }) {
  return (p.availability || "in_stock") === "in_stock" && !(Number(p.stock) > 0);
}
