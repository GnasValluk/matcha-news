"use client";

/**
 * Nút rút đơn cộng tác đang chờ duyệt (P3-08) — client leaf nhỏ.
 * Gọi Server Action `withdrawContributorApplicationAction`; thành công thì làm
 * mới dữ liệu trang để form gửi đơn xuất hiện lại.
 */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { withdrawContributorApplicationAction } from "./actions";

export function WithdrawApplicationButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleWithdraw = () => {
    if (pending) return;
    setErrorMessage(null);
    startTransition(async () => {
      try {
        const result = await withdrawContributorApplicationAction();
        if (!result.ok) {
          setErrorMessage(result.message);
          return;
        }
        router.refresh();
      } catch {
        setErrorMessage("Mất kết nối tới máy chủ. Bạn thử lại sau ít phút nhé.");
      }
    });
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        loading={pending}
        loadingLabel="Đang rút đơn…"
        onClick={handleWithdraw}
      >
        Rút đơn đang chờ
      </Button>
      {errorMessage ? (
        <p role="alert" className="font-sans text-caption text-[var(--color-danger)]">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
