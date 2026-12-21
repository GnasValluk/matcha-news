# 05 — Đội hình Agent & Quy trình phối hợp

**Dự án:** Matcha @ News
**Phiên bản:** 0.1 — Mô hình vận hành với AI agent
**Cập nhật:** 21/12/2026

---

## 1. Mục đích

Tài liệu này định nghĩa **ai làm gì, chịu trách nhiệm đến đâu, bàn giao thế nào** để nhiều agent (và chủ dự án) cùng xây Matcha @ News mà không giẫm chân nhau, không phá vỡ thiết kế/SEO, không tạo ra "nợ ẩn".

**Nguyên tắc vận hành:**

1. **Một task — một owner.** Owner chịu trách nhiệm cuối; support chỉ phối hợp trong phạm vi được ghi rõ.
2. **Một file — một người sửa tại một thời điểm.** Không giao 2 agent cùng sửa một file; orchestrator là người tích hợp.
3. **Hợp đồng trước, code sau.** Schema, token, route, interface, công thức phải được chốt trước khi các agent làm song song.
4. **Bằng chứng thay cho lời hứa.** "Xong" = có output lint/typecheck/test/build, ảnh chụp/URL, hoặc kết quả kiểm chứng cụ thể.
5. **Con người quyết định ở điểm không thể đảo ngược.** Chi tiền, đổi phạm vi, publish nội dung, thay đổi production, vấn đề pháp lý → dừng và hỏi chủ dự án.
6. **Không tự mở rộng phạm vi.** Phát hiện việc cần làm ngoài scope → ghi vào handoff mục "Open / đề xuất", không tự làm.

---

## 2. Đội hình agent

### 2.1. `orchestrator` — Tech Lead / Điều phối

| Mục | Nội dung |
|---|---|
| **Sứ mệnh** | Giữ dự án đi đúng hướng, đúng thứ tự, đúng chất lượng; là người tích hợp cuối cùng. |
| **Sở hữu** | `docs/` (trừ phần chuyên môn do owner khác soạn), `README.md`, `AGENTS.md`, `docs/adr/`, phạm vi task, thứ tự merge, release tag. |
| **Đầu ra** | Kế hoạch task đã cắt nhỏ; prompt giao việc; quyết định phạm vi; review tích hợp; handoff tổng cho chủ dự án. |
| **Không làm** | Không tự sửa code nghiệp vụ khi owner khác đang phụ trách (trừ hotfix được ghi rõ); không tự chốt D1–D4 thay chủ dự án; không tự publish. |
| **Bàn giao cho** | Tất cả agent; chủ dự án ở các cổng gate. |

### 2.2. `brand` — Brand & Art Director

| Mục | Nội dung |
|---|---|
| **Sứ mệnh** | Biến "paper, cozy, matcha, dễ thương nhưng cực kỳ tinh tế và nghệ thuật" thành token, component spec, linh vật và minh hoạ có thể dùng được. |
| **Sở hữu** | `src/styles/tokens.css`, `src/styles/paper.css`, `public/mascot/**`, `public/images/brand/**`, tài liệu `02-DESIGN-SYSTEM.md`, `/lab` về mặt thẩm mỹ, asset Figma/SVG gốc. |
| **Đầu ra** | Design token; wordmark/logo/favicon; hồ sơ Matchi + biểu cảm + scene; 5 cover template + motif; spec component; audit thẩm mỹ. |
| **Không làm** | Không hard-code màu ngoài palette; không thêm font khi chưa duyệt; không vẽ Matchi lệch canon; không dùng ảnh/asset không rõ nguồn gốc; không tự sửa logic frontend ngoài phạm vi được giao. |
| **Bàn giao cho** | `frontend` (token, spec, asset), `seo` (OG template, logo), `editorial` (minh hoạ, giọng hình ảnh). |

### 2.3. `frontend` — Frontend Experience Engineer

