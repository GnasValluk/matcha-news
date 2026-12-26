import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";

export interface PullQuoteProps {
  children: ReactNode;
  /** Nguồn/người nói — chỉ truyền khi có thật. */
  cite?: string;
  className?: string;
}

/** Trích dẫn lớn kiểu tạp chí: Fraunces 500, ngoặc kép trang trí mờ, đường kẻ trên/dưới. */
export function PullQuote({ children, cite, className }: PullQuoteProps) {
  return (
    <figure className={cn("pull-quote", className)}>
      <blockquote className="pull-quote__body">
        <p>{children}</p>
      </blockquote>
      {cite ? <figcaption className="pull-quote__cite">{cite}</figcaption> : null}
    </figure>
  );
}
