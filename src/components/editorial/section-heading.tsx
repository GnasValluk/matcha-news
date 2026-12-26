import { cn } from "@/components/ui/cn";
import { IconArrowRight } from "@/components/ui/icons";
import { Link } from "@/components/ui/link";

export interface SectionHeadingProps {
  /** Nhãn nhỏ phía trên tiêu đề (ví dụ "Xu hướng", "Chuyên mục"). */
  eyebrow?: string;
  title: string;
  description?: string;
  /** Link "Xem tất cả" — bỏ trống nếu mục không có trang đích. */
  href?: string;
  linkLabel?: string;
  headingLevel?: "h2" | "h3";
  id?: string;
  className?: string;
}

/** Tiêu đề khu vực dùng chung toàn site: nhãn nhỏ + Fraunces + nét cọ + link xem thêm. */
export function SectionHeading({
  eyebrow,
  title,
  description,
  href,
  linkLabel = "Xem tất cả",
  headingLevel = "h2",
  id,
  className,
}: SectionHeadingProps) {
  const Heading = headingLevel;
  return (
    <div
      className={cn(
        "flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-line pb-4",
        className,
      )}
    >
      <div className="max-w-2xl min-w-0">
        {eyebrow ? <p className="font-sans text-label text-hojicha uppercase">{eyebrow}</p> : null}
        <Heading id={id} className="mt-1.5 font-heading text-h2 text-ink">
          {title}
        </Heading>
        <span aria-hidden="true" className="section-brush mt-3" />
        {description ? <p className="mt-3 font-prose text-body text-muted">{description}</p> : null}
      </div>
      {href ? (
        <Link
          href={href}
          variant="inline"
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-ui font-medium"
        >
          {linkLabel}
          <IconArrowRight size={18} aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
