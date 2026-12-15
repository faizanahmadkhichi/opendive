import type { MetadataRoute } from "next";
import { companyPages } from "@/lib/company-pages";
import { SITE_URL } from "@/lib/site";

/** The pages of the site. A new page is one more path here. */
const PATHS = ["", "/skydive-alternative", ...companyPages().map(({ path }) => path)];

export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.map((path) => ({ url: `${SITE_URL}${path}` }));
}
