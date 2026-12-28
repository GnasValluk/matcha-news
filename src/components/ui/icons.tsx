import type { ReactNode, SVGProps } from "react";
import { cn } from "./cn";

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  /** Cạnh icon (px), mặc định 24 theo docs/02-DESIGN-SYSTEM.md §7.1. */
  size?: number;
}

function IconBase({
  size = 24,
  className,
  children,
  ...props
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...props}
    >
      {children}
    </svg>
  );
}

export function IconSearch(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </IconBase>
  );
}

export function IconClose(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </IconBase>
  );
}

export function IconCheck(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m5 12.5 4.5 4.5L19 7" />
    </IconBase>
  );
}

export function IconChevronDown(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m6 9 6 6 6-6" />
    </IconBase>
  );
}

export function IconChevronRight(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m9 6 6 6-6 6" />
    </IconBase>
  );
}

export function IconMenu(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </IconBase>
  );
}

export function IconMoon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
    </IconBase>
  );
}

export function IconArrowRight(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 12h14m-5-5 5 5-5 5" />
    </IconBase>
  );
}

export function IconCopy(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="9" y="9" width="11" height="11" rx="1.5" />
      <path d="M5 15V5.5A1.5 1.5 0 0 1 6.5 4H15" />
    </IconBase>
  );
}

export function IconInfo(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 7.5v.01" />
    </IconBase>
  );
}

export function IconAlert(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 4 3 20h18L12 4Z" />
      <path d="M12 10v4M12 17v.01" />
    </IconBase>
  );
}

export function IconBookmark(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M6 4h12v16l-6-4-6 4V4Z" />
    </IconBase>
  );
}

export function IconShare(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 15V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6" />
    </IconBase>
  );
}

export function IconExternal(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M14 4h6v6" />
      <path d="M20 4 10 14" />
      <path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" />
    </IconBase>
  );
}

export function IconFacebook(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M14 8h3V4h-3a4.5 4.5 0 0 0-4.5 4.5V11H7v4h2.5v6h4v-6H16l.8-4h-3.3V8.6c0-.4.2-.6.5-.6Z" />
    </IconBase>
  );
}

export function IconX(props: IconProps) {
  return (
    <IconBase {...props}>
      <path
        fill="currentColor"
        stroke="none"
        d="M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z"
      />
    </IconBase>
  );
}

export function IconLinkedin(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7 10v7M7 7v.01" />
      <path d="M11 17v-4a2.5 2.5 0 0 1 5 0v4" />
      <path d="M11 10v7" />
      <rect x="3" y="3" width="18" height="18" rx="2" />
    </IconBase>
  );
}

/* ----- Studio (P3-02): cùng nét 1.5px, 24×24, chỉ dùng trong /studio ------ */

export function IconGrid(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="4" width="7" height="7" rx="1" />
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </IconBase>
  );
}

export function IconFileText(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
      <path d="M14 3v4h4" />
      <path d="M9 12h6M9 16h6" />
    </IconBase>
  );
}

export function IconImage(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="8.5" cy="10" r="1.5" />
      <path d="m21 16-4.5-4.5L9 19" />
    </IconBase>
  );
}

export function IconUsers(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7M17 14.5a5.5 5.5 0 0 1 4 5.5" />
    </IconBase>
  );
}

export function IconFolder(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
    </IconBase>
  );
}

export function IconChart(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 4v16h16" />
      <path d="M8 16v-5M12 16V8M16 16v-3" />
    </IconBase>
  );
}

export function IconMail(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </IconBase>
  );
}

export function IconSettings(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </IconBase>
  );
}

export function IconBell(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M6 10a6 6 0 1 1 12 0c0 4 1.5 5.5 2 6H4c.5-.5 2-2 2-6Z" />
      <path d="M10 19.5a2 2 0 0 0 4 0" />
    </IconBase>
  );
}

export function IconLogout(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
      <path d="m15 8 4 4-4 4M19 12H9" />
    </IconBase>
  );
}

export function IconUser(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </IconBase>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 5v14M5 12h14" />
    </IconBase>
  );
}

/* ----- Định dạng trình soạn thảo Studio (P3-04): 24×24, nét 1.5px -------- */

