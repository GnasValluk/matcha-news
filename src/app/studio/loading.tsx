import { Skeleton } from "@/components/ui/skeleton";

/** Trạng thái chờ của vùng làm việc Studio khi server đang tải dữ liệu. */
export default function StudioLoading() {
  return (
    <div
      id="main-content"
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-[var(--container)] px-4 py-6 md:px-8 md:py-8"
    >
      <span className="sr-only">Đang tải dữ liệu Studio…</span>
      <Skeleton variant="text" className="h-4 w-40" />
      <Skeleton variant="text" className="mt-3 h-10 w-72 max-w-full" />
      <Skeleton variant="text" className="mt-3 h-5 w-full max-w-xl" />
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} variant="card" className="h-28" />
        ))}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-12">
        <div className="space-y-3 xl:col-span-8">
          <Skeleton variant="card" className="h-64" />
          <Skeleton variant="card" className="h-36" />
        </div>
        <div className="xl:col-span-4">
          <Skeleton variant="card" className="h-64" />
        </div>
      </div>
    </div>
  );
}
