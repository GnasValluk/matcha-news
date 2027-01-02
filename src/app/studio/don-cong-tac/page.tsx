import type { Metadata } from "next";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { StudioApplicationsView } from "@/features/contributors/applications-view";
import { parseStudioApplicationsParams } from "@/features/contributors/model";
import { listStudioApplications } from "@/features/contributors/queries";
import { guardStudioSection } from "@/features/studio/guard";
import { buildStudioPageMetadata } from "@/features/studio/metadata";
import { requireStudioSection } from "@/features/studio/sections";

/** Hàng chờ đơn cộng tác Studio (P3-08): động, không cache, noindex, chỉ editor+. */
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildStudioPageMetadata(requireStudioSection("applications").label);
}

interface StudioApplicationsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function StudioApplicationsPage({
  searchParams,
}: StudioApplicationsPageProps) {
  const user = await requireStudioUser();
  const section = requireStudioSection("applications");
  const actor = toAuthActor(user);
  guardStudioSection(actor, section.key);

  const raw = (await searchParams) ?? {};
  const params = parseStudioApplicationsParams(raw);
  const data = await listStudioApplications(actor, params);
  return <StudioApplicationsView data={data} />;
}
