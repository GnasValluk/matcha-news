"use client";

/**
 * Đổi vai trò một thành viên (P3-08) — client leaf nhỏ.
 * Chỉ nhận danh sách vai trò đích server đã tính sẵn từ `can("role:change")`;
 * hỏi xác nhận trong cùng thẻ rồi gọi Server Action, sau đó `router.refresh()`.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS, type UserRole } from "@/features/auth/roles";
import { changeStudioMemberRoleAction } from "./actions";
import type { StudioMemberRoleOption } from "./types";

export interface MemberRoleControlProps {
  userId: string;
  memberName: string;
  currentRole: UserRole;
  options: readonly StudioMemberRoleOption[];
}

export function MemberRoleControl({
  userId,
  memberName,
  currentRole,
  options,
}: MemberRoleControlProps) {
  const router = useRouter();
  const [selected, setSelected] = useState<UserRole | "">(options[0]?.value ?? "");
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (options.length === 0) return null;

  // Sau khi tải lại dữ liệu, danh sách vai trò đích có thể đổi: nếu lựa chọn cũ
  // không còn hợp lệ thì hiển thị lựa chọn đầu tiên thay vì giữ giá trị mồ côi.
  const selectedValue = options.some((option) => option.value === selected)
    ? selected
    : (options[0]?.value ?? "");
  const selectId = `member-role-${userId}`;
  const currentLabel = ROLE_LABELS[currentRole];
  const nextLabel = selectedValue ? ROLE_LABELS[selectedValue] : "";

  const submit = async () => {
    if (pending || !selectedValue) return;
    setPending(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const result = await changeStudioMemberRoleAction({ userId, role: selectedValue });
      if (result.ok) {
        setConfirming(false);
        setSuccessMessage(
          `Đã đổi vai trò của ${memberName} từ ${ROLE_LABELS[result.previousRole]} sang ${ROLE_LABELS[result.role]}.`,
        );
        router.refresh();
      } else {
        setErrorMessage(result.message ?? "Chưa đổi được vai trò. Bạn thử lại nhé.");
      }
    } catch {
      setErrorMessage("Mất kết nối tới máy chủ. Vai trò chưa đổi — bạn thử lại nhé.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="studio-member-control">
      <div className="studio-member-control__row">
        <label htmlFor={selectId} className="sr-only">
          Vai trò mới cho {memberName}
        </label>
        <select
          id={selectId}
          className="studio-member-control__select"
          value={selectedValue}
          disabled={pending}
          onChange={(event) => {
            setSelected(event.target.value as UserRole);
            setConfirming(false);
            setErrorMessage(null);
            setSuccessMessage(null);
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={pending || !selectedValue}
          onClick={() => {
            setConfirming(true);
            setErrorMessage(null);
            setSuccessMessage(null);
          }}
        >
          Đổi vai trò
        </Button>
      </div>

      {successMessage ? (
        <p role="status" className="studio-contributor-feedback studio-contributor-feedback--success">
          {successMessage}
        </p>
      ) : null}
      {errorMessage ? (
        <p role="alert" className="studio-contributor-feedback studio-contributor-feedback--error">
          {errorMessage}
        </p>
      ) : null}

      {confirming && selectedValue ? (
        <div className="studio-member-control__confirm">
          <p>
            Xác nhận đổi vai trò của <strong>{memberName}</strong> từ <strong>{currentLabel}</strong>{" "}
            sang <strong>{nextLabel}</strong>? Quyền vào Studio thay đổi ngay sau khi lưu và thao tác
            được ghi audit log.
          </p>
          <div className="studio-member-control__actions">
            <Button
              type="button"
              size="sm"
              loading={pending}
              loadingLabel="Đang lưu…"
              onClick={() => void submit()}
            >
              Xác nhận đổi
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => setConfirming(false)}
            >
              Huỷ
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
