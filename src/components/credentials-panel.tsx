"use client";
import { KeyRound } from "lucide-react";
import { CopyButton } from "@/components/ui/copy-button";

/** Shows a temporary password exactly once. The admin copies it and sends it to the member. */
export function CredentialsPanel({
  username,
  tempPassword,
  profileReady = false,
}: {
  username: string;
  tempPassword: string;
  /** The profile already came from an application, so the member only changes the password. */
  profileReady?: boolean;
}) {
  const text = `Tên đăng nhập: ${username}\nMật khẩu tạm: ${tempPassword}`;
  return (
    <div className="rounded-lg border border-brand/20 bg-brand-tint p-4 shadow-soft">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-xs bg-card text-brand-ink shadow-soft">
            <KeyRound className="size-4" aria-hidden />
          </span>
          <p className="text-sm font-semibold text-ink">Thông tin đăng nhập</p>
        </div>
        <p className="text-sm text-body">
          Gửi thông tin này cho thành viên. Mật khẩu chỉ hiện một lần. Lần đầu đăng nhập, họ sẽ tự đổi mật khẩu
          {profileReady ? "; thông tin hồ sơ đã có sẵn." : " và hoàn thiện hồ sơ."}
        </p>
        <dl className="flex flex-col divide-y divide-line rounded-md bg-card px-3 py-1 text-sm">
          <div className="flex items-center justify-between gap-3 py-2">
            <dt className="text-body">Tên đăng nhập</dt>
            <dd className="font-semibold text-ink">{username}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 py-2">
            <dt className="text-body">Mật khẩu tạm</dt>
            <dd className="font-mono font-semibold tracking-wide text-ink">{tempPassword}</dd>
          </div>
        </dl>
        <CopyButton text={text} label="Sao chép thông tin" />
      </div>
    </div>
  );
}
