/**
 * Nguồn sự thật cho bộ linh vật Matchi (P1-05).
 * File gốc nằm trong public/mascot/, sinh bởi scripts/build-mascot-assets.mjs (pnpm mascot:build).
 */
export const MASCOT_ASSETS = {
  characterSheet: "/mascot/matchi-character-sheet.svg",
  face: "/mascot/matchi-face.svg",
  face512: "/mascot/matchi-face-512.png",
  face1024: "/mascot/matchi-face-1024.png",
  expCurious: "/mascot/matchi-exp-curious.svg",
  expHappy: "/mascot/matchi-exp-happy.svg",
  expFocused: "/mascot/matchi-exp-focused.svg",
  expThoughtful: "/mascot/matchi-exp-thoughtful.svg",
  expSleepy: "/mascot/matchi-exp-sleepy.svg",
  expSurprised: "/mascot/matchi-exp-surprised.svg",
  expProud: "/mascot/matchi-exp-proud.svg",
  expApologetic: "/mascot/matchi-exp-apologetic.svg",
  sceneHeroPeek: "/mascot/matchi-scene-hero-peek.svg",
  sceneSearchEmpty: "/mascot/matchi-scene-search-empty.svg",
  sceneLost404: "/mascot/matchi-scene-lost-404.svg",
  sceneLetterNewsletter: "/mascot/matchi-scene-letter-newsletter.svg",
  sceneSpilledTea500: "/mascot/matchi-scene-spilled-tea-500.svg",
  sceneSleepFooter: "/mascot/matchi-scene-sleep-footer.svg",
  spotWhisk: "/mascot/matchi-spot-whisk.svg",
  spotLeaf: "/mascot/matchi-spot-leaf.svg",
  spotSip: "/mascot/matchi-spot-sip.svg",
} as const;

export const MASCOT_DIMENSIONS = {
  characterSheet: { width: 960, height: 600 },
  expression: { width: 512, height: 560 },
  scene: { width: 480, height: 360 },
  spot: { width: 96, height: 96 },
  spotSip: { width: 128, height: 128 },
  face: { width: 256, height: 256 },
  face512: { width: 512, height: 512 },
  face1024: { width: 1024, height: 1024 },
} as const;

export type MascotExpressionId =
  "curious" | "happy" | "focused" | "thoughtful" | "sleepy" | "surprised" | "proud" | "apologetic";

export interface MascotExpression {
  id: MascotExpressionId;
  name: string;
  src: string;
  alt: string;
  usage: string;
}

export const MASCOT_EXPRESSIONS: readonly MascotExpression[] = [
  {
    id: "curious",
    name: "Tò mò (mặc định)",
    src: MASCOT_ASSETS.expCurious,
    alt: "Matchi tò mò — mắt mở tròn, mầm trà vươn nhẹ",
    usage: "Hero, nhãn “Matchi”",
  },
  {
    id: "happy",
    name: "Vui",
    src: MASCOT_ASSETS.expHappy,
    alt: "Matchi vui — mắt cong, má hồng, tay vẫy chào",
    usage: "Newsletter thành công, chào mừng",
  },
  {
    id: "focused",
    name: "Tập trung",
    src: MASCOT_ASSETS.expFocused,
    alt: "Matchi tập trung — mắt nheo, cầm thìa gỗ khuấy trà",
    usage: "Đang tải, đang đọc",
  },
  {
    id: "thoughtful",
    name: "Suy tư",
    src: MASCOT_ASSETS.expThoughtful,
    alt: "Matchi suy tư — tay chống cằm, hơi trà cuộn trên đầu",
    usage: "Gợi ý chủ đề, Trend Radar",
  },
  {
    id: "sleepy",
    name: "Buồn ngủ",
    src: MASCOT_ASSETS.expSleepy,
    alt: "Matchi buồn ngủ — mắt lim dim, mầm trà rũ",
    usage: "Footer, chế độ tối, cuối bài",
  },
  {
    id: "surprised",
    name: "Ngạc nhiên",
    src: MASCOT_ASSETS.expSurprised,
    alt: "Matchi ngạc nhiên — mắt tròn to, mầm trà dựng đứng",
    usage: "Kết quả bất ngờ, 404 nhẹ nhàng",
  },
  {
    id: "proud",
    name: "Tự hào",
    src: MASCOT_ASSETS.expProud,
    alt: "Matchi tự hào — tay chống hông, tia sáng đỏ son",
    usage: "Đã lưu, đã đăng ký, thành tích",
  },
  {
    id: "apologetic",
    name: "Áy náy",
    src: MASCOT_ASSETS.expApologetic,
    alt: "Matchi áy náy — mắt nhìn lệch, giọt mồ hôi, cười gượng",
    usage: "404, 500, lỗi mạng, lỗi form",
  },
];

export type MascotSceneId =
  | "hero-peek"
  | "search-empty"
  | "lost-404"
  | "letter-newsletter"
  | "spilled-tea-500"
  | "sleep-footer";

