import type { Metadata } from "next";
import { signOutAction } from "@/features/auth/actions";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { StudioDashboardView } from "@/features/studio/dashboard-view";
import { buildStudioPageMetadata } from "@/features/studio/metadata";
import { buildStudioDashboardData, buildStudioViewer } from "@/features/studio/model";
import { getStudioAnnouncement, getStudioPostSummary } from "@/features/studio/queries";

/** Dashboard Studio theo vai trò (P3-02): render động theo phiên, không index. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = buildStudioPageMetadata("Tổng quan");

interface StudioPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function StudioPage({ searchParams }: StudioPageProps) {
  const user = await requireStudioUser();
  const actor = toAuthActor(user);
  const viewer = buildStudioViewer(user);
  const params = await searchParams;
  const forbiddenNotice = params.loi === "khong-du-quyen";

  // Tuần tự trên pooler (max_pipeline: 1); mỗi truy vấn tự fallback an toàn khi lỗi.
  const summary = await getStudioPostSummary(actor);
  const announcement = await getStudioAnnouncement();
  const data = buildStudioDashboardData({ actor, summary, announcement });

  return (
    <StudioDashboardView
      data={data}
      viewer={viewer}
      signOut={signOutAction}
      forbiddenNotice={forbiddenNotice}
    />
  );
}
