"use client";

import { useState, type ReactNode } from "react";
import { IconArrowRight, IconSearch } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Stamp } from "@/components/ui/stamp";
import {
  NewsletterForm,
  type NewsletterPayload,
  type NewsletterSubmitResult,
} from "@/components/editorial/newsletter-form";
import { SearchDialog } from "@/components/editorial/search-dialog";
import { TrendingList } from "@/components/editorial/trending-list";
import {
  DEMO_DATE,
  DEMO_EDITORIAL_PICKS,
  DEMO_SEARCH_GROUPS,
  DEMO_SEARCH_TRENDING,
  DEMO_TRENDING_RANGES,
} from "./editorial-demo-data";

function InteractiveCard({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <article className="rounded-[var(--radius-md)] border border-line bg-sheet p-5 shadow-[var(--shadow-paper)] md:p-6">
      <h3 className="font-sans text-label text-hojicha uppercase">{title}</h3>
      <p className="mt-1.5 font-sans text-caption text-muted">{note}</p>
      <div className="mt-5">{children}</div>
    </article>
  );
}

/** Demo tương tác cho các component biên tập — chỉ dùng trong /lab (mock submit, không gọi mạng). */
export function EditorialInteractive() {
  const [searchCount, setSearchCount] = useState(0);

  async function mockNewsletterSubmit(payload: NewsletterPayload): Promise<NewsletterSubmitResult> {
    await new Promise((resolve) => setTimeout(resolve, 450));
    if (payload.email.includes("loi")) {
      return {
        ok: false,
        message:
          "Email mẫu chứa “loi” — mô phỏng lỗi máy chủ để xem thông báo. Thử lại với email khác nhé.",
      };
    }
    return { ok: true };
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <InteractiveCard
        title="TrendingList · tab 24h / 7d / 30d"
        note="Radix Tabs: 24h có dữ liệu mẫu, 7d ít hơn, 30d rỗng để xem EmptyState. Không auto-refresh; mục “Biên tập chọn” tách riêng."
      >
        <TrendingList
          ranges={DEMO_TRENDING_RANGES}
          updatedAt={DEMO_DATE}
          editorialPicks={DEMO_EDITORIAL_PICKS}
        />
      </InteractiveCard>

      <div className="space-y-6">
        <InteractiveCard
          title="NewsletterForm · double opt-in"
          note="Nhập email bất kỳ (không gọi API). Nhập email có chứa “loi” để xem trạng thái lỗi; submit hợp lệ để xem trạng thái thành công có Matchi ôm thư."
        >
          <NewsletterForm onSubmit={mockNewsletterSubmit} headingLevel="h3" />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Stamp shape="rect">Lab · mock</Stamp>
            <p className="font-sans text-caption text-muted">
              Nút submit thật sẽ gọi <code className="font-mono">POST /api/newsletter</code> khi API
              được nối ở phase sau.
            </p>
          </div>
        </InteractiveCard>

        <InteractiveCard
          title="SearchDialog · ⌘K / Ctrl+K"
          note="Bấm nút hoặc Ctrl+K (Masthead phía trên giữ phím tắt toàn cục; bản demo này tắt phím tắt để tránh mở hai hộp thoại). Gõ để lọc, ↑↓ chọn, Enter mở, Esc đóng và trả focus."
        >
          <div className="flex flex-wrap items-center gap-3">
            <SearchDialog
              hotkey={false}
              trigger={
                <Button
                  variant="secondary"
                  leadingIcon={<IconSearch size={18} />}
                  onClick={() => setSearchCount((count) => count + 1)}
                  trailingIcon={<IconArrowRight size={18} />}
                >
                  Mở hộp tìm kiếm
                </Button>
              }
              groups={DEMO_SEARCH_GROUPS}
              trending={DEMO_SEARCH_TRENDING}
              searchEndpoint={null}
            />
            <p className="font-sans text-caption text-muted" role="status">
              Số lần bấm nút mẫu: {searchCount}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 font-sans text-caption text-muted">
              <Spinner size={16} />
              Trạng thái chờ (Spinner) khi tìm kiếm thật được nối.
            </span>
          </div>
        </InteractiveCard>
      </div>
    </div>
  );
}
