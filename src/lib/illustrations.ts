/**
 * Nguồn sự thật cho bộ minh hoạ 5 trụ cột (P1-08).
 * File gốc nằm trong public/illustrations/, sinh bởi
 * scripts/build-illustration-assets.mjs (pnpm illustrations:build).
 */
export const ILLUSTRATION_ASSETS = {
  coverMatchaCup: "/illustrations/covers/cover-matcha-cup.svg",
  coverMatchaCupOg: "/illustrations/covers/cover-matcha-cup-og.png",
  coverPaperCollage: "/illustrations/covers/cover-paper-collage.svg",
  coverPaperCollageOg: "/illustrations/covers/cover-paper-collage-og.png",
  coverEditorialFrame: "/illustrations/covers/cover-editorial-frame.svg",
  coverEditorialFrameOg: "/illustrations/covers/cover-editorial-frame-og.png",
  coverPatternMotif: "/illustrations/covers/cover-pattern-motif.svg",
  coverPatternMotifOg: "/illustrations/covers/cover-pattern-motif-og.png",
  coverTypographicPoster: "/illustrations/covers/cover-typographic-poster.svg",
  coverTypographicPosterOg: "/illustrations/covers/cover-typographic-poster-og.png",
  spotThoiCuoc: "/illustrations/spots/spot-thoi-cuoc.svg",
  spotVanHoaNgheThuat: "/illustrations/spots/spot-van-hoa-nghe-thuat.svg",
  spotCongNghe: "/illustrations/spots/spot-cong-nghe.svg",
  spotDoiSong: "/illustrations/spots/spot-doi-song.svg",
  spotGocNhin: "/illustrations/spots/spot-goc-nhin.svg",
  patternThoiCuoc: "/illustrations/patterns/pattern-thoi-cuoc.svg",
  patternVanHoaNgheThuat: "/illustrations/patterns/pattern-van-hoa-nghe-thuat.svg",
  patternCongNghe: "/illustrations/patterns/pattern-cong-nghe.svg",
  patternDoiSong: "/illustrations/patterns/pattern-doi-song.svg",
  patternGocNhin: "/illustrations/patterns/pattern-goc-nhin.svg",
} as const;

export const ILLUSTRATION_DIMENSIONS = {
  cover: { width: 1600, height: 900 },
  coverOg: { width: 1200, height: 630 },
  spot: { width: 320, height: 320 },
  pattern: { width: 160, height: 160 },
} as const;

export type IllustrationCoverId =
  "matcha-cup" | "paper-collage" | "editorial-frame" | "pattern-motif" | "typographic-poster";

export interface IllustrationCover {
  id: IllustrationCoverId;
  name: string;
  src: string;
  ogSrc: string;
  alt: string;
  usage: string;
  width: number;
  height: number;
  ogWidth: number;
  ogHeight: number;
}