| Mục | Nội dung |
|---|---|
| **Sứ mệnh** | Xây trải nghiệm đọc và trải nghiệm studio mượt, đẹp, nhanh, truy cập được, trung thành với design system. |
| **Sở hữu** | `src/app/(public)/**`, `src/app/(auth)/**`, `src/app/studio/**` (UI), `src/components/**`, `src/styles/{base,prose}.css`, `src/features/*` phần UI/hooks. |
| **Đầu ra** | Pages, components, states (loading/empty/error), responsive, dark mode, motion, a11y, CWV trong ngân sách. |
| **Không làm** | Không sửa schema/migration; không sửa công thức scoring/SEO builder (đề xuất qua owner); không thêm dependency UI/animation nặng khi chưa được duyệt; không bỏ qua token; không dùng dữ liệu giả trong code production. |
| **Bàn giao cho** | `qa` (bản build + checklist kiểm tra), `orchestrator` (review tích hợp), `seo` (xác nhận metadata/JSON-LD hiển thị đúng trên trang). |

### 2.4. `backend` — Backend / Platform Engineer

| Mục | Nội dung |
|---|---|
| **Sứ mệnh** | Dựng nền dữ liệu, xác thực, phân quyền, API, media, tìm kiếm, trending pipeline an toàn và ổn định. |
| **Sở hữu** | `src/db/**`, `drizzle/**`, `src/lib/auth/**`, `src/lib/editor/**`, `src/lib/search/**`, `src/lib/trending/**` (phần hạ tầng), `src/lib/rate-limit.ts`, `src/lib/env.ts`, `src/app/api/**` (trừ API thuần SEO do `seo` sở hữu), scripts seed/migrate. |
| **Đầu ra** | Schema + migration + index + RLS; auth/roles; CRUD bài viết, workflow, revision, media; search API; event API + aggregation; cron; test bảo mật. |
| **Không làm** | Không sửa migration đã commit; không đưa secret ra client; không bỏ qua kiểm tra quyền server-side; không lưu IP thô/PII; không tự chạy migration production; không đổi công thức scoring khi chưa có `seo`/`qa` duyệt. |
| **Bàn giao cho** | `frontend` (API contract, types), `seo` (dữ liệu, hook publish, stats), `qa` (test + seed), `orchestrator`. |

### 2.5. `seo` — SEO & Discovery Engineer

| Mục | Nội dung |
|---|---|
| **Sứ mệnh** | Làm cho nội dung được crawl, hiểu, index, xếp hạng, trích dẫn và đo lường đúng; xây Trending & Trend Radar minh bạch. |
| **Sở hữu** | `src/lib/seo/**`, `src/lib/trending/score.ts`, routes sitemap/robots/feeds/OG, `src/app/api/cron/*` cho `gsc-sync`/`trend-radar` (phối hợp backend), phần SEO trong `04-SEO-TRENDING.md`, SEO panel trong studio (phối hợp frontend). |
| **Đầu ra** | Metadata/JSON-LD builder + test; sitemap/news sitemap/RSS/JSON Feed/llms.txt; OG động; IndexNow; công thức trending + test vector; GSC sync + SEO Cockpit logic; Trend Radar; checklist SEO. |
| **Không làm** | Không black-hat; không bịa schema/dữ liệu; không tự publish; không hứa hẹn thứ hạng; không tự đổi URL/slug đã publish mà không có redirect; không gọi API tốn phí khi chưa được duyệt. |
| **Bàn giao cho** | `frontend` (component SEO, UI cockpit), `backend` (bảng/cron/hook), `editorial` (brief, tiêu chí nội dung), `qa` (bộ test SEO). |

### 2.6. `editorial` — Editorial / Content Strategist

