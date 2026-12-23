/**
 * 15 bài mẫu (P2-02) phủ đủ 5 trụ cột, 6 loại bài (news, explainer, feature,
 * opinion, radar, evergreen), không dùng nguồn/số liệu/nhân vật thật.
 *
 * Tiêu đề/dek/SEO title và callout cảnh báo được builder thêm dấu "Bài mẫu"
 * tự động — dữ liệu dưới đây chỉ giữ phần nội dung gốc.
 */
import type { IllustrationSectionSlug } from "../../lib/illustrations.ts";
import { ILLUSTRATION_SPOTS } from "../../lib/illustrations.ts";
import type { TiptapDoc } from "../../lib/editor/types.ts";
import type { SampleAuthorKey } from "./authors.ts";
import type { SampleTagSlug } from "./taxonomy.ts";
import {
  blockquote,
  bold,
  bulletList,
  callout,
  doc,
  figureImage,
  h2,
  h3,
  internalLink,
  orderedList,
  paragraph,
  sidenote,
  tableData,
} from "./tiptap.ts";

export type SampleArticleType =
  "news" | "explainer" | "feature" | "opinion" | "radar" | "evergreen";

export interface SamplePostSeed {
  slug: string;
  section: IllustrationSectionSlug;
  articleType: SampleArticleType;
  author: SampleAuthorKey;
  publishedAt: string;
  updatedAt?: string;
  featuredRank?: number;
  editorialRank?: number;
  title: string;
  dek: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  secondaryKeywords: readonly string[];
  tags: readonly SampleTagSlug[];
  keyTakeaways?: readonly string[];
  content: TiptapDoc;
}

function spotFigure(slug: IllustrationSectionSlug) {
  const spot = ILLUSTRATION_SPOTS.find((item) => item.slug === slug);
  if (!spot) throw new Error(`Missing illustration spot for section ${slug}`);
  return figureImage({
    src: spot.src,
    alt: spot.alt,
    width: spot.width,
    height: spot.height,
    caption: spot.alt,
    credit: "Matcha @ News — minh hoạ tự tạo",
  });
}

