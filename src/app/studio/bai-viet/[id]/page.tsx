import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { can } from "@/features/auth/permissions";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { isStudioPostId } from "@/features/studio/editor-model";
import { getStudioEditablePost, listStudioMediaOptions } from "@/features/studio/editor-queries";
import { StudioEditorView } from "@/features/studio/editor-view";
import { guardStudioSection } from "@/features/studio/guard";
import { buildStudioPageMetadata } from "@/features/studio/metadata";
import { requireStudioSection } from "@/features/studio/sections";
import { getStudioPostWorkflowData } from "@/features/studio/workflow-queries";

/** Trình soạn thảo bài viết Studio (P3-04): động, không cache, noindex. */
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildStudioPageMetadata("Sửa bài viết");
}

interface StudioEditPostPageProps {
  params: Promise<{ id: string }>;
}

export default async function StudioEditPostPage({ params }: StudioEditPostPageProps) {
  const user = await requireStudioUser();
  const section = requireStudioSection("posts");
  const actor = toAuthActor(user);
  guardStudioSection(actor, section.key);

  const { id } = await params;
  if (!isStudioPostId(id)) notFound();
  const post = await getStudioEditablePost(actor, id);
  if (!post) notFound();

  const media = await listStudioMediaOptions(actor);
  const workflow = await getStudioPostWorkflowData(actor, post);
  const canSchedule = can(actor, "post:publish", {
    ownerId: post.authorId,
    status: post.status,
  });
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? "";
  return (
    <StudioEditorView
      post={post}
      media={media}
      siteUrl={siteUrl}
      canSchedule={canSchedule}
      workflow={workflow}
    />
  );
}
