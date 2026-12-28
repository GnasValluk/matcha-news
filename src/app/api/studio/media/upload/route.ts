import { createMediaUploadPostHandler } from "@/features/studio/media-upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = createMediaUploadPostHandler();