export const ILLUSTRATION_COVERS: readonly IllustrationCover[] = [
  {
    id: "matcha-cup",
    name: "Matcha cup",
    src: ILLUSTRATION_ASSETS.coverMatchaCup,
    ogSrc: ILLUSTRATION_ASSETS.coverMatchaCupOg,
    alt: "Chén matcha lớn bốc hơi trên khay giấy, bên cạnh là thìa giấy mang hình ấm trà, chén trà và chậu cây.",
    usage: "Bìa bài Đời sống, thẻ feature; nền OG tĩnh có chữ ở P2-11.",
    width: ILLUSTRATION_DIMENSIONS.cover.width,
    height: ILLUSTRATION_DIMENSIONS.cover.height,
    ogWidth: ILLUSTRATION_DIMENSIONS.coverOg.width,
    ogHeight: ILLUSTRATION_DIMENSIONS.coverOg.height,
  },
  {
    id: "paper-collage",
    name: "Paper collage",
    src: ILLUSTRATION_ASSETS.coverPaperCollage,
    ogSrc: ILLUSTRATION_ASSETS.coverPaperCollageOg,
    alt: "Ba lớp giấy xé xếp chồng cùng băng keo giấy, nổi bật là hình sách mở dưới đèn lồng giấy.",
    usage: "Bìa feature, bài Văn hoá – Nghệ thuật, cụm chuyên đề.",
    width: ILLUSTRATION_DIMENSIONS.cover.width,
    height: ILLUSTRATION_DIMENSIONS.cover.height,
    ogWidth: ILLUSTRATION_DIMENSIONS.coverOg.width,
    ogHeight: ILLUSTRATION_DIMENSIONS.coverOg.height,
  },
  {
    id: "editorial-frame",
    name: "Editorial frame",
    src: ILLUSTRATION_ASSETS.coverEditorialFrame,
    ogSrc: ILLUSTRATION_ASSETS.coverEditorialFrameOg,
    alt: "Khung kép mảnh trên nền giấy, giữa là sổ tay mở cùng bút máy trong vòng tròn xanh matcha.",
    usage: "Bìa bài Góc nhìn, bài dài, chuyên mục điểm sách.",
    width: ILLUSTRATION_DIMENSIONS.cover.width,
    height: ILLUSTRATION_DIMENSIONS.cover.height,
    ogWidth: ILLUSTRATION_DIMENSIONS.coverOg.width,
    ogHeight: ILLUSTRATION_DIMENSIONS.coverOg.height,
  },
  {
    id: "pattern-motif",
    name: "Pattern + motif",
    src: ILLUSTRATION_ASSETS.coverPatternMotif,
    ogSrc: ILLUSTRATION_ASSETS.coverPatternMotifOg,
    alt: "Nền hoạ tiết máy tính retro và vệ tinh giấy lặp đều, mảng giấy xé chừa trống bên trái và motif máy tính lớn bên phải.",
    usage: "Bìa Công nghệ, bài phân tích; đặt tiêu đề HTML lên mảng giấy trống.",
    width: ILLUSTRATION_DIMENSIONS.cover.width,
    height: ILLUSTRATION_DIMENSIONS.cover.height,
    ogWidth: ILLUSTRATION_DIMENSIONS.coverOg.width,
    ogHeight: ILLUSTRATION_DIMENSIONS.coverOg.height,
  },
  {
    id: "typographic-poster",
    name: "Typographic poster",
    src: ILLUSTRATION_ASSETS.coverTypographicPoster,
    ogSrc: ILLUSTRATION_ASSETS.coverTypographicPosterOg,
    alt: "Dải màu xanh matcha trên dưới, ô vuông đỏ son in ký hiệu @, tờ báo gấp và đồng hồ quả quýt ở góc phải.",
    usage: "Bìa Thời cuộc, trích dẫn, bài Góc nhìn; dùng như poster không chữ.",
    width: ILLUSTRATION_DIMENSIONS.cover.width,
    height: ILLUSTRATION_DIMENSIONS.cover.height,
    ogWidth: ILLUSTRATION_DIMENSIONS.coverOg.width,
    ogHeight: ILLUSTRATION_DIMENSIONS.coverOg.height,
  },
];

export type IllustrationSectionSlug =
  "thoi-cuoc" | "van-hoa-nghe-thuat" | "cong-nghe" | "doi-song" | "goc-nhin";

export interface IllustrationSpot {
  slug: IllustrationSectionSlug;
  name: string;
  src: string;
  alt: string;
  usage: string;
  width: number;
  height: number;
}

export const ILLUSTRATION_SPOTS: readonly IllustrationSpot[] = [
  {
    slug: "thoi-cuoc",
    name: "Tờ báo & đồng hồ",
    src: ILLUSTRATION_ASSETS.spotThoiCuoc,
    alt: "Minh hoạ tờ báo gấp bên chiếc đồng hồ quả quýt.",
    usage: "Nhãn chuyên mục Thời cuộc, thẻ bài, trạng thái rỗng.",
    width: ILLUSTRATION_DIMENSIONS.spot.width,
    height: ILLUSTRATION_DIMENSIONS.spot.height,
  },
  {
    slug: "van-hoa-nghe-thuat",
    name: "Sách mở & đèn lồng",
    src: ILLUSTRATION_ASSETS.spotVanHoaNgheThuat,
    alt: "Minh hoạ sách mở dưới chiếc đèn lồng giấy.",
    usage: "Nhãn chuyên mục Văn hoá – Nghệ thuật, thẻ bài, trạng thái rỗng.",
    width: ILLUSTRATION_DIMENSIONS.spot.width,
    height: ILLUSTRATION_DIMENSIONS.spot.height,
  },
  {
    slug: "cong-nghe",
    name: "Máy tính retro & vệ tinh",
    src: ILLUSTRATION_ASSETS.spotCongNghe,
    alt: "Minh hoạ máy tính retro kèm vệ tinh giấy và dây cáp tín hiệu.",
    usage: "Nhãn chuyên mục Công nghệ, thẻ bài, trạng thái rỗng.",
    width: ILLUSTRATION_DIMENSIONS.spot.width,
    height: ILLUSTRATION_DIMENSIONS.spot.height,
  },
  {
    slug: "doi-song",
    name: "Ấm trà & chậu cây",
    src: ILLUSTRATION_ASSETS.spotDoiSong,
    alt: "Minh hoạ ấm trà, chén matcha và chậu cây nhỏ.",
    usage: "Nhãn chuyên mục Đời sống, thẻ bài, trạng thái rỗng.",
    width: ILLUSTRATION_DIMENSIONS.spot.width,
    height: ILLUSTRATION_DIMENSIONS.spot.height,
  },
  {
    slug: "goc-nhin",
    name: "Sổ tay & bút máy",
    src: ILLUSTRATION_ASSETS.spotGocNhin,
    alt: "Minh hoạ sổ tay mở cùng bút máy và kẹp giấy.",
    usage: "Nhãn chuyên mục Góc nhìn, thẻ bài, trạng thái rỗng.",
    width: ILLUSTRATION_DIMENSIONS.spot.width,
    height: ILLUSTRATION_DIMENSIONS.spot.height,
  },
];

