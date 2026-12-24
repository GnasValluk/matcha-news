/**
 * Điểm cắm nguồn snapshot Trending cho P4-02/P4-03.
 *
 * P2-08 chưa có bảng `trending_snapshots` (Phase 4) nên trả rỗng có chủ đích:
 * `/xu-huong` và rail trang chủ tự rơi về danh sách biên tập minh bạch. Khi P4
 * thêm bảng, chỉ thay phần đọc DB tại đây và giữ nguyên DTO `TrendingSnapshotSet`.
 */
import type { TrendingSnapshotSet } from "./types";

export const EMPTY_TRENDING_SNAPSHOTS: TrendingSnapshotSet = Object.freeze({
  current: [],
  previous: [],
});

export async function loadTrendingSnapshots(): Promise<TrendingSnapshotSet> {
  return EMPTY_TRENDING_SNAPSHOTS;
}