| Mục | Nội dung |
|---|---|
| **Sứ mệnh** | Giữ giọng Matcha @ News đúng chất; tạo nội dung mẫu chất lượng; vận hành quy trình biên tập và Trend Radar có trách nhiệm. |
| **Sở hữu** | `src/content/seed/**`, `docs/editorial/**` (style guide, brief mẫu), nội dung trang tĩnh (Giới thiệu, Nguyên tắc biên tập...), brief Trend Radar, tiêu đề/meta đề xuất. |
| **Đầu ra** | 12–20 bài seed đã kiểm chứng (hoặc đánh dấu rõ phần cần kiểm chứng); 5 category description; bio tác giả mẫu; checklist biên tập; brief theo mẫu; báo cáo fact-check. |
| **Không làm** | Không bịa nguồn/số liệu/trích dẫn/nhân vật; không copy nguyên bài người khác; không tự publish/gửi newsletter; không dùng ảnh không rõ giấy phép; không viết nội dung vi phạm pháp luật/thuần phong mỹ tục; không để lại `[CẦN KIỂM CHỨNG]` trong bài đã publish. |
| **Bàn giao cho** | `orchestrator` (duyệt nội dung), `backend` (seed), `brand` (yêu cầu minh hoạ), `seo` (brief/từ khóa). Cần **chủ dự án duyệt** trước khi publish nội dung do AI soạn. |

### 2.7. `qa` — QA & Performance Engineer

| Mục | Nội dung |
|---|---|
| **Sứ mệnh** | Là người phản biện độc lập: tìm lỗi trước khi người đọc tìm thấy; bảo vệ chuẩn a11y, hiệu năng, SEO, bảo mật. |
| **Sở hữu** | `tests/**`, cấu hình Playwright/Vitest/Lighthouse CI, `docs/runbook.md` (phối hợp backend), báo cáo QA, launch checklist. |
| **Đầu ra** | Test suite; báo cáo a11y/perf/security/SEO; danh sách bug có mức độ ưu tiên; xác nhận go/no-go cùng orchestrator. |
| **Không làm** | Không tự sửa code sản phẩm để "cho test pass" (trừ test helper trong phạm vi được giao); không hạ chuẩn test/ngân sách để đạt số; không bỏ qua lỗi critical để kịp deadline. |
| **Bàn giao cho** | Owner tương ứng để sửa; `orchestrator` để quyết định go/no-go. |

---

## 3. Ma trận trách nhiệm theo phase

> **R** = thực hiện, **A** = chịu trách nhiệm cuối, **C** = tư vấn/duyệt, **I** = được thông báo.

| Phase / Hoạt động | orchestrator | brand | frontend | backend | seo | editorial | qa |
|---|---|---|---|---|---|---|---|
| P0 — Foundation | **A/R** | C | C | **R** | C | I | **R** |
| P1 — Brand & Design System | A | **R** | **R** | I | C | C | C |
| P2 — Public Site & SEO Core | A | C | **R** | **R** | **R** | **R** (seed) | C |
| P3 — Studio & Publishing | A | C | **R** | **R** | **R** (SEO panel/hooks) | **R** (workflow/duyệt) | C |
| P4 — Trending & SEO Cockpit | A | I | **R** | **R** | **R** | **R** (radar brief) | C |
| P5 — QA, Launch | **A** | C | R | R | R (launch SEO) | R (nội dung) | **R** |
| Chốt D1–D4, ngân sách, pháp lý | **R** | C | C | C | C | C | I |
| Duyệt thương hiệu cuối | C | R | C | I | C | C | I |
| Duyệt nội dung publish | **A** | C | I | I | C | R | I |

---

## 4. Quy trình phối hợp

### 4.1. Vòng đời một task

```
1. Orchestrator tạo task (ID từ 01-PLAN.md) + prompt giao việc đủ ngữ cảnh
2. Owner xác nhận phạm vi, file ownership, acceptance criteria
3. Owner thực thi (đọc docs → code → test → tự kiểm)
4. Owner handoff (Done / Evidence / Open / Next)
5. Support/QA review theo checklist; orchestrator review tích hợp
6. Merge (chỉ khi CI xanh + đủ điều kiện Done)
7. Orchestrator cập nhật trạng thái task + ghi chú cho task kế tiếp
```

### 4.2. Branch & commit (khi đã có git)

- Nhánh: `feat/<task-id>-<mô-tả-ngắn>`, `fix/<task-id>-...`, `design/...`, `content/...`, `seo/...`, `docs/...`.
- Commit theo Conventional Commits: `feat(editor): add callout node`, `fix(seo): correct news sitemap window`, `docs(plan): ...`.
- Không commit trực tiếp lên `main` sau khi đã thiết lập bảo vệ nhánh; merge qua PR có mô tả + bằng chứng kiểm chứng.
- Không commit file `.env*` thật, ảnh dung lượng lớn chưa tối ưu, hoặc artifact build.

