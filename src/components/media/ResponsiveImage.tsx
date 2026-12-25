import Image, { getImageProps, ImageProps } from "next/image";
import React from "react";

export type ResponsiveImageProps = Omit<ImageProps, "src"> & {
  /** Image to use below the Tailwind `sm` breakpoint (< 640px) */
  mobileSrc: string;
  /** Image to use at and above the Tailwind `sm` breakpoint (>= 640px) */
  desktopSrc: string;
  /** Optional className applied on the wrapping <picture> element */
  pictureClassName?: string;
};

const MOBILE_MEDIA = "(max-width: 639px)";
const DESKTOP_MEDIA = "(min-width: 640px)";

/**
 * Server-friendly responsive image that swaps source at Tailwind's `sm` breakpoint.
 *
 * Art-directed variants go through `getImageProps`, so both sources are
 * optimised and the browser downloads exactly one of them. `priority` must
 * not reach next/image here: its automatic preload always points at the
 * desktop file, which made mobile visitors download both variants. Instead
 * the image is fetched eagerly with high priority, and each variant gets a
 * media-scoped preload so only the matching one is requested.
 */
export default function ResponsiveImage({
  mobileSrc,
  desktopSrc,
  alt,
  pictureClassName,
  className,
  priority,
  ...imageProps
}: ResponsiveImageProps) {
  if (!mobileSrc || mobileSrc === desktopSrc) {
    return (
      <Image
        alt={alt}
        src={desktopSrc}
        className={className}
        priority={priority}
        {...imageProps}
      />
    );
  }

  const common = {
    alt,
    ...imageProps,
    ...(priority ? { loading: "eager" as const, fetchPriority: "high" as const } : {}),
  };
  const {
    props: { srcSet: mobileSrcSet, sizes: mobileSizes },
  } = getImageProps({ ...common, src: mobileSrc });
  const { props: desktop } = getImageProps({ ...common, src: desktopSrc });

  return (
    <>
      {priority ? (
        <>
          <link
            rel="preload"
            as="image"
            media={MOBILE_MEDIA}
            imageSrcSet={mobileSrcSet}
            imageSizes={mobileSizes}
            fetchPriority="high"
          />
          <link
            rel="preload"
            as="image"
            media={DESKTOP_MEDIA}
            imageSrcSet={desktop.srcSet}
            imageSizes={desktop.sizes}
            fetchPriority="high"
          />
        </>
      ) : null}
      <picture className={pictureClassName}>
        <source media={MOBILE_MEDIA} srcSet={mobileSrcSet} sizes={mobileSizes} />
        <img {...desktop} alt={alt} className={className} />
      </picture>
    </>
  );
}
