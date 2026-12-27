import NextLink from "next/link";
import { cn } from "@/components/ui/cn";
import type {
  StudioIconKey,
  StudioNotification,
  StudioNotificationTone,
} from "@/features/studio/types";
import { StudioIcon } from "./studio-icon";

const TONE_ICON: Readonly<Record<StudioNotificationTone, StudioIconKey>> = {
  announcement: "bell",
  action: "alert",
  info: "info",
};

const TONE_ICON_CLASS: Readonly<Record<StudioNotificationTone, string>> = {
  announcement: "bg-matcha-soft text-matcha",
  action: "bg-[var(--color-note-surface)] text-[var(--color-on-note)]",
  info: "bg-sunk text-ink",
};

export interface NotificationPanelProps {
  notifications: readonly StudioNotification[];
  /** `true` khi truy vấn bài viết lỗi: nói rõ vì sao thiếu thông báo việc cần xử lý. */
  loadingFailed?: boolean;
  className?: string;
}

/** Khối "Thông báo" ở cột phải dashboard: announcement + việc cần xử lý thật. */
export function NotificationPanel({
  notifications,
  loadingFailed = false,
  className,
}: NotificationPanelProps) {
  return (
    <section
      aria-labelledby="studio-notifications-heading"
      className={cn(
        "rounded-[var(--radius-md)] border border-line bg-sheet p-4 shadow-[var(--shadow-paper)]",
        className,
      )}
    >
      <h2 id="studio-notifications-heading" className="font-heading text-h4 text-ink">
        Thông báo
      </h2>
      {notifications.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {notifications.map((item) => {
            return (
              <li
                key={item.id}
                className="rounded-[var(--radius-sm)] border border-line bg-page p-3"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={cn(
                      "mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)]",
                      TONE_ICON_CLASS[item.tone],
                    )}
                    aria-hidden="true"
                  >
                    <StudioIcon name={TONE_ICON[item.tone]} size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-sans text-ui font-semibold text-ink">{item.title}</p>
                    {item.description ? (
                      <p className="mt-1 font-sans text-caption text-muted">{item.description}</p>
                    ) : null}
                    {item.href && item.linkLabel ? (
                      <NextLink
                        href={item.href}
                        className="mt-1.5 inline-flex min-h-9 items-center rounded-[var(--radius-xs)] font-sans text-caption font-medium text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink"
                      >
                        {item.linkLabel}
                      </NextLink>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 rounded-[var(--radius-sm)] border border-dashed border-line bg-page p-3 font-sans text-caption text-muted">
          Chưa có thông báo nào. Thông báo từ tòa soạn và việc cần xử lý sẽ hiện ở đây.
        </p>
      )}
      {loadingFailed ? (
        <p role="status" className="mt-3 font-sans text-caption text-muted">
          Chưa tải được dữ liệu bài viết nên thông báo việc cần xử lý tạm ẩn.
        </p>
      ) : null}
    </section>
  );
}