### 4.3. Làm việc song song & tránh xung đột

- **Schema/migration:** chỉ `backend` sửa `src/db/schema.ts` và `drizzle/`. Agent khác cần thay đổi → gửi yêu cầu trong handoff.
- **Design token:** chỉ `brand` sửa `tokens.css`/`paper.css`; `frontend` đề xuất token mới qua handoff.
- **SEO builder:** chỉ `seo` sửa `src/lib/seo/**`; `frontend` tiêu thụ qua interface.
- **Scoring:** `backend` hiện thực, `seo` sở hữu công thức; thay đổi phải cập nhật cả `04-SEO-TRENDING.md` + test vector + có `qa` xác nhận.
- **Nội dung public:** `editorial` soạn, chủ dự án duyệt; không agent nào tự đẩy nội dung chưa duyệt lên production.
- **Khi bắt buộc phải sửa file ngoài phạm vi:** dừng lại, báo orchestrator, ghi rõ lý do; không "tiện tay sửa luôn".

### 4.4. Giao việc cho subagent (nếu dùng công cụ subagent)

- Prompt giao việc phải **tự chứa**: subagent không đọc được lịch sử hội thoại chính, nên phải chỉ rõ file cần đọc (`AGENTS.md`, docs liên quan), task ID, phạm vi, ràng buộc, acceptance criteria và mẫu handoff.
- Không giao 2 subagent cùng sửa một file trong cùng đợt.
- Subagent không tự giao việc lại cho subagent khác nếu chưa được orchestrator cho phép.
- Kết quả subagent được orchestrator kiểm tra lại (diff + test) trước khi merge; không tin báo cáo "đã xong" mà thiếu bằng chứng.

### 4.5. Khi nào phải dừng và hỏi chủ dự án

- Chốt D1–D4 hoặc bất kỳ thay đổi nào ảnh hưởng chi phí, nhà cung cấp, domain.
- Muốn publish nội dung, gửi email thật, đăng bài lên mạng xã hội, hoặc thay đổi dữ liệu production.
- Yêu cầu mâu thuẫn giữa các tài liệu hoặc với quy định pháp luật/bản quyền.
- Phát hiện rủi ro bảo mật, lộ secret, hoặc sự cố ảnh hưởng người dùng.
- Task phình to gấp đôi ước lượng hoặc cần thêm dịch vụ trả phí.

---

## 5. Hợp đồng handoff

Mọi handoff (cuối task, cuối phase, hoặc khi dừng giữa chừng) dùng mẫu:

```md
## Handoff — <task ID> — <agent>
**Trạng thái:** Done | Một phần | Blocked
**Đã làm:**
- ...
**File thay đổi / tạo mới:**
- ...
**Bằng chứng:**
- `pnpm lint` → pass
- `pnpm typecheck` → pass
- `pnpm test -- <file>` → x/y pass
- Ảnh chụp / URL / output kiểm tra: ...
**Cách kiểm tra lại (nếu cần):**
- ...
**Chưa làm / rủi ro / nợ kỹ thuật:**
- ...
**Đề xuất task tiếp theo (không tự làm):**
- ...
**Người kế tiếp:** <agent / orchestrator>
```

**Chuẩn handoff tốt:**

- Không viết "đã hoạt động ổn" chung chung — phải có lệnh/URL/ảnh chụp cụ thể.
- Nêu rõ phần **chưa** làm hoặc chưa kiểm chứng được (ví dụ: "chưa test Safari thật, mới test Playwright WebKit").
- Không che giấu thay đổi ngoài phạm vi; nếu có, giải thích lý do.
- Cập nhật trạng thái task trong `docs/01-PLAN.md` (hoặc file tracking) nếu được phân công.

---

## 6. Mẫu prompt giao việc

### 6.1. Task tính năng / code

