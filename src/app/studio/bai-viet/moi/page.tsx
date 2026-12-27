import type { Metadata } from "next";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { guardStudioSection } from "@/features/studio/guard";
import { buildStudioPageMetadata } from "@/features/studio/metadata";
import { StudioNewPostView } from "@/features/studio/new-post-view";
import { getStudioNewPostOptions } from "@/features/studio/posts-queries";
import { requireStudioSection } from "@/features/studio/sections";

/** Form tạo bản nháp mới (P3-03): động, không cache, noindex. */
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildStudioPageMetadata(requireStudioSection("new-post").label);
}

export default async function StudioNewPostPage() {
  const user = await requireStudioUser();
  const section = requireStudioSection("new-post");
  guardStudioSection(toAuthActor(user), section.key);

  const options = await getStudioNewPostOptions();
  return <StudioNewPostView options={options} />;
}