export function IconBold(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7V5Zm0 7h7a3.5 3.5 0 0 1 0 7H7v-7Z" />
    </IconBase>
  );
}

export function IconItalic(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M10 5h7M7 19h7M14 5l-4 14" />
    </IconBase>
  );
}

export function IconStrike(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 12h14" />
      <path d="M8 8a3.5 3.5 0 0 1 3.5-3h1A3 3 0 0 1 15 7.5M16 16a3.5 3.5 0 0 1-3.5 3h-1A3 3 0 0 1 9 17" />
    </IconBase>
  );
}

export function IconInlineCode(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m9 8-4 4 4 4M15 8l4 4-4 4" />
    </IconBase>
  );
}

export function IconCodeBlock(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="m9 9-2.5 3L9 15M15 9l2.5 3L15 15" />
    </IconBase>
  );
}

export function IconHeading2(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 6v12M4 12h6M10 6v12" />
      <path d="M14 9a2.5 2.5 0 1 1 4 2l-4 5h5" />
    </IconBase>
  );
}

export function IconHeading3(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 6v12M4 12h6M10 6v12" />
      <path d="M14 8.5a2.5 2.5 0 0 1 4.3 2c0 1.2-1 1.8-1.8 1.5 1 0 2 .8 2 2a2.5 2.5 0 0 1-4.5 1.5" />
    </IconBase>
  );
}

export function IconHeading4(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 6v12M4 12h6M10 6v12" />
      <path d="M18 6l-4 7h6M18 6v12" />
    </IconBase>
  );
}

export function IconQuote(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M6 17c-1.5 0-2.5-1-2.5-2.5S4.5 12 6 12c0-3 1.5-5 4-6M15 17c-1.5 0-2.5-1-2.5-2.5S13.5 12 15 12c0-3 1.5-5 4-6" />
    </IconBase>
  );
}

export function IconBulletList(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="5" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="5" cy="17" r="1" fill="currentColor" stroke="none" />
      <path d="M9 7h11M9 12h11M9 17h11" />
    </IconBase>
  );
}

export function IconOrderedList(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 6.5h1.5V10M4 10h3M4 14h2.5l-2.5 3h3" />
      <path d="M10 7h10M10 12h10M10 17h10" />
    </IconBase>
  );
}

export function IconTable(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 10h18M3 15h18M9 4v16M15 4v16" />
    </IconBase>
  );
}

export function IconLink(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </IconBase>
  );
}

export function IconVideo(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m10 9 5 3-5 3V9Z" />
    </IconBase>
  );
}

export function IconCallout(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H9l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
      <path d="M8 9h8M8 12h5" />
    </IconBase>
  );
}

export function IconSidenote(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M15 4v16M6 9h6M6 12h6M6 15h4" />
    </IconBase>
  );
}

export function IconSource(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M10 13a4 4 0 0 0 5.7 0l2-2A4 4 0 0 0 12 5.3l-1 1" />
      <path d="M14 11a4 4 0 0 0-5.7 0l-2 2A4 4 0 0 0 12 18.7l1-1" />
      <path d="M18 15v5h-5" />
    </IconBase>
  );
}

export function IconMinus(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 12h14" />
    </IconBase>
  );
}

export function IconUndo(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M9 7 4 12l5 5" />
      <path d="M4 12h10.5a4.5 4.5 0 0 1 0 9H11" />
    </IconBase>
  );
}

export function IconRedo(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m15 7 5 5-5 5" />
      <path d="M20 12H9.5a4.5 4.5 0 0 0 0 9H13" />
    </IconBase>
  );
}

/* ----- Thư viện media Studio (P3-05): 24×24, nét 1.5px ----- */

export function IconUpload(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 16V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M5 16v2a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18v-2" />
    </IconBase>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 7h16" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      <path d="M6.5 7 7.5 19a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5L17.5 7" />
      <path d="M10 11v5M14 11v5" />
    </IconBase>
  );
}

export function IconArchive(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3" y="4" width="18" height="5" rx="1" />
      <path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9" />
      <path d="M10 13h4" />
    </IconBase>
  );
}
