import type { Metadata } from "next";

/** Metadata cho mọi trang `/studio/*`: không index, không follow ở mọi môi trường. */
export function buildStudioPageMetadata(title: string): Metadata {
  return {
    title: `${title} · Studio`,
    description: "Khu vực làm việc nội bộ của tòa soạn Matcha @ News.",
    robots: { index: false, follow: false },
  };
}
