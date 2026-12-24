/**
 * The logo declared in structured data (Organization, publisher, provider).
 * A raster square that really exists in public/ with these dimensions;
 * scripts/check-built-site.mjs fetches every declared logo and compares the
 * PNG size with width/height.
 */
export const SITE_LOGO = {
  url: "https://houle.ai/icon-512.png",
  width: 512,
  height: 512,
} as const;

export function siteLogoImageObject() {
  return {
    "@type": "ImageObject" as const,
    url: SITE_LOGO.url,
    width: SITE_LOGO.width,
    height: SITE_LOGO.height,
  };
}
