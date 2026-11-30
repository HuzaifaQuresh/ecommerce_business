import { useCallback, useEffect, useMemo, useState } from "react";
import {
  normalizeStorageImageUrl,
  optimizeProductImageUrl,
  PRODUCT_IMAGE_PLACEHOLDER,
  productImageSizes,
  productImageSrcSet,
  tyshImageUrlFromProduct,
  type ProductImageSize,
} from "@/lib/product-image";
import { cn } from "@/lib/utils";

type Props = {
  imageUrl: string | null | undefined;
  slug?: string | null;
  title?: string | null;
  category?: string | null;
  alt: string;
  size?: ProductImageSize;
  width: number;
  height: number;
  priority?: boolean;
  className?: string;
};

export function ProductStorefrontImage({
  imageUrl,
  slug,
  title,
  category,
  alt,
  size = "card",
  width,
  height,
  priority = false,
  className,
}: Props) {
  const canonical = useMemo(() => normalizeStorageImageUrl(imageUrl), [imageUrl]);
  const optimized = useMemo(() => optimizeProductImageUrl(canonical, size), [canonical, size]);
  const srcSet = useMemo(() => productImageSrcSet(canonical, size), [canonical, size]);

  const [src, setSrc] = useState(optimized);
  const [useSrcSet, setUseSrcSet] = useState(true);

  useEffect(() => {
    setSrc(optimized);
    setUseSrcSet(true);
  }, [optimized]);

  const onError = useCallback(() => {
    const tysh = tyshImageUrlFromProduct({ slug, title, category });
    if (tysh && src !== tysh && optimizeProductImageUrl(tysh, size) !== src) {
      setSrc(optimizeProductImageUrl(tysh, size));
      setUseSrcSet(true);
      return;
    }
    if (canonical && src !== canonical && !src.includes(canonical.split("?")[0]!)) {
      setSrc(canonical);
      setUseSrcSet(false);
      return;
    }
    if (src !== PRODUCT_IMAGE_PLACEHOLDER) {
      setSrc(PRODUCT_IMAGE_PLACEHOLDER);
      setUseSrcSet(false);
    }
  }, [canonical, category, size, slug, src, title]);

  return (
    <img
      src={src}
      srcSet={useSrcSet ? srcSet : undefined}
      sizes={productImageSizes(size)}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : "low"}
      onError={onError}
      className={cn(className)}
    />
  );
}
