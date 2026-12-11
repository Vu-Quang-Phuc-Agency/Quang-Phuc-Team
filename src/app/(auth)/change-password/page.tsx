import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/features/auth/components/auth-card";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Đổi mật khẩu" };

export default async function ChangePasswordPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const firstTime = session.user.mustChangePassword;

  return (
    <AuthCard>
      <h1 className="text-[26px] leading-8 font-bold tracking-[-0.02em] text-ink">
        {firstTime ? "Đặt mật khẩu mới" : "Đổi mật khẩu"}
      </h1>
      <p className="mt-1.5 mb-6 text-sm text-body">
        {firstTime
          ? "Đây là lần đầu bạn đăng nhập. Hãy đổi mật khẩu tạm thành mật khẩu của riêng bạn."
          : "Mật khẩu mới có ít nhất 8 ký tự."}
      </p>
      <ChangePasswordForm />
    </AuthCard>
  );
}
