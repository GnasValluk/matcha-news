import type { Metadata } from "next";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { guardStudioSection } from "@/features/studio/guard";
import { buildStudioPageMetadata } from "@/features/studio/metadata";
import { buildStudioViewer } from "@/features/studio/model";
import { StudioPlaceholderView } from "@/features/studio/placeholder-view";
import { requireStudioSection } from "@/features/studio/sections";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildStudioPageMetadata(requireStudioSection("analytics").label);
}

export default async function StudioAnalyticsPage() {
  const user = await requireStudioUser();
  const section = requireStudioSection("analytics");
  guardStudioSection(toAuthActor(user), section.key);
  return <StudioPlaceholderView section={section} viewer={buildStudioViewer(user)} />;
}
