import type { Metadata } from "next";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { guardStudioSection } from "@/features/studio/guard";
import { buildStudioPageMetadata } from "@/features/studio/metadata";
import {
  isStudioPostsCreatedNotice,
  parseStudioPostListParams,
} from "@/features/studio/posts-model";
import { listStudioPosts } from "@/features/studio/posts-queries";
import { StudioPostsView } from "@/features/studio/posts-view";
import { requireStudioSection } from "@/features/studio/sections";
import { parseStudioPostsWorkflowNotice } from "@/features/studio/workflow-model";

/** Danh sách bài viết Studio theo phạm vi quyền (P3-03): động, không cache, noindex. */
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildStudioPageMetadata(requireStudioSection("posts").label);
}

interface StudioPostsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function StudioPostsPage({ searchParams }: StudioPostsPageProps) {
  const user = await requireStudioUser();
  const section = requireStudioSection("posts");
  const actor = toAuthActor(user);
  guardStudioSection(actor, section.key);

  const rawParams = await searchParams;
  const params = parseStudioPostListParams(rawParams);
  const data = await listStudioPosts(actor, params);
  return (
    <StudioPostsView
      data={data}
      createdNotice={isStudioPostsCreatedNotice(rawParams)}
      workflowNotice={parseStudioPostsWorkflowNotice(rawParams)}
    />
  );
}
