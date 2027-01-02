import type { Metadata } from "next";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { guardStudioSection } from "@/features/studio/guard";
import { buildStudioPageMetadata } from "@/features/studio/metadata";
import { StudioReviewView } from "@/features/studio/review-view";
import { requireStudioSection } from "@/features/studio/sections";
import {
  parseStudioReviewNotice,
  parseStudioReviewQueueParams,
} from "@/features/studio/workflow-model";
import { listStudioReviewQueue } from "@/features/studio/workflow-queries";

/** Hàng đợi duyệt bài Studio (P3-07): động, không cache, noindex, chỉ editor+. */
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildStudioPageMetadata(requireStudioSection("review").label);
}

interface StudioReviewPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function StudioReviewPage({ searchParams }: StudioReviewPageProps) {
  const user = await requireStudioUser();
  const section = requireStudioSection("review");
  const actor = toAuthActor(user);
  guardStudioSection(actor, section.key);

  const raw = (await searchParams) ?? {};
  const params = parseStudioReviewQueueParams(raw);
  const notice = parseStudioReviewNotice(raw);
  const data = await listStudioReviewQueue(actor, params);
  return <StudioReviewView data={data} notice={notice} />;
}