export interface IllustrationPattern {
  slug: IllustrationSectionSlug;
  name: string;
  src: string;
  alt: string;
  usage: string;
  width: number;
  height: number;
}

export const ILLUSTRATION_PATTERNS: readonly IllustrationPattern[] = [
  {
    slug: "thoi-cuoc",
    name: "Hoạ tiết Thời cuộc",
    src: ILLUSTRATION_ASSETS.patternThoiCuoc,
    alt: "Hoạ tiết lặp tờ báo và đồng hồ quả quýt cho chuyên mục Thời cuộc.",
    usage: "Nền tiêu đề chuyên mục, thẻ tóm tắt, OG.",
    width: ILLUSTRATION_DIMENSIONS.pattern.width,
    height: ILLUSTRATION_DIMENSIONS.pattern.height,
  },
  {
    slug: "van-hoa-nghe-thuat",
    name: "Hoạ tiết Văn hoá – Nghệ thuật",
    src: ILLUSTRATION_ASSETS.patternVanHoaNgheThuat,
    alt: "Hoạ tiết lặp sách mở và đèn lồng giấy cho chuyên mục Văn hoá – Nghệ thuật.",
    usage: "Nền tiêu đề chuyên mục, thẻ tóm tắt, OG.",
    width: ILLUSTRATION_DIMENSIONS.pattern.width,
    height: ILLUSTRATION_DIMENSIONS.pattern.height,
  },
  {
    slug: "cong-nghe",
    name: "Hoạ tiết Công nghệ",
    src: ILLUSTRATION_ASSETS.patternCongNghe,
    alt: "Hoạ tiết lặp máy tính retro và vệ tinh giấy cho chuyên mục Công nghệ.",
    usage: "Nền tiêu đề chuyên mục, thẻ tóm tắt, OG.",
    width: ILLUSTRATION_DIMENSIONS.pattern.width,
    height: ILLUSTRATION_DIMENSIONS.pattern.height,
  },
  {
    slug: "doi-song",
    name: "Hoạ tiết Đời sống",
    src: ILLUSTRATION_ASSETS.patternDoiSong,
    alt: "Hoạ tiết lặp chén trà và lá matcha cho chuyên mục Đời sống.",
    usage: "Nền tiêu đề chuyên mục, thẻ tóm tắt, OG.",
    width: ILLUSTRATION_DIMENSIONS.pattern.width,
    height: ILLUSTRATION_DIMENSIONS.pattern.height,
  },
  {
    slug: "goc-nhin",
    name: "Hoạ tiết Góc nhìn",
    src: ILLUSTRATION_ASSETS.patternGocNhin,
    alt: "Hoạ tiết lặp sổ tay và khung thoại giấy cho chuyên mục Góc nhìn.",
    usage: "Nền tiêu đề chuyên mục, thẻ tóm tắt, OG.",
    width: ILLUSTRATION_DIMENSIONS.pattern.width,
    height: ILLUSTRATION_DIMENSIONS.pattern.height,
  },
];

