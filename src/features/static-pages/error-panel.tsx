/**
 * Khối lỗi 500 dùng chung cho `error.tsx` và `global-error.tsx`.
 * Không hiển thị `error.message`, stack hay chi tiết DB ra giao diện; chỉ một
 * thông điệp thân thiện + Matchi `spilled-tea-500` + nút thử lại.
 */
import Image from "next/image";
import NextLink from "next/link";
import { cn } from "@/components/ui/cn";
import { Button, BUTTON_SIZE_CLASS, BUTTON_VARIANT_CLASS } from "@/components/ui/button";
import { MASCOT_ASSETS, MASCOT_DIMENSIONS, MASCOT_SCENES } from "@/lib/mascot";

const SPILLED_TEA_SCENE = MASCOT_SCENES.find((scene) => scene.id === "spilled-tea-500");

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-sm)] font-sans font-semibold transition-[background-color,color,border-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)]";

export interface ErrorPanelProps {
  reset: () => void;
}

export function ErrorPanel({ reset }: ErrorPanelProps) {
  return (
    <section
      aria-labelledby="error-state-title"
      className="mx-auto flex max-w-2xl flex-col items-center text-center"
    >
      <p className="font-sans text-label text-hojicha uppercase">Lỗi hệ thống · 500</p>
      <Image
        src={MASCOT_ASSETS.sceneSpilledTea500}
        alt={SPILLED_TEA_SCENE?.alt ?? "Matchi áy náy bên chén trà đổ, tay cầm khăn giấy"}
        width={MASCOT_DIMENSIONS.scene.width}
        height={MASCOT_DIMENSIONS.scene.height}
        unoptimized
        priority
        className="mt-6 h-auto w-full max-w-[260px] md:max-w-[300px]"
      />
      <h1 id="error-state-title" className="mt-6 font-heading text-h1 text-ink">
        Chén trà đổ mất rồi
      </h1>
      <p className="mx-auto mt-3 max-w-[54ch] font-prose text-body-lg text-muted">
        Có gì đó không ổn phía máy chủ nên trang chưa mở được. Bạn thử lại một lần nữa nhé — nếu vẫn
        chưa được, ghé lại sau ít phút hoặc về trang chủ đọc tiếp.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Button variant="primary" size="md" onClick={reset}>
          Thử lại
        </Button>
        <NextLink
          href="/"
          className={cn(BUTTON_BASE, BUTTON_VARIANT_CLASS.secondary, BUTTON_SIZE_CLASS.md)}
        >
          Về trang chủ
        </NextLink>
      </div>
    </section>
  );
}