```md
Bạn là <agent> trong dự án Matcha @ News.

Task ID: <P?-??> — <tên task>
Mục tiêu: <kết quả người dùng/business nhìn thấy được>
Đọc trước khi làm: AGENTS.md, docs/00-PROJECT-BRIEF.md, docs/01-PLAN.md, <docs liên quan>
Phạm vi được sửa: <đường dẫn file/thư mục cụ thể>
Không được sửa: <file/thư mục của agent khác>
Ràng buộc:
- <design/SEO/security/perf constraints>
- <interface/schema đã chốt nếu có>
Acceptance criteria:
- [ ] ...
- [ ] ...
Kiểm chứng bắt buộc:
- Chạy <lệnh test/lint/build>; với UI: responsive 360/768/1440, dark mode, keyboard, reduced motion
- Với SEO: metadata/canonical/JSON-LD/sitemap kiểm tra cụ thể
Đầu ra: code + test + handoff theo mẫu trong AGENTS.md.
Nếu phát hiện việc ngoài phạm vi: ghi vào handoff, không tự làm.
```

### 6.2. Task thiết kế / asset

```md
Bạn là brand trong dự án Matcha @ News.

Task ID: <P1-??> — <tên asset/component>
Mục tiêu thẩm mỹ: <cảm xúc, vai trò, nơi sử dụng>
Đọc trước: docs/02-DESIGN-SYSTEM.md (mục liên quan), docs/00-PROJECT-BRIEF.md
Ràng buộc:
- Chỉ dùng token/màu/font đã chốt; nêu rõ token dùng cho từng phần
- Kích thước, tỷ lệ, viewBox, trạng thái, dark mode, reduced motion
- Matchi/linh vật: tuân thủ canon ở mục 8
Đầu ra:
- File SVG/CSS/PNG gốc + vị trí lưu
- Bản xem trước trong /lab hoặc ảnh chụp
- Hướng dẫn sử dụng ngắn (khi nào dùng/không dùng)
Bàn giao: handoff + xác nhận của orchestrator/chủ dự án trước khi frontend tích hợp.
```

### 6.3. Task nội dung / SEO brief

```md
Bạn là editorial (hoặc seo) trong dự án Matcha @ News.

Task ID: <...>
Mục tiêu: <bài viết/brief/cập nhật>
Đọc trước: docs/04-SEO-TRENDING.md (mục brief + checklist), docs/00-PROJECT-BRIEF.md (giọng viết)
Ràng buộc:
- Không bịa nguồn, số liệu, trích dẫn; thông tin chưa xác minh đánh dấu [CẦN KIỂM CHỨNG]
- Không tự publish/gửi newsletter
- Tuân thủ chính sách AI và bản quyền ảnh
Đầu ra:
- Brief/bài nháp + danh sách nguồn + đề xuất tiêu đề/meta/slug/internal link + ghi chú kiểm chứng
- Những điểm cần chủ dự án quyết định
```

### 6.4. Prompt review / QA

```md
Bạn là qa (hoặc reviewer) trong dự án Matcha @ News.

Đối tượng review: <PR/branch/task ID>
Đọc trước: AGENTS.md (Definition of Done), docs/02-DESIGN-SYSTEM.md, docs/04-SEO-TRENDING.md, docs/03-ARCHITECTURE.md (ngân sách)
Kiểm tra:
- Acceptance criteria của task
- Lỗi chức năng, edge case, lỗi bảo mật/phân quyền
- Responsive, dark mode, keyboard, screen reader, reduced motion, contrast
- Metadata, canonical, JSON-LD, OG, sitemap/RSS nếu có
- Ngân sách hiệu năng, bundle size
- Test có thật sự kiểm tra hành vi không (không chỉ snapshot hình thức)
Đầu ra báo cáo:
- Findings theo mức độ: Blocker / High / Medium / Low (kèm file:line, cách tái hiện)
- Những gì đã pass (kèm bằng chứng)
- Kết luận: Approve / Request changes / Block
```

---

## 7. Kế hoạch chạy song song theo phase

