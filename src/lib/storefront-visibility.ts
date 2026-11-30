import { isProductPublished } from "@/lib/product-editorial";
import { productHasAcceptableStorefrontImage } from "@/lib/product-image";
import type { ProductRow } from "@/types/commerce";

/** Whether a product appears on the public shop, search, and PDP (catalog listed; image optional). */
export function isStorefrontListedProduct(row: ProductRow): boolean {
  if (!isProductPublished(row)) return false;
  if (!row.slug?.trim() || !row.title?.trim()) return false;
  return true;
}

/** Admin: product has a photo we consider storefront-ready (import / packshot / vendor URL). */
export function hasStorefrontQualityImage(row: ProductRow): boolean {
  return productHasAcceptableStorefrontImage(row);
}