export interface IllustrationSectionKit {
  slug: IllustrationSectionSlug;
  name: string;
  motif: string;
  spot: string;
  pattern: string;
  suggestedCover: IllustrationCoverId;
}

/** Ghép bộ minh hoạ với 5 trụ cột (slug khớp SITE_SECTIONS). */
export const ILLUSTRATION_SECTION_KITS: readonly IllustrationSectionKit[] = [
  {
    slug: "thoi-cuoc",
    name: "Thời cuộc",
    motif: "Tờ báo gấp, đồng hồ quả quýt",
    spot: ILLUSTRATION_ASSETS.spotThoiCuoc,
    pattern: ILLUSTRATION_ASSETS.patternThoiCuoc,
    suggestedCover: "typographic-poster",
  },
  {
    slug: "van-hoa-nghe-thuat",
    name: "Văn hoá – Nghệ thuật",
    motif: "Sách mở, đèn lồng giấy",
    spot: ILLUSTRATION_ASSETS.spotVanHoaNgheThuat,
    pattern: ILLUSTRATION_ASSETS.patternVanHoaNgheThuat,
    suggestedCover: "paper-collage",
  },
  {
    slug: "cong-nghe",
    name: "Công nghệ",
    motif: "Máy tính retro, vệ tinh giấy",
    spot: ILLUSTRATION_ASSETS.spotCongNghe,
    pattern: ILLUSTRATION_ASSETS.patternCongNghe,
    suggestedCover: "pattern-motif",
  },
  {
    slug: "doi-song",
    name: "Đời sống",
    motif: "Ấm trà, chén matcha, chậu cây",
    spot: ILLUSTRATION_ASSETS.spotDoiSong,
    pattern: ILLUSTRATION_ASSETS.patternDoiSong,
    suggestedCover: "matcha-cup",
  },
  {
    slug: "goc-nhin",
    name: "Góc nhìn",
    motif: "Sổ tay mở, bút máy",
    spot: ILLUSTRATION_ASSETS.spotGocNhin,
    pattern: ILLUSTRATION_ASSETS.patternGocNhin,
    suggestedCover: "editorial-frame",
  },
];

/** Giấy phép tự tạo cho bộ minh hoạ — không dùng asset bên thứ ba. */
export const ILLUSTRATION_LICENSE = {
  holder: "Matcha @ News",
  type: "Tác phẩm gốc — bản quyền nội bộ",
  summary:
    "Toàn bộ nét vẽ trong public/illustrations/ do Matcha @ News tự tạo bằng hình học SVG qua scripts/build-illustration-assets.mjs; không dùng ảnh, font hay bộ icon bên thứ ba.",
  allowed:
    "Dùng cho ảnh bìa, OG, social, trang nội bộ và /lab của Matcha @ News; tái tạo bằng pnpm illustrations:build.",
  thirdPartyAssets: false,
  attribution: "Không bắt buộc ghi công ngoài site; credit mặc định: Matcha @ News.",
} as const;

/** Luật sử dụng rút từ docs/02-DESIGN-SYSTEM.md §9. */
export const ILLUSTRATION_RULES = [
  {
    title: "Không chữ trên ảnh bìa chính",
    detail:
      "Cover SVG không chứa chữ để tiêu đề H1 không bị trùng lặp; OG động (P2-11) mới đặt chữ lên nền cover.",
  },
  {
    title: "Tối đa 1–2 chi tiết",
    detail: "Mỗi khung hình chỉ một cover/spot/pattern chính; không lặp tape hay stamp vô tội vạ.",
  },
  {
    title: "Alt có nghĩa",
    detail:
      'Ảnh bìa và spot mang nghĩa phải có alt tiếng Việt mô tả ngắn; trang trí thuần dùng alt="" + aria-hidden="true".',
  },
  {
    title: "Chỉ màu token",
    detail:
      "Mọi mảng màu lấy từ primitive trong src/styles/tokens.css; không gradient, không hex lạ ngoài script sinh.",
  },
  {
    title: "Tỷ lệ chuẩn",
    detail:
      "Cover 1600×900 (16:9), OG 1200×630, spot 320×320, pattern 160×160 lặp liền mạch; ảnh bìa luôn có width/height.",
  },
  {
    title: "Tác phẩm gốc",
    detail:
      "Không dùng ảnh AI tạo người/sự kiện thật hay asset bên thứ ba; mọi file sinh lại được từ script trong repo.",
  },
] as const;
