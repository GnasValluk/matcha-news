import NextLink from "next/link";
import type { ComponentProps } from "react";
import { cn } from "./cn";

export type LinkVariant = "inline" | "muted" | "nav";

const LINK_VARIANT_CLASS: Readonly<Record<LinkVariant, string>> = {
  inline: "text-matcha underline decoration-[1.5px] underline-offset-4 hover:text-ink",
  muted: "text-muted underline decoration-[1.5px] underline-offset-4 hover:text-ink",
  nav: "text-ink no-underline hover:text-matcha hover:underline hover:decoration-[1.5px] hover:underline-offset-4",
};

export interface LinkProps extends ComponentProps<typeof NextLink> {
  variant?: LinkVariant;
  /** Link ra ngoài: tự thêm target/rel an toàn nếu chưa truyền. */
  external?: boolean;
}

/** Liên kết nội tuyến — gạch chân offset 4px, hover đổi màu accent. */
export function Link({
  variant = "inline",
  external = false,
  href,
  className,
  target,
  rel,
  children,
  ...props
}: LinkProps) {
  const externalProps = external
    ? {
        target: target ?? "_blank",
        rel: rel ?? "noopener noreferrer",
      }
    : { target, rel };

  return (
    <NextLink
      href={href}
      className={cn(
        "rounded-[var(--radius-xs)] font-sans transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)]",
        LINK_VARIANT_CLASS[variant],
        className,
      )}
      {...externalProps}
      {...props}
    >
      {children}
    </NextLink>
  );
}
