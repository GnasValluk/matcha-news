import type { Metadata } from "next";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { StudioMembersView } from "@/features/contributors/members-view";
import { parseStudioMembersParams } from "@/features/contributors/model";
import { listStudioMembers } from "@/features/contributors/queries";
import { guardStudioSection } from "@/features/studio/guard";
import { buildStudioPageMetadata } from "@/features/studio/metadata";
import { requireStudioSection } from "@/features/studio/sections";

/** Quản lý thành viên Studio (P3-08): động, không cache, noindex, chỉ editor+. */
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildStudioPageMetadata(requireStudioSection("members").label);
}

interface StudioMembersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function StudioMembersPage({ searchParams }: StudioMembersPageProps) {
  const user = await requireStudioUser();
  const section = requireStudioSection("members");
  const actor = toAuthActor(user);
  guardStudioSection(actor, section.key);

  const raw = (await searchParams) ?? {};
  const params = parseStudioMembersParams(raw);
  const data = await listStudioMembers(actor, params);
  return <StudioMembersView data={data} />;
}
