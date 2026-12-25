import { banTinPage } from "./ban-tin";
import { gioiThieuPage } from "./gioi-thieu";
import { lienHePage } from "./lien-he";
import { nguyenTacBienTapPage } from "./nguyen-tac-bien-tap";
import type { StaticPageContent, StaticPageId, StaticPagePath } from "./types";

export type {
  StaticPageContent,
  StaticPageId,
  StaticPageLink,
  StaticPagePath,
  StaticPageSection,
} from "./types";

/** Bốn trang tĩnh biên tập (P2-09), thứ tự hiển thị trong "Về tòa soạn". */
export const STATIC_PAGES: readonly StaticPageContent[] = [
  gioiThieuPage,
  nguyenTacBienTapPage,
  lienHePage,
  banTinPage,
];

export const STATIC_PAGE_IDS: readonly StaticPageId[] = STATIC_PAGES.map((page) => page.id);

/** Danh sách đường dẫn cho sitemap pages (P2-10) và kiểm tra nội bộ. */
export const STATIC_PAGE_PATHS: readonly StaticPagePath[] = STATIC_PAGES.map((page) => page.path);

const PAGES_BY_ID: Readonly<Record<StaticPageId, StaticPageContent>> = {
  "gioi-thieu": gioiThieuPage,
  "nguyen-tac-bien-tap": nguyenTacBienTapPage,
  "lien-he": lienHePage,
  "ban-tin": banTinPage,
};

export function getStaticPageContent(id: StaticPageId): StaticPageContent {
  return PAGES_BY_ID[id];
}
