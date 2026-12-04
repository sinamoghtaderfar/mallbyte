"use client";

import { useState, type ImgHTMLAttributes } from "react";
import { getImageUrl } from "./image-url";

export type ImageVariant = { url: string; width: number; height: number };

export function variantSources(variants?: ImageVariant[]) {
  // Accept only backend-owned immutable slots. A URL containing separators
  // could change the candidate list interpreted by the browser.
  return (
    variants
      ?.flatMap((entry) => {
        if (!entry || typeof entry.url !== "string") return [];
        const { url, width } = entry;
        return /^\/media\/optimized\/v\d+\/[0-9a-f]{32}\/\d+\.webp$/.test(
          url,
        ) &&
          Number.isInteger(width) &&
          width > 0 &&
          width <= 1920
          ? [`${getImageUrl(url)} ${width}w`]
          : [];
      })
      .join(", ") || undefined
  );
}

type Props = ImgHTMLAttributes<HTMLImageElement> & {
  variants?: ImageVariant[];
};

export function ResponsiveImage({
  variants,
  src,
  alt,
  onError,
  ...props
}: Props) {
  const sources = variantSources(variants);
  const [failed, setFailed] = useState<string>();
  const srcSet = sources === failed ? undefined : sources;
  // Browser selects the variant directly, without a second optimization pass.
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      {...props}
      src={src}
      srcSet={srcSet}
      alt={alt}
      onError={(event) => {
        if (srcSet) setFailed(srcSet);
        else onError?.(event);
      }}
    />
  );
}