export const SAMPLE_POSTS: readonly SamplePostSeed[] = [
  {
    slug: "doc-tin-cham-truoc-khi-chia-se",
    section: "thoi-cuoc",
    articleType: "explainer",
    author: "tac-gia-a",
    publishedAt: "2026-12-20T01:00:00.000Z",
    updatedAt: "2026-12-21T04:00:00.000Z",
    editorialRank: 1,
    title: "Một cách đọc tin chậm trước khi bấm chia sẻ",
    dek: "Ba câu hỏi ngắn để phân biệt một tin đáng đọc với một dòng trạng thái chỉ làm mình nóng máu.",
    seoTitle: "Đọc tin chậm trước khi chia sẻ",
    seoDescription:
      "Một quy trình ngắn, dễ nhớ để đọc tin có trách nhiệm trước khi bấm chia sẻ: xác định sự thật, tìm nguồn và chờ thêm một nhịp.",
    focusKeyword: "đọc tin chậm",
    secondaryKeywords: ["kỹ năng đọc tin", "chia sẻ thông tin"],
    tags: ["thoi-quen-doc", "doc-cham", "bien-tap"],
    keyTakeaways: [
      "Đọc hết bài và tách rõ điều được nêu như dữ kiện khỏi điều chỉ là cảm nhận.",
      "Tìm nguồn gốc trước khi tin vào một con số hay một câu trích dẫn.",
      "Chờ thêm một nhịp trước khi chia sẻ để tránh lan truyền thông tin chưa rõ.",
    ],
    content: doc(
      paragraph(
        "Có những dòng tin khiến ta muốn bấm chia sẻ ngay lập tức. Cảm giác đó không sai, nhưng nếu để nó quyết định thay mình thì rất dễ biến một buổi tối yên thành một vòng tranh luận không đâu. Cách đọc tin chậm bắt đầu từ ",
        internalLink("chuyên mục Thời cuộc", "/chu-de/thoi-cuoc"),
        " và chỉ mất thêm vài phút.",
      ),
      h2("Ba câu hỏi trước khi chia sẻ"),
      orderedList(
        [
          bold("Điều gì thực sự được nêu? "),
          "Gạch ra một câu duy nhất tóm tắt nội dung chính. Nếu không viết được, có thể mình chưa đọc kỹ.",
        ],
        [
          bold("Nguồn gốc nằm ở đâu? "),
          "Tìm tên tài liệu, tổ chức hoặc bài gốc. Không có nguồn rõ thì hãy coi đó là câu chuyện chưa xác minh.",
        ],
        [
          bold("Mình đang phản ứng với điều gì? "),
          "Phân biệt chuyện thật sự xảy ra với cảm giác bị kích động do cách viết tạo ra.",
        ],
      ),
      h2("Vì sao chờ thêm một nhịp lại khó"),
      paragraph(
        "Bởi vì phần thưởng đến ngay: một lượt thả tim, một câu trả lời, cảm giác mình vừa nắm bắt được điều gì đó. Đọc chậm không phủ nhận cảm giác ấy, chỉ đặt thêm một khoảng lặng nhỏ giữa cảm giác và hành động. Khoảng lặng đó là nơi ta quyết định mình muốn tin điều gì.",
      ),
      callout(
        "tip",
        "Mẹo nhỏ trước khi bấm nút",
        paragraph(
          "Thử đọc to câu mình sắp chia sẻ. Nếu nghe như một tiêu đề giật gân hơn là điều mình thực sự nghĩ, hãy viết lại bằng lời của mình trước.",
        ),
      ),
      blockquote(
        paragraph(
          "Chia sẻ không phải là nói to nhất, mà là giữ được điều mình tin là đúng sau khi đã hỏi lại vài lần.",
        ),
      ),
      h2("Một thói quen nhỏ có thể giữ lâu"),
      paragraph(
        "Không cần biến việc đọc tin thành một nghi thức nặng nề. Chỉ cần giữ một câu hỏi treo sẵn trong đầu trước mỗi lần chia sẻ, và thỉnh thoảng quay lại ",
        internalLink("nguyên tắc biên tập", "/nguyen-tac-bien-tap"),
        " của chúng tôi để nhắc mình về cùng một tiêu chuẩn ấy.",
      ),
    ),
  },
  {
    slug: "ban-tin-trong-ngay-va-nhip-doc",
    section: "thoi-cuoc",
    articleType: "news",
    author: "tac-gia-b",
    publishedAt: "2026-12-14T01:00:00.000Z",
    title: "Đọc bản tin trong ngày thế nào để không bị cuốn theo nhịp?",
    dek: "Một gợi ý nhỏ cho buổi sáng: chọn giờ, chọn mục, rồi đóng lại trước khi mở việc khác.",
    seoTitle: "Đọc bản tin trong ngày không bị cuốn theo nhịp",
    seoDescription:
      "Ba gợi ý để đọc bản tin trong ngày mà vẫn giữ được nhịp riêng: chọn khung giờ cố định, giới hạn mục cần đọc và đóng lại sau khi xem xong.",
    focusKeyword: "đọc bản tin trong ngày",
    secondaryKeywords: ["bản tin buổi sáng", "thói quen đọc tin"],
    tags: ["thoi-quen-doc", "song-cham"],
    content: doc(
      paragraph(
        "Bản tin được thiết kế để mở ra thật nhanh và đóng lại thật chậm. Nếu không tự đặt nhịp, rất dễ đến trưa mình vẫn còn lướt qua những dòng đã đọc từ sáng. Vài gợi ý dưới đây bắt đầu từ ",
        internalLink("chuyên mục Thời cuộc", "/chu-de/thoi-cuoc"),
        " và có thể áp dụng cho bất kỳ nguồn tin nào.",
      ),
      h2("Chọn một khung giờ cố định"),
      paragraph(
        "Đặt bản tin vào đúng một khung giờ trong ngày, ví dụ sau khi uống xong chén trà đầu tiên. Một khung giờ cố định giúp việc đọc tin không còn là phản xạ mỗi lần màn hình sáng lên.",
      ),
      h2("Giới hạn mục cần đọc"),
      bulletList(
        ["Chọn trước ba mục mình thực sự quan tâm và bỏ qua phần còn lại."],
        ["Đọc tiêu đề, nhặt ra bài đáng mở, phần còn lại chỉ lướt qua."],
        ["Ghi lại một bài muốn đọc kỹ để dành cho buổi tối."],
      ),
      h2("Đọc xong thì đóng lại"),
      paragraph(
        "Cảm giác tiếc vì bỏ lỡ một tin là bình thường. Nhưng phần lớn những gì thực sự quan trọng sẽ quay lại theo cách khác, và khi đó mình đã có thêm thời gian để nhìn nó rõ hơn. Nếu muốn giữ thêm thói quen đọc sâu, hãy ghé ",
        internalLink("Đời sống", "/chu-de/doi-song"),
        " để thử một nghi thức đọc nhỏ trước khi ngủ.",
      ),
      blockquote(
        paragraph("Tin tức không vơi đi khi ta ngừng lướt, nhưng sự bình tĩnh của ta thì có thể."),
      ),
    ),
  },
  {
    slug: "radar-mot-tin-dang-doc-khong-can-on-ao",
    section: "thoi-cuoc",
    articleType: "radar",
    author: "bien-tap",
    publishedAt: "2026-12-03T01:00:00.000Z",
    title: "Radar: một tin đáng đọc không cần phải ồn ào",
    dek: "Vài dấu hiệu nhỏ để nhận ra một bài viết có chiều sâu giữa rất nhiều tiêu đề giật gân.",
    seoTitle: "Một tin đáng đọc không cần ồn ào",
    seoDescription:
      "Radar nhanh của Matcha @ News: vài dấu hiệu để nhận ra một bài viết có chiều sâu mà không cần tiêu đề ồn ào hay lời kêu gọi quá mức.",
    focusKeyword: "tin đáng đọc",
    secondaryKeywords: ["radar", "đọc tin có chiều sâu"],
    tags: ["bien-tap", "doc-cham", "xu-huong"],
    content: doc(
      paragraph(
        "Giữa một màn hình đầy tiêu đề giật gân, bài viết đáng đọc thường bắt đầu bằng sự điềm tĩnh. Đây là một radar ngắn để nhận ra nó trong ",
        internalLink("chuyên mục Thời cuộc", "/chu-de/thoi-cuoc"),
        ".",
      ),
      h2("Dấu hiệu từ phần mở đầu"),
      bulletList(
        ["Nêu rõ điều bài viết muốn giải thích thay vì úp mở bằng câu hỏi giật mình."],
        ["Đặt vấn đề trong bối cảnh thay vì kể một câu chuyện cá biệt rồi khái quát."],
        ["Nói được điều gì chưa rõ, thay vì khẳng định tất cả trong một câu."],
      ),
      h2("Giữ lại một chỗ cho sự chậm"),
      paragraph(
        "Một bài tốt không ngại cho người đọc thời gian để hiểu. Khi đọc, hãy để ý xem mình có thấy nhẹ hơn sau khi biết thêm điều gì không, hay chỉ thấy nóng hơn và muốn tranh luận ngay. Nếu là vế sau, đó có thể là lúc nên dừng lại và xem ",
        internalLink("nguyên tắc biên tập", "/nguyen-tac-bien-tap"),
        " như một lời nhắc.",
      ),
      callout(
        "note",
        "Ghi chú radar",
        paragraph(
          "Đây là bản radar mẫu dùng để minh hoạ giao diện chuyên mục. Chúng tôi không gắn danh sách nguồn hay tín hiệu thật vào bài mẫu.",
        ),
      ),
    ),
  },
  {
    slug: "so-tay-giay-va-nghi-thuc-viet-tay",
    section: "van-hoa-nghe-thuat",
    articleType: "feature",
    author: "tac-gia-a",
    publishedAt: "2026-12-21T02:30:00.000Z",
    updatedAt: "2026-12-21T09:00:00.000Z",
    featuredRank: 2,
    editorialRank: 2,
    title: "Sổ tay giấy và nghi thức viết tay giữa ngày toàn màn hình",
    dek: "Một cuốn sổ nhỏ, một cây bút quen và vài phút yên trước khi mở máy — không phải để chống công nghệ, mà để giữ lại một nhịp riêng.",
    seoTitle: "Sổ tay giấy giữa ngày toàn màn hình",
    seoDescription:
      "Phác thảo một nghi thức viết tay nhỏ với sổ giấy: bắt đầu từ trang trắng, ghi điều cần nhớ và giữ lại một nhịp riêng giữa ngày làm việc.",
    focusKeyword: "sổ tay giấy",
    secondaryKeywords: ["viết tay", "văn hoá đọc", "sống chậm"],
    tags: ["van-hoa-doc", "sang-tao", "song-cham"],
    content: doc(
      paragraph(
        "Trên bàn làm việc có bao nhiêu màn hình, cũng có thể có một khoảng giấy. Không cần nhiều: một cuốn sổ bìa mềm, một cây bút viết trơn và một chỗ đủ sáng. Với ",
        internalLink("Văn hoá – Nghệ thuật", "/chu-de/van-hoa-nghe-thuat"),
        ", sổ tay không phải vật trang trí mà là một cách đánh dấu nhịp.",
      ),
      h2("Bắt đầu từ một trang giấy trắng"),
      paragraph(
        "Trang đầu tiên thường khó viết nhất. Đặt ra yêu cầu thấp thôi: ghi ngày, ba việc muốn nhớ và một câu để lại cho chính mình. Không cần hoàn chỉnh, không cần dành cho ai khác đọc. Mục đích chỉ là để tay làm quen lại với việc viết.",
      ),
      blockquote(
        paragraph(
          "Giấy không thông báo, không cập nhật và không giục. Nó chỉ nằm đó, chờ mình quay lại.",
        ),
      ),
      h2("Viết tay chậm hơn, nhưng nhìn thấy rõ hơn"),
      paragraph(
        "Viết tay buộc mình dừng lại ở từng chữ, và vì thế dễ nhận ra điều gì đang thực sự lặp đi lặp lại trong đầu. Một vài lợi ích có thể thử ngay:",
      ),
      bulletList(
        ["Gạch đầu dòng không cần đánh số để não tự sắp lại thứ tự ưu tiên."],
        ["Để lề trái rộng hơn bình thường, dành chỗ cho ghi chú sau này."],
        ["Đổi màu mực cho phần câu hỏi còn bỏ ngỏ để dễ tìm lại."],
      ),
      spotFigure("van-hoa-nghe-thuat"),
      h2("Một nghi thức nhỏ, không cần cầu kỳ"),
      orderedList(
        ["Mở sổ trước khi mở máy và viết ra điều muốn hoàn thành trong buổi sáng."],
        ["Trong ngày, chỉ ghi thêm một dòng khi có ý đáng giữ lại."],
        ["Cuối ngày, đọc lại trang vừa viết và gạch một việc đã xong."],
      ),
      paragraph(
        "Khi đã quen, nghi thức này có thể nối sang ",
        internalLink("Đời sống", "/chu-de/doi-song"),
        " bằng một tách trà đặt cạnh sổ. Không có gì bắt buộc, và đó chính là điều làm nó dễ duy trì.",
      ),
    ),
  },
  {
    slug: "vi-sao-mot-chen-tra-xanh-hop-voi-nhip-song-cham",
    section: "van-hoa-nghe-thuat",
    articleType: "explainer",
    author: "tac-gia-b",
    publishedAt: "2026-12-16T01:00:00.000Z",
    title: "Vì sao một chén trà xanh lại hợp với nhịp sống chậm",
    dek: "Không phải vì trà chậm, mà vì cách ta chờ nước nguội và nhìn màu trà loang dần.",
    seoTitle: "Vì sao chén trà xanh hợp với nhịp sống chậm",
    seoDescription:
      "Giải thích nhẹ nhàng vì sao một chén trà xanh có thể trở thành điểm dừng trong ngày: chờ nước nguội, nhìn màu trà loang và chọn một nhịp riêng.",
    focusKeyword: "trà xanh",
    secondaryKeywords: ["matcha", "sống chậm", "nghi thức uống trà"],
    tags: ["matcha", "tra-xanh", "song-cham"],
    keyTakeaways: [
      "Nghi thức pha trà tạo ra một khoảng dừng tự nhiên giữa các việc.",
      "Màu sắc và hương vị của trà xanh thay đổi theo cách ta quan sát và chờ đợi.",
      "Sống chậm ở đây là chọn nhịp, không phải từ chối mọi thứ nhanh.",
    ],
    content: doc(
      paragraph(
        "Trong ",
        internalLink("Văn hoá – Nghệ thuật", "/chu-de/van-hoa-nghe-thuat"),
        ", trà xanh thường xuất hiện như một chi tiết nhỏ. Nhưng chính những chi tiết nhỏ mới giữ được nhịp cho một ngày dài.",
      ),
      h2("Chờ nước nguội cũng là một phần của việc pha trà"),
      paragraph(
        "Khi đã quen với nước sôi rót ngay, việc chờ nước nguội đi đôi chút có thể khiến ta sốt ruột. Đó cũng là lúc đáng để ý: ta đang vội vì công việc thật sự gấp, hay chỉ vì đã quen với việc không chờ?",
      ),
      h2("Nhìn màu trà loang dần"),
      paragraph(
        "Màu trà loang trong chén là một tiến trình không tua nhanh được. Mỗi lần pha lại có một chút khác, tùy lượng trà, độ ấm và cả cách ta rót. Ba khoảnh khắc trong ngày có thể đổi vai trò của chén trà:",
      ),
      tableData(
        ["Khoảnh khắc", "Việc có thể làm", "Điều để ý"],
        [
          [
            "Đầu ngày",
            "Pha một chén nhỏ trước khi mở máy",
            "Nhìn màu trà trước khi nhấp ngụm đầu tiên",
          ],
          [
            "Giữa ngày",
            "Rót thêm nước ấm vào chén đã dùng",
            "Để ý hương trà nhạt dần theo thời gian",
          ],
          ["Cuối ngày", "Rửa và úp chén thật chậm", "Cảm nhận hơi ấm còn lại trên tay"],
        ],
      ),
      h2("Sống chậm là chọn nhịp"),
      paragraph(
        "Một chén trà không làm ngày dài đi, cũng không giải quyết mọi việc còn tồn. Nó chỉ tạo ra một điểm dừng nhỏ để ta thở đều hơn trước khi bước tiếp. Nếu muốn thử thêm, hãy xem cách chúng tôi giữ khoảng dừng ấy trong ",
        internalLink("Đời sống", "/chu-de/doi-song"),
        ".",
      ),
      blockquote(
        paragraph("Chậm không phải là làm ít đi, mà là biết mình đang làm gì vào lúc nào."),
      ),
    ),
  },
  {
    slug: "khoang-trang-tren-trang-in",
    section: "van-hoa-nghe-thuat",
    articleType: "opinion",
    author: "tac-gia-a",
    publishedAt: "2026-12-09T03:00:00.000Z",
    title: "Khoảng trắng trên trang in cũng là một phần của câu chuyện",
    dek: "Một ý kiến về sự tiết chế thị giác: chỗ để trống đôi khi là nơi người đọc thở.",
    seoTitle: "Khoảng trắng trên trang in",
    seoDescription:
      "Bài góc nhìn về tiết chế thị giác trên trang in: vì sao khoảng trắng, lề rộng và nhịp chữ có thể quan trọng ngang phần nội dung được viết.",
    focusKeyword: "khoảng trắng",
    secondaryKeywords: ["thiết kế trang in", "tiết chế thị giác", "văn hoá đọc"],
    tags: ["van-hoa-doc", "sang-tao", "goc-nhin-ca-nhan"],
    content: doc(
      paragraph(
        "Người ta thường nói về những gì được đặt lên trang: chữ, ảnh, màu, đường kẻ. Ít khi nói về những gì được để trống. Trong ",
        internalLink("Văn hoá – Nghệ thuật", "/chu-de/van-hoa-nghe-thuat"),
        ", khoảng trắng là một quyết định biên tập chứ không phải phần còn thừa.",
      ),
      h2("Không phải chỗ nào cũng cần được lấp đầy"),
      paragraph(
        "Có một áp lực rất dễ thấy khi làm trang: thấy chỗ trống liền muốn thêm một khung, một nhãn, một đường trang trí. Nhưng càng thêm nhiều thứ, mắt người đọc càng phải làm việc để phân biệt điều gì là chính. Khoảng trắng giúp trả lại thứ bậc cho nội dung.",
      ),
      h2("Tiết chế là một lựa chọn biên tập"),
      bulletList(
        ["Giữ lề đủ rộng để mắt có chỗ nghỉ giữa các dòng."],
        ["Chỉ dùng một chi tiết trang trí cho mỗi cụm nội dung."],
        ["Để tiêu đề đứng riêng thay vì bọc thêm nhiều nhãn màu."],
      ),
      blockquote(paragraph("Một trang giấy biết im lặng sẽ khiến người đọc chịu nghe hơn.")),
      h2("Lời mời cùng nhìn lại"),
      paragraph(
        "Ý kiến này không nhằm phủ nhận niềm vui của trang trí. Chỉ là một lời nhắc: trước khi thêm, hãy thử bỏ đi xem trang có dễ đọc hơn không. Chúng tôi đã ghi lựa chọn ấy vào ",
        internalLink("nguyên tắc biên tập", "/nguyen-tac-bien-tap"),
        " và vẫn đang tự kiểm lại mỗi tuần.",
      ),
    ),
  },
  {
    slug: "khi-thong-bao-day-du-lich-quyet-dinh-su-chu-y",
    section: "cong-nghe",
    articleType: "explainer",
    author: "tac-gia-b",
    publishedAt: "2026-12-19T03:00:00.000Z",
    title: "Khi thông báo đẩy quyết định sự chú ý của bạn",
    dek: "Một góc nhìn về mặc định của thiết bị: thứ được bật sẵn thường thắng.",
    seoTitle: "Thông báo đẩy và sự chú ý",
    seoDescription:
      "Giải thích vì sao mặc định thông báo trên thiết bị ảnh hưởng đến sự chú ý, và ba lần dừng đơn giản trước khi quyết định bật bất kỳ thông báo nào.",
    focusKeyword: "thông báo đẩy",
    secondaryKeywords: ["sự chú ý", "thói quen số", "kỹ thuật số"],
    tags: ["ky-thuat-so", "chu-y", "song-cham"],
    keyTakeaways: [
      "Mặc định của thiết bị không trung lập: cài đặt sẵn dễ trở thành thói quen.",
      "Mỗi thông báo được bật nên trả lời được ai gửi, vì việc gì và có gấp thật không.",
      "Tắt bớt thông báo là cách đơn giản để lấy lại quyền quyết định sự chú ý.",
    ],
    content: doc(
      paragraph(
        "Thiết bị mới thường chào chúng ta bằng một loạt câu hỏi: bật thông báo chứ? Cho phép theo dõi vị trí nhé? Khi bấm đồng ý liên tiếp, ta dễ quên rằng mình vừa giao cho người khác quyền gọi mình dậy. Từ ",
        internalLink("Công nghệ", "/chu-de/cong-nghe"),
        ", chúng tôi muốn nhìn kỹ hơn thói quen này.",
      ),
      h2("Mặc định không bao giờ là trung lập"),
      paragraph(
        "Một thông báo đến đúng lúc cần thì hữu ích. Nhưng thông báo đến giữa bữa ăn, giữa cuộc trò chuyện hay giữa một đoạn văn đang đọc lại có giá riêng. Giá đó không hiện trên hóa đơn, nó nằm ở sự gián đoạn bị lặp lại mỗi ngày.",
      ),
      h2("Ba lần dừng trước khi bật thông báo"),
      orderedList(
        [
          bold("Ai gửi? "),
          "Nếu không phải người thật sự cần liên lạc gấp, hãy để mặc định là tắt.",
        ],
        [bold("Vì việc gì? "), "Phân biệt tin nhắn với thông báo quảng cáo hay lời nhắc giữ chân."],
        [bold("Có gấp thật không? "), "Nếu có thể chờ đến khi mình mở ứng dụng, hãy để nó chờ."],
      ),
      callout(
        "note",
        "Một câu hỏi thay vì một mẹo",
        paragraph(
          "Thay vì hỏi mình có thể tắt bớt gì, thử hỏi: ứng dụng nào thực sự đáng được gọi mình vào bất kỳ lúc nào?",
        ),
      ),
      h2("Trả lại sự chú ý cho mình"),
      paragraph(
        "Việc tắt bớt thông báo không cần làm một lần cho hết. Thử một tuần chỉ giữ lại các cuộc gọi và tin nhắn từ người thân, rồi xem mình có bỏ lỡ điều gì thật sự quan trọng không. Nếu muốn đi tiếp cùng ý này, hãy đọc thêm ",
        internalLink("Đời sống", "/chu-de/doi-song"),
        ".",
      ),
      blockquote(
        paragraph("Sự chú ý là nơi mình đặt ngày hôm nay. Hãy để nó được đặt có chủ đích."),
      ),
    ),
  },
  {
    slug: "dat-lai-mac-dinh-cho-dien-thoai",
    section: "cong-nghe",
    articleType: "evergreen",
    author: "bien-tap",
    publishedAt: "2026-12-15T03:30:00.000Z",
    updatedAt: "2026-12-20T02:00:00.000Z",
    editorialRank: 3,
    title: "Đặt lại mặc định cho điện thoại: danh sách ngắn để bắt đầu",
    dek: "Một danh sách gợi ý để chiếc điện thoại phục vụ bạn nhiều hơn và gọi bạn ít hơn.",
    seoTitle: "Đặt lại mặc định cho điện thoại",
    seoDescription:
      "Danh sách ngắn để xem lại cài đặt mặc định trên điện thoại: thông báo, màn hình chính, chế độ tập trung và thói quen đặt điện thoại trước khi ngủ.",
    focusKeyword: "đặt lại mặc định",
    secondaryKeywords: ["thông báo điện thoại", "thói quen số", "sự chú ý"],
    tags: ["ky-thuat-so", "chu-y"],
    keyTakeaways: [
      "Bắt đầu bằng việc xem lại thông báo trước khi đổi giao diện hay cài thêm ứng dụng.",
      "Màn hình chính gọn hơn giúp giảm số lần mở ứng dụng theo phản xạ.",
      "Một góc đặt điện thoại cố định ngoài giờ làm việc tạo ra nhịp nghỉ rõ ràng.",
    ],
    content: doc(
      paragraph(
        "Không cần cài thêm ứng dụng quản lý thời gian hay đổi hẳn giao diện để bắt đầu. Với ",
        internalLink("Công nghệ", "/chu-de/cong-nghe"),
        ", thiết bị trở nên dễ thở hơn khi vài cài đặt mặc định được xem lại một cách có chủ đích.",
      ),
      h2("Trước khi bắt đầu"),
      paragraph(
        "Hãy chọn một buổi tối rảnh và chuẩn bị sẵn tâm thế: mục tiêu không phải là dùng ít đi cho bằng được, mà là biết rõ mình muốn thiết bị làm gì giúp mình. Có thể ghi ra giấy ba việc quan trọng nhất mình thường làm trên điện thoại.",
      ),
      h2("Danh sách ngắn"),
      bulletList(
        ["Tắt thông báo cho các ứng dụng không phải tin nhắn và cuộc gọi."],
        ["Đưa những ứng dụng dễ gây xao nhãng ra khỏi màn hình chính."],
        ["Bật chế độ tập trung trong khoảng thời gian làm việc hoặc đọc sách."],
        ["Đặt điện thoại ở một góc cố định khi ăn hoặc trước khi ngủ."],
        ["Xem lại quyền theo dõi vị trí và quảng cáo cá nhân hoá nếu không cần thiết."],
      ),
      h2("Sau một tuần"),
      paragraph(
        "Đừng vội đánh giá sau một ngày. Sau một tuần, hãy xem lại điều gì thực sự dễ chịu hơn và điều gì khiến mình bỏ lỡ việc cần thiết. Có thể bật lại một vài thông báo, miễn là đó là lựa chọn của mình chứ không phải của mặc định.",
      ),
      tableData(
        ["Nhóm thông báo", "Gợi ý", "Lý do để thử"],
        [
          ["Tin nhắn, cuộc gọi người thân", "Giữ lại", "Vẫn cần liên lạc trong ngày"],
          ["Mạng xã hội, trò chơi", "Tắt mặc định", "Mở khi mình chủ động muốn xem"],
          ["Thương mại, quảng cáo", "Tắt", "Không có việc gì gấp cần báo ngay"],
        ],
      ),
      paragraph(
        "Khi đã quen hơn với nhịp này, bạn có thể nối nó với thói quen đọc chậm trong ",
        internalLink("Đời sống", "/chu-de/doi-song"),
        ". Cả hai đều bắt đầu từ cùng một câu hỏi: mình muốn dành sự chú ý cho điều gì?",
      ),
    ),
  },
  {
    slug: "che-do-doc-tap-trung-thoi-quen-cu-duoc-thu-lai",
    section: "cong-nghe",
    articleType: "news",
    author: "tac-gia-a",
    publishedAt: "2026-12-13T02:00:00.000Z",
    title: "Chế độ đọc tập trung: một thói quen cũ đang được thử lại",
    dek: "Ít nút hơn, ít cột hơn, một cột chữ dài hơn — vài gợi ý để thử lại cách đọc trên màn hình.",
    seoTitle: "Chế độ đọc tập trung",
    seoDescription:
      "Gợi ý thử lại chế độ đọc tập trung trên trình duyệt và ứng dụng: giảm nút thao tác, giữ một cột chữ và tách việc đọc khỏi việc lướt.",
    focusKeyword: "đọc tập trung",
    secondaryKeywords: ["đọc trên màn hình", "thói quen đọc", "kỹ thuật số"],
    tags: ["doc-cham", "ky-thuat-so", "thoi-quen-doc", "xu-huong"],
    content: doc(
      paragraph(
        "Đọc một bài dài trên màn hình thường khó hơn đọc trên giấy, không hẳn vì chữ mà vì có quá nhiều thứ khác đang gọi mình. Trong ",
        internalLink("Công nghệ", "/chu-de/cong-nghe"),
        ", vài thói quen cũ về việc đọc đang được thử lại theo cách đơn giản hơn.",
      ),
      h2("Vì sao giao diện nhiều lựa chọn dễ làm ta mệt"),
      bulletList(
        ["Mỗi nút thêm trên màn hình là một lần phải quyết định có bấm hay không."],
        ["Nhiều cột nội dung và thanh bên làm mắt nhảy qua lại liên tục."],
        ["Thanh cuộn vô tận khiến ta khó biết mình đã đọc xong chưa."],
      ),
      h2("Thử trong mười lăm phút"),
      paragraph(
        "Hãy mở chế độ đọc của trình duyệt hoặc một ứng dụng chỉ hiển thị chữ, tắt các thông báo khác rồi đọc trọn một bài. Không cần đặt chỉ tiêu số bài. Mục tiêu duy nhất là đi hết một mạch từ tiêu đề đến dòng cuối và ghi lại một câu mình tâm đắc.",
      ),
      paragraph(
        "Cách này cũng giống tinh thần của ",
        internalLink("Văn hoá – Nghệ thuật", "/chu-de/van-hoa-nghe-thuat"),
        ": không phải từ chối công nghệ, chỉ là dùng công nghệ theo cách giúp mình đọc được trọn vẹn hơn.",
      ),
      callout(
        "tip",
        "Một chi tiết nhỏ",
        paragraph(
          "Đặt cỡ chữ lớn hơn một bậc so với thói quen. Mắt sẽ đỡ mỏi hơn, và ta cũng khó lướt nhanh qua câu chữ hơn.",
        ),
      ),
    ),
  },
  {
    slug: "ba-phut-cho-mot-tach-matcha",
    section: "doi-song",
    articleType: "explainer",
    author: "tac-gia-a",
    publishedAt: "2026-12-21T13:00:00.000Z",
    featuredRank: 1,
    editorialRank: 4,
    title: "Ba phút cho một tách matcha: nghi thức nhỏ buổi sáng",
    dek: "Không cần đồ nghề cầu kỳ: chỉ cần nước ấm, một chiếc chén quen và ba phút không nhìn màn hình.",
    seoTitle: "Ba phút cho một tách matcha",
    seoDescription:
      "Một nghi thức ngắn buổi sáng với matcha: chuẩn bị chén, nước ấm, và ba phút giữ nhịp trước khi bắt đầu ngày mới mà không nhìn màn hình.",
    focusKeyword: "tách matcha",
    secondaryKeywords: ["matcha", "nghi thức buổi sáng", "sống chậm"],
    tags: ["matcha", "tra-xanh", "song-cham"],
    keyTakeaways: [
      "Ba phút buổi sáng có thể trở thành một mốc chuyển tiếp trước khi bắt đầu ngày mới.",
      "Chuẩn bị chén, nước ấm và matcha theo thứ tự giúp việc pha trà nhẹ nhàng hơn.",
      "Điều quan trọng không nằm ở sự hoàn hảo mà ở việc giữ được khoảng dừng.",
    ],
    content: doc(
      paragraph(
        "Buổi sáng của nhiều người bắt đầu bằng việc mở điện thoại trước khi kịp mở cửa sổ. Trong ",
        internalLink("Đời sống", "/chu-de/doi-song"),
        ", chúng tôi thử một cách khác: để một tách matcha lên trước màn hình, dù chỉ trong ba phút.",
      ),
      h2("Chuẩn bị trước khi pha"),
      bulletList(
        ["Một chiếc chén quen đặt sẵn cạnh ấm nước."],
        ["Nước ấm để chờ nguội bớt trước khi rót vào chén."],
        ["Một thìa nhỏ dùng để khuấy, không cần dụng cụ chuyên dụng."],
        ["Một khăn giấy hoặc khăn vải gấp gọn bên cạnh."],
      ),
      h2("Ba phút diễn ra thế nào"),
      orderedList(
        ["Khoảnh khắc đầu: rót nước ấm vào chén và để mình thở chậm theo hơi trà."],
        ["Khoảnh khắc giữa: cho matcha vào, khuấy đều tay theo một chiều đến khi tan hết."],
        ["Khoảnh khắc cuối: nâng chén, đợi lớp bọt lắng xuống rồi mới nhấp ngụm đầu tiên."],
      ),
      callout(
        "tip",
        "Không cần hoàn hảo",
        paragraph(
          "Nếu trà còn chút cặn hay bọt chưa điều, cũng không sao. Nghi thức ở đây là khoảng dừng, không phải một bài kiểm tra.",
        ),
      ),
      h2("Giữ lại khoảng dừng"),
      paragraph(
        "Ba phút không đủ để thay đổi cả ngày, nhưng đủ để ta bước vào ngày mới với một chút tự chủ. Khi đã quen, có thể mang nghi thức này sang cả ",
        internalLink("Văn hoá – Nghệ thuật", "/chu-de/van-hoa-nghe-thuat"),
        " bằng một cuốn sổ nhỏ đặt cạnh chén trà.",
      ),
      blockquote(paragraph("Một ngày được bắt đầu bằng điều mình chọn, thay vì điều mình bị gọi.")),
    ),
  },
  {
    slug: "goc-ban-lam-viec-it-thong-bao-hon",
    section: "doi-song",
    articleType: "evergreen",
    author: "tac-gia-b",
    publishedAt: "2026-12-07T01:00:00.000Z",
    title: "Góc bàn làm việc ít thông báo hơn: vài gợi ý để bắt đầu",
    dek: "Sắp lại một góc nhỏ trên bàn để việc bắt đầu dễ hơn và việc dừng lại cũng nhẹ hơn.",
    seoTitle: "Góc bàn làm việc ít thông báo hơn",
    seoDescription:
      "Vài gợi ý sắp xếp góc bàn làm việc ít thông báo hơn: dọn mặt bàn, đặt điện thoại xa tầm tay, chuẩn bị nghi thức mở và đóng ngày làm việc.",
    focusKeyword: "góc bàn làm việc",
    secondaryKeywords: ["ít thông báo", "góc làm việc", "sống chậm"],
    tags: ["chu-y", "song-cham", "ky-thuat-so"],
    keyTakeaways: [
      "Dọn mặt bàn trước khi sắp lại thiết bị giúp việc bắt đầu nhẹ hơn.",
      "Điện thoại đặt ngoài tầm tay trong giờ làm việc giảm số lần mở theo phản xạ.",
      "Một nghi thức đóng ngày làm việc rõ ràng giúp ngừng công việc đúng lúc.",
    ],
    content: doc(
      paragraph(
        "Một góc bàn gọn không tự làm công việc dễ hơn, nhưng nó bớt đi vài tiếng ồn nhỏ mỗi ngày. Với ",
        internalLink("Đời sống", "/chu-de/doi-song"),
        ", hãy thử bắt đầu từ những thay đổi đơn giản nhất.",
      ),
      h2("Dọn mặt bàn trước, dọn thiết bị sau"),
      paragraph(
        "Lấy hết những thứ không cần dùng trong ngày ra khỏi mặt bàn, rồi chỉ đặt lại ba thứ thật sự cần: nơi làm việc, nước uống và một cuốn sổ ghi chú. Khi mặt bàn đã thoáng, việc xem lại thiết bị sẽ dễ hơn nhiều.",
      ),
      h2("Bốn điều nhỏ có thể thử"),
      bulletList(
        ["Đặt điện thoại úp mặt ở một góc bàn, ngoài tầm tay với."],
        ["Tắt thông báo không cần thiết trước khi bắt đầu phiên làm việc."],
        ["Chuẩn bị sẵn một cốc nước trước khi ngồi xuống."],
        ["Để một chiếc khăn nhỏ hoặc tấm lót đánh dấu chỗ đặt chén trà."],
      ),
      spotFigure("doi-song"),
      h2("Một nghi thức mở và đóng ngày làm việc"),
      orderedList(
        ["Mở ngày: viết ba việc quan trọng nhất lên sổ rồi mới mở các ứng dụng."],
        [
          "Đóng ngày: gạch việc đã xong, ghi một dòng cho ngày mai rồi cất điện thoại vào ngăn kéo.",
        ],
      ),
      paragraph(
        "Nếu muốn đi sâu hơn vào phía thiết bị, hãy xem danh sách trong ",
        internalLink("Công nghệ", "/chu-de/cong-nghe"),
        ". Còn nếu muốn bắt đầu chậm hơn nữa, một tách trà trước khi ngồi xuống là đủ.",
      ),
    ),
  },
  {
    slug: "nhat-ky-mot-ngay-doc-cham",
    section: "doi-song",
    articleType: "feature",
    author: "tac-gia-a",
    publishedAt: "2026-12-17T02:00:00.000Z",
    title: "Nhật ký một ngày đọc chậm",
    dek: "Không mở bảng tin trước khi uống xong chén trà, và những điều nhỏ khác đáng thử trong một ngày.",
    seoTitle: "Nhật ký một ngày đọc chậm",
    seoDescription:
      "Ghi chép mẫu về một ngày thử đọc chậm: để chén trà đi trước màn hình, chọn một bài dài thay vì lướt nhiều dòng, và đọc lại điều đã lưu.",
    focusKeyword: "ngày đọc chậm",
    secondaryKeywords: ["nhật ký", "đọc chậm", "sống chậm"],
    tags: ["doc-cham", "song-cham", "goc-nhin-ca-nhan", "matcha", "tra-xanh", "nhat-ky"],
    content: doc(
      paragraph(
        "Đây là ghi chép của một ngày thử không vội, bắt đầu từ ",
        internalLink("Đời sống", "/chu-de/doi-song"),
        " và kết thúc bằng một trang sổ tay. Không có kế hoạch gì lớn, chỉ là vài thay đổi nhỏ được giữ đều.",
      ),
      h2("Buổi sáng: chén trà trước, màn hình sau"),
      paragraph(
        "Bàn trà được dọn từ tối hôm trước. Sáng hôm sau, việc đầu tiên là đun nước và pha một tách matcha nhỏ. Điện thoại vẫn nằm trong phòng khác. Khi đã uống xong ngụm cuối, cảm giác bước vào ngày mới nhẹ hơn hẳn so với thói quen cũ.",
      ),
      h3("Điều để ý"),
      paragraph(
        "Trong mười phút không màn hình đầu tiên, tay vẫn có vài lần với theo phản xạ. Chỉ cần nhận ra và đặt tay trở lại quanh chén trà.",
      ),
      h2("Buổi trưa: một bài dài thay vì mười dòng lướt"),
      paragraph(
        "Thay vì mở bảng tin trong lúc nghỉ, mình chọn một bài dài và đọc trọn trong chế độ đọc tập trung. Mất thêm vài phút so với lướt, nhưng đổi lại là có một ý mới để suy nghĩ tiếp buổi chiều. Nếu muốn thử, hãy xem gợi ý trong ",
        internalLink("Văn hoá – Nghệ thuật", "/chu-de/van-hoa-nghe-thuat"),
        ".",
      ),
      h2("Buổi tối: đọc lại thứ mình đã lưu"),
      paragraph(
        "Thay vì lưu thêm bài mới, mình mở lại ba bài đã đánh dấu từ đầu tuần và ghi một câu cho mỗi bài. Phần lớn những gì từng thấy thú vị hôm trước, đến hôm nay đã không còn quan trọng bằng. Đó cũng là một cách đọc: biết mình không cần nhớ mọi thứ.",
      ),
      blockquote(
        paragraph("Một ngày đọc chậm không để lại nhiều bài đã đọc, chỉ để lại vài câu đáng nhớ."),
      ),
      paragraph(
        "Ghi chú cuối ngày: hôm sau có thể thử thêm một chút yên tĩnh trước khi ngủ. Xem thêm vài gợi ý ở ",
        internalLink("Góc nhìn", "/chu-de/goc-nhin"),
        " nếu muốn tiếp tục câu chuyện về nhịp sống.",
      ),
    ),
  },
  {
    slug: "cham-khong-co-nghia-la-cham-tre",
    section: "goc-nhin",
    articleType: "opinion",
    author: "bien-tap",
    publishedAt: "2026-12-18T01:30:00.000Z",
    editorialRank: 5,
    title: "Chậm không có nghĩa là chậm trễ",
    dek: "Một góc nhìn cá nhân về việc chọn đúng nhịp: nhanh khi cần, chậm khi đáng.",
    seoTitle: "Chậm không có nghĩa là chậm trễ",
    seoDescription:
      "Góc nhìn cá nhân về sự khác nhau giữa sống chậm và chậm trễ: biết việc gì cần nhanh, việc gì đáng dành thời gian, và giữ lời hẹn với chính mình.",
    focusKeyword: "sống chậm",
    secondaryKeywords: ["chậm trễ", "góc nhìn cá nhân", "nhịp sống"],
    tags: ["song-cham", "goc-nhin-ca-nhan", "bien-tap"],
    content: doc(
      paragraph(
        "Sống chậm thường bị hiểu thành làm gì cũng muộn. Không đúng. Trong ",
        internalLink("Góc nhìn", "/chu-de/goc-nhin"),
        ", chậm là một lựa chọn về nhịp chứ không phải lý do để bỏ lỡ trách nhiệm.",
      ),
      h2("Chậm là một lựa chọn về nhịp"),
      paragraph(
        "Có những việc nên làm nhanh: trả lời một người đang chờ, sửa một lỗi mình gây ra, đưa người đi cấp cứu. Cũng có những việc chỉ chín khi được đủ thời gian: đọc một bài dài, nghe hết một câu chuyện, hiểu vì sao mình phản ứng gay gắt với một ý kiến.",
      ),
      h2("Nhanh cũng cần có chỗ đứng"),
      paragraph(
        "Không nên biến sự chậm thành một phẩm chất cao quý để rồi coi thường những người làm việc nhanh. Điều đáng bàn là mình có đang chọn nhịp phù hợp với việc trước mắt hay không, chứ không phải nhịp nào trông đẹp hơn.",
      ),
      bulletList(
        ["Hỏi lại mục tiêu trước khi vội vàng cho xong."],
        ["Dành thời gian lâu hơn cho việc sẽ ảnh hưởng đến người khác."],
      ),
      blockquote(
        paragraph(
          "Chậm đúng lúc là tôn trọng việc mình làm. Nhanh đúng lúc là tôn trọng người đang chờ mình.",
        ),
      ),
      paragraph(
        "Nếu muốn thấy cách chúng tôi áp dụng tinh thần này vào việc đọc tin, hãy xem ",
        internalLink("Thời cuộc", "/chu-de/thoi-cuoc"),
        " hoặc đọc thêm ",
        internalLink("giới thiệu về Matcha @ News", "/gioi-thieu"),
        ".",
      ),
    ),
  },
  {
    slug: "tieu-de-khong-giat-gan-mot-lua-chon-bien-tap",
    section: "goc-nhin",
    articleType: "opinion",
    author: "bien-tap",
    publishedAt: "2026-12-11T01:30:00.000Z",
    title: "Tiêu đề không giật gân: một lựa chọn biên tập",
    dek: "Vì sao một tiêu đề nói đúng điều bài viết chứa đựng lại là cách tôn trọng người đọc.",
    seoTitle: "Tiêu đề không giật gân",
    seoDescription:
      "Bài góc nhìn về cách đặt tiêu đề không giật gân: nói đúng nội dung, tôn trọng thời gian người đọc và giữ niềm tin lâu dài với người xem.",
    focusKeyword: "tiêu đề không giật gân",
    secondaryKeywords: ["biên tập", "đạo đức báo chí", "tôn trọng người đọc"],
    tags: ["bien-tap", "goc-nhin-ca-nhan", "sang-tao"],
    content: doc(
      paragraph(
        "Một tiêu đề giật gân có thể giành được lượt nhấp hôm nay, nhưng cái giá thường trả vào ngày mai. Trong ",
        internalLink("Góc nhìn", "/chu-de/goc-nhin"),
        ", đây là một ghi chú về lựa chọn biên tập của chúng tôi.",
      ),
      h2("Một tiêu đề tốt trả lời được điều gì?"),
      bulletList(
        ["Nói rõ bài viết thực sự giải thích hay kể điều gì."],
        ["Không hứa hơn những gì nội dung có thể đưa ra."],
        ["Đủ gợi mở để người đọc tự quyết định có dành thời gian hay không."],
      ),
      h2("Tôn trọng người đọc bắt đầu từ dòng tít"),
      paragraph(
        "Người đọc đến với một bài viết bằng sự tin tưởng rằng tiêu đề sẽ không đánh lừa mình. Mỗi lần phóng đại quá mức, ta đang tiêu dần thứ tin tưởng đó. Vì vậy, khi một tiêu đề nghe quá kịch tính so với phần nội dung, việc viết lại không phải là làm mất đi sức hút, mà là giữ lại lời hứa.",
      ),
      callout(
        "note",
        "Ghi chú biên tập",
        paragraph(
          "Lựa chọn này nằm trong ",
          internalLink("nguyên tắc biên tập", "/nguyen-tac-bien-tap"),
          ". Chúng tôi không hứa hẹn thứ hạng tìm kiếm hay kết quả cụ thể từ việc đặt tiêu đề đúng.",
        ),
      ),
      paragraph(
        "Với những bài về thời sự, cách đặt tiêu đề này còn giúp người đọc bình tĩnh hơn trước khi bước vào nội dung. Bạn có thể thấy điều đó qua những bài trong ",
        internalLink("Thời cuộc", "/chu-de/thoi-cuoc"),
        ".",
      ),
    ),
  },
  {
    slug: "doc-ky-truoc-khi-tin-bon-cau-hoi",
    section: "goc-nhin",
    articleType: "evergreen",
    author: "tac-gia-b",
    publishedAt: "2026-12-05T02:30:00.000Z",
    updatedAt: "2026-12-19T05:00:00.000Z",
    title: "Đọc kỹ trước khi tin: bốn câu hỏi để tự hỏi",
    dek: "Một danh sách ngắn để kiểm tra lại điều mình vừa đọc, trước khi biến nó thành niềm tin hay lời khuyên.",
    seoTitle: "Đọc kỹ trước khi tin",
    seoDescription:
      "Bốn câu hỏi ngắn để kiểm tra điều mình vừa đọc trước khi tin hoặc chia sẻ: điều gì được nêu, nguồn ở đâu, còn thiếu gì và mình có đang bị thúc giục.",
    focusKeyword: "đọc kỹ trước khi tin",
    secondaryKeywords: ["kiểm chứng thông tin", "thói quen đọc", "văn hoá đọc"],
    tags: ["thoi-quen-doc", "doc-cham", "van-hoa-doc"],
    keyTakeaways: [
      "Một điều đáng tin thường nêu rõ điều gì là dữ kiện và điều gì còn chưa rõ.",
      "Tìm nguồn gốc trước khi tin vào số liệu hay câu trích dẫn.",
      "Hỏi xem thông tin còn thiếu góc nhìn nào trước khi kết luận.",
      "Để ý cảm giác bị thúc giục chia sẻ ngay lập tức.",
    ],
    content: doc(
      paragraph(
        "Đọc kỹ không có nghĩa là hoài nghi mọi thứ. Đó là dành cho thông tin mới một sự kiểm tra vừa đủ trước khi cất nó vào niềm tin của mình. Với ",
        internalLink("Góc nhìn", "/chu-de/goc-nhin"),
        ", đây là bốn câu hỏi dùng được với hầu hết bài viết.",
      ),
      h2("Bốn câu hỏi ngắn"),
      orderedList(
        [
          bold("Điều gì thực sự được nêu? "),
          "Tách phần dữ kiện cụ thể khỏi phần bình luận hay cảm xúc.",
        ],
        [
          bold("Nguồn gốc ở đâu? "),
          "Tìm tài liệu, tổ chức hoặc người có trách nhiệm đứng sau thông tin.",
        ],
        [
          bold("Điều gì còn thiếu? "),
          "Hỏi xem còn góc nhìn nào, số liệu nào hoặc bối cảnh nào chưa được kể.",
        ],
        [
          bold("Mình có đang bị thúc giục? "),
          "Nếu bài viết muốn mình phẫn nộ hoặc sợ hãi ngay, hãy đọc chậm lại.",
        ],
      ),
      h2("Khi nào nên dừng lại lâu hơn"),
      paragraph(
        "Những thông tin liên quan đến sức khỏe, tiền bạc hoặc danh tiếng của một người nên được kiểm tra lâu hơn. Không có bài viết mẫu nào thay thế được việc tự tìm nguồn đáng tin, và chúng tôi cũng không dùng bài mẫu để giả làm nguồn.",
      ),
      blockquote(
        paragraph(
          "Tin đi nhanh hơn sự hiểu. Đọc chậm là cách giữ cho hai thứ ấy không rời nhau quá xa.",
        ),
      ),
      sidenote(
        paragraph(
          "Mẹo nhỏ: trước khi chia sẻ, thử viết lại thông tin bằng một câu của riêng bạn. Nếu không viết nổi, có lẽ nên đọc lại hoặc bỏ qua.",
        ),
      ),
      paragraph(
        "Nếu muốn áp dụng khi đọc tin hằng ngày, bạn có thể bắt đầu từ ",
        internalLink("Thời cuộc", "/chu-de/thoi-cuoc"),
        " và ghi chú lại những lần mình đã đổi ý sau khi đọc kỹ.",
      ),
    ),
  },
];
