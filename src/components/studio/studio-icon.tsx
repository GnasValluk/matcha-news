import type { ComponentType } from "react";
import {
  IconAlert,
  IconArrowRight,
  IconBell,
  IconChart,
  IconCheck,
  IconFileText,
  IconFolder,
  IconGrid,
  IconImage,
  IconInfo,
  IconLogout,
  IconMail,
  IconPlus,
  IconSettings,
  IconUser,
  IconUsers,
  type IconProps,
} from "@/components/ui/icons";
import type { StudioIconKey } from "@/features/studio/types";

/** Bảng ánh xạ khóa icon dữ liệu (nav/thông báo) → icon SVG nét 1.5px của UI kit. */
export const STUDIO_ICONS: Readonly<Record<StudioIconKey, ComponentType<IconProps>>> = {
  grid: IconGrid,
  file: IconFileText,
  plus: IconPlus,
  image: IconImage,
  check: IconCheck,
  folder: IconFolder,
  users: IconUsers,
  chart: IconChart,
  mail: IconMail,
  user: IconUser,
  settings: IconSettings,
  bell: IconBell,
  alert: IconAlert,
  info: IconInfo,
  logout: IconLogout,
  arrow: IconArrowRight,
};

export interface StudioIconProps extends IconProps {
  name: StudioIconKey;
}

export function StudioIcon({ name, ...props }: StudioIconProps) {
  const Icon = STUDIO_ICONS[name];
  return <Icon {...props} />;
}
