import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Every page may be listed by search engines, but not what belongs to one account. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/account", "/buy/", "/download/", "/paid"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
