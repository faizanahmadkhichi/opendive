import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Every page may be listed by search engines, but not the downloads. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/download/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
