import type { MetadataRoute } from "next";

import { SITE_DESCRIPTION, SITE_NAME } from "@/config/site";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} · Cambridge past papers`,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    start_url: "/browse",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#5B34D6",
    icons: [{ src: "/img/logo.jpg", sizes: "any", type: "image/jpeg" }],
  };
}
