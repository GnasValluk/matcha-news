import { GET as handleSearchGet } from "@/features/search/api";

export const dynamic = "force-dynamic";

/** GET `/api/search?q=&category=&limit=&cursor=` — xem `src/features/search/api.ts`. */
export function GET(request: Request): Promise<Response> {
  return handleSearchGet(request);
}