export interface MascotScene {
  id: MascotSceneId;
  name: string;
  src: string;
  alt: string;
  usage: string;
}

export const MASCOT_SCENES: readonly MascotScene[] = [
  {
    id: "hero-peek",
    name: "Nhìn qua mép báo",
    src: MASCOT_ASSETS.sceneHeroPeek,
    alt: "Matchi nhìn qua mép một tờ báo lớn, bên cạnh chén trà bốc hơi",
    usage: "Hero trang chủ (desktop; mobile bản gọn)",
  },
  {
    id: "search-empty",
    name: "Tìm trên bản đồ",
    src: MASCOT_ASSETS.sceneSearchEmpty,
    alt: "Matchi cầm kính lúp soi bản đồ giấy, đầu nghiêng suy tư",
    usage: "Tìm kiếm không có kết quả",
  },
  {
    id: "lost-404",
    name: "Lạc giữa báo cũ",
    src: MASCOT_ASSETS.sceneLost404,
    alt: "Matchi áy náy ngồi giữa các tờ báo xếp lộn, cầm bản đồ và chén trà",
    usage: "404",
  },
  {
    id: "letter-newsletter",
    name: "Ôm thư bản tin",
    src: MASCOT_ASSETS.sceneLetterNewsletter,
    alt: "Matchi vui vẻ ôm phong thư lớn có con dấu @ đỏ son",
    usage: "Newsletter thành công / CTA bản tin",
  },
  {
    id: "spilled-tea-500",
    name: "Trà đổ",
    src: MASCOT_ASSETS.sceneSpilledTea500,
    alt: "Matchi áy náy bên chén trà đổ, tay cầm khăn giấy",
    usage: "500 / lỗi mạng",
  },
  {
    id: "sleep-footer",
    name: "Ngủ trên chồng báo",
    src: MASCOT_ASSETS.sceneSleepFooter,
    alt: "Matchi ngủ trên chồng báo gấp, mầm trà rũ, chén trà cạnh bên",
    usage: "Footer, trạng thái cuối trang",
  },
];

export type MascotSpotId = "whisk" | "leaf" | "sip" | "face";

export interface MascotSpot {
  id: MascotSpotId;
  name: string;
  src: string;
  alt: string;
  usage: string;
  width: number;
  height: number;
}

export const MASCOT_SPOTS: readonly MascotSpot[] = [
  {
    id: "whisk",
    name: "Cây đánh trà",
    src: MASCOT_ASSETS.spotWhisk,
    alt: "Matchi spot cây đánh trà tre",
    usage: "Trạng thái đang tải",
    width: MASCOT_DIMENSIONS.spot.width,
    height: MASCOT_DIMENSIONS.spot.height,
  },
  {
    id: "leaf",
    name: "Mầm trà",
    src: MASCOT_ASSETS.spotLeaf,
    alt: "Matchi spot hai lá trà non",
    usage: "Trạng thái thành công",
    width: MASCOT_DIMENSIONS.spot.width,
    height: MASCOT_DIMENSIONS.spot.height,
  },
  {
    id: "sip",
    name: "Nhấp trà",
    src: MASCOT_ASSETS.spotSip,
    alt: "Matchi nhấp trà sau chén, tới lui chờ tải thêm",
    usage: "Đang tải thêm",
    width: MASCOT_DIMENSIONS.spotSip.width,
    height: MASCOT_DIMENSIONS.spotSip.height,
  },
  {
    id: "face",
    name: "Mặt Matchi",
    src: MASCOT_ASSETS.face,
    alt: "Mặt Matchi — biểu cảm tò mò mặc định",
    usage: "Avatar tác giả mẫu / biểu cảm mặc định",
    width: MASCOT_DIMENSIONS.face.width,
    height: MASCOT_DIMENSIONS.face.height,
  },
];

/** Luật sử dụng rút từ docs/02-DESIGN-SYSTEM.md §8.4; UI dùng lại khi đặt Matchi. */
export const MASCOT_RULES = [
  {
    title: "Tần suất",
    detail: "Tối đa 1 scene / khung hình; ngoại lệ footer có scene ngủ + 1 spot nhỏ.",
  },
  {
    title: "Không vào thân bài",
    detail:
      "Không đặt trong thân bài, bảng dữ liệu hay editor; chỉ hero, empty state, lỗi, newsletter, footer.",
  },
  {
    title: "Kích thước tối thiểu",
    detail: "Mặt icon 24px · spot 40px · scene 120px mobile / 200px desktop.",
  },
  {
    title: "Khoảng trống an toàn",
    detail: "Bằng 1/2 chiều rộng thân Matchi; không xoay quá 8°, không lật gương tùy tiện.",
  },
  {
    title: "Accessibility",
    detail: 'Trang trí: alt="" + aria-hidden="true"; mang nghĩa: alt tiếng Việt mô tả ngắn.',
  },
  {
    title: "Chuyển động",
    detail: "Chớp mắt ~6s, hơi trà 6–8s, mầm trà 5s; dừng khi prefers-reduced-motion: reduce.",
  },
] as const;
