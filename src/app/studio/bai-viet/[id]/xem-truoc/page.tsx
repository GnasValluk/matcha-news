import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { isStudioPostId } from "@/features/studio/editor-model";
import { getStudioPreviewData } from "@/features/studio/editor-queries";
import { guardStudioSection } from "@/features/studio/guard";
import { buildStudioPageMetadata } from "@/features/studio/metadata";
import { StudioPreviewView } from "@/features/studio/preview-view";
import { requireStudioSection } from "@/features/studio/sections";

/** Bản xem trước nội bộ (P3-04): động, không cache, noindex, compile lại từ JSON ở server. */
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildStudioPageMetadata("Xem trước bài viết");
}

interface StudioPreviewPageProps {
  params: Promise<{ id: string }>;
}

export default async function StudioPreviewPage({ params }: StudioPreviewPageProps) {
  const user = await requireStudioUser();
  const section = requireStudioSection("posts");
  const actor = toAuthActor(user);
  guardStudioSection(actor, section.key);

  const { id } = await params;
  if (!isStudioPostId(id)) notFound();
  const data = await getStudioPreviewData(actor, id);
  if (!data) notFound();

  return <StudioPreviewView data={data} />;
}
