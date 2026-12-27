import type { Metadata } from "next";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { guardStudioSection } from "@/features/studio/guard";
import { buildStudioPageMetadata } from "@/features/studio/metadata";
import { buildStudioViewer } from "@/features/studio/model";
import { StudioPlaceholderView } from "@/features/studio/placeholder-view";
import { requireStudioSection } from "@/features/studio/sections";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildStudioPageMetadata(requireStudioSection("review").label);
}

export default async function StudioReviewPage() {
  const user = await requireStudioUser();
  const section = requireStudioSection("review");
  guardStudioSection(toAuthActor(user), section.key);
  return <StudioPlaceholderView section={section} viewer={buildStudioViewer(user)} />;
}