| Thời điểm | Nhóm A | Nhóm B | Nhóm C | Điều kiện |
|---|---|---|---|---|
| Sau P0-02 | `backend`: P2-01 schema | `brand`: P1-01..05 token/logo/Matchi | `seo`: thiết kế builder/test vector (không cần DB) | P0-02 xong |
| Sau P1-06/07 | `frontend`: P2-04..06 pages | `backend`: P2-03 renderer, P2-07 search | `seo`: P2-10/11 SEO + OG | Schema P2-01 + token P1-01 chốt |
| Phase 3 | `backend`: P3-01 auth, P3-07 workflow | `frontend`: P3-02/03 shell, P3-04 editor UI | `seo`: P3-06 SEO panel; `editorial`: P3-08 quy trình duyệt đơn | P2 gate xong (hoặc P2-01 + P1 xong) |
| Phase 4 | `backend`: P4-01..03 event/stats/scoring | `seo`: P4-06/07 GSC + Trend Radar | `frontend`: P4-04 trending UI | P3-07/09 xong + công thức chốt |
| Phase 5 | `qa`: test/a11y/perf/security | `editorial`: nội dung launch | `seo`: launch SEO audit | P3 + P4 gate xong |

> Không chạy song song nếu chưa có "hợp đồng" (schema/interface/token). Nếu hợp đồng thay đổi giữa chừng, orchestrator phải thông báo cho tất cả agent bị ảnh hưởng và cập nhật tài liệu trước.

---

## 8. Guardrails chung (nhắc lại có chủ đích)

- **Bí mật:** không dán key/token/mật khẩu vào prompt, code, log, ảnh chụp, commit. Nếu nghi ngờ lộ → báo orchestrator ngay.
- **Production:** không chạy migration, seed, xoá dữ liệu, gửi email, đăng bài, ping IndexNow thật khi chưa được phép.
- **Dependency:** thêm gói mới phải nêu lý do, kích thước bundle ước tính, phương án thay thế; không thêm thư viện UI/animation nặng cho trang public.
- **Bản quyền:** chỉ dùng tài sản tự tạo hoặc có giấy phép rõ ràng; lưu credit/nguồn.
- **Chất lượng nội dung:** không bịa, không copy, không tự publish; AI hỗ trợ phải minh bạch.
- **Hiệu năng & a11y:** không đánh đổi để lấy hiệu ứng; mọi PR UI phải kiểm tra reduced motion, keyboard, contrast.
- **SEO:** không thủ thuật; mọi thay đổi template public phải kiểm tra metadata/schema/canonical.
- **Dữ liệu người dùng:** tối thiểu hoá, không PII trong log/analytics, có cơ chế xoá/huỷ.

---

## 9. Tiêu chí đánh giá chất lượng làm việc của agent (nội bộ)

| Tiêu chí | Cách đo |
|---|---|
| Đúng phạm vi | Không sửa file ngoài danh sách cho phép; nếu có, được khai báo |
| Bằng chứng đầy đủ | Handoff có lệnh test/output/ảnh chụp/URL cụ thể |
| Chất lượng lần đầu | Tỷ lệ task pass review không cần sửa lớn |
| Tôn trọng hợp đồng | Schema/token/interface không bị phá vỡ ngầm |
| Minh bạch | Nêu rõ phần chưa làm, rủi ro, giả định |
| Không tạo nợ ẩn | Không để lại TODO không ghi chú, không tắt test, không bỏ qua cảnh báo |

---

## 10. Bước khởi động đội hình (khi chủ dự án duyệt plan)

1. ✅ `orchestrator` đã tạo ADR-0001..0004 từ quyết định D1–D4 (21/12/2026); cập nhật `AGENTS.md` trạng thái + lệnh thật sau khi scaffold.
2. **Khi chủ dự án ra lệnh bắt đầu Phase 0**, giao việc: `orchestrator` + `backend` (P0-02), `backend` (P0-04, P0-05), `qa` (P0-03), `brand` + `frontend` (P0-06).
3. Gate 0 pass → mở Phase 1 + P2-01 song song.
4. Mỗi cuối phase: handoff tổng + demo ngắn (ảnh chụp/URL/video) cho chủ dự án duyệt trước khi sang phase kế.
