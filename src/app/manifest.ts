import type { MetadataRoute } from "next";
import { BRAND_ASSETS, BRAND_COLORS, BRAND_DIMENSIONS } from "@/lib/brand";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  const { appIcon192, appIcon512, appIconMaskable512 } = BRAND_DIMENSIONS;
  return {
    name: `${SITE_NAME} — ${SITE_TAGLINE}`,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    lang: "vi",
    start_url: "/",
    display: "standalone",
    background_color: BRAND_COLORS.paper,
    theme_color: BRAND_COLORS.matcha700,
    icons: [
      {
        src: BRAND_ASSETS.appIcon192,
        sizes: `${appIcon192.width}x${appIcon192.height}`,
        type: "image/png",
        purpose: "any",
      },
      {
        src: BRAND_ASSETS.appIcon512,
        sizes: `${appIcon512.width}x${appIcon512.height}`,
        type: "image/png",
        purpose: "any",
      },
      {
        src: BRAND_ASSETS.appIconMaskable512,
        sizes: `${appIconMaskable512.width}x${appIconMaskable512.height}`,
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
