import type { Metadata } from "next";
import { requireStudioUser, toAuthActor } from "@/features/auth/session";
import { guardStudioSection } from "@/features/studio/guard";
import { buildStudioPageMetadata } from "@/features/studio/metadata";
import {
  parseStudioMediaArchiveNoticeId,
  parseStudioMediaListParams,
} from "@/features/studio/media-model";
import { getStudioMediaArchiveInfo } from "@/features/studio/media-mutations";
import { listStudioMedia } from "@/features/studio/media-queries";
import { StudioMediaView } from "@/features/studio/media-view";
import { requireStudioSection } from "@/features/studio/sections";
import type { StudioMediaArchiveNotice } from "@/features/studio/types";

/** Thư viện media Studio (P3-05): động, không cache, noindex, guard 2 lớp. */
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return buildStudioPageMetadata(requireStudioSection("media").label);
}

interface StudioMediaPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function StudioMediaPage({ searchParams }: StudioMediaPageProps) {
  const user = await requireStudioUser();
  const section = requireStudioSection("media");
  const actor = toAuthActor(user);
  guardStudioSection(actor, section.key);

  const rawParams = await searchParams;
  const params = parseStudioMediaListParams(rawParams);
  const data = await listStudioMedia(actor, params);

  // Chỉ tra tham chiếu khi vừa lưu trữ (?luu-tru=<uuid>); ảnh phải còn trong
  // phạm vi xem của actor nếu không sẽ bỏ qua thông báo.
  let archiveNotice: StudioMediaArchiveNotice | null = null;
  const archivedId = parseStudioMediaArchiveNoticeId(rawParams);
  if (archivedId) {
    const info = await getStudioMediaArchiveInfo(actor, archivedId);
    if (info.ok) {
      archiveNotice = {
        mediaId: archivedId,
        inUse: info.inUse,
        references: info.references,
      };
    }
  }

  return <StudioMediaView data={data} archiveNotice={archiveNotice} />;
}
