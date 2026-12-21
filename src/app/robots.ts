import type { MetadataRoute } from "next";
import { siteIsIndexable } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  if (!siteIsIndexable()) {
    return {
      rules: { userAgent: "*", disallow: "/" },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/studio", "/studio/", "/api/", "/tim-kiem", "/dang-nhap", "/dang-ky", "/lab"],
    },
  };
}
