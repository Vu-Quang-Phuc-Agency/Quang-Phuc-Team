import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/components/login-form";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function SignInPage() {
  const session = await getSession();
  if (session) {
    if (session.user.mustChangePassword) redirect("/change-password");
    if (session.user.mustCompleteProfile) redirect("/hoan-thien-ho-so");
    redirect("/");
  }

  return (
    <>
      <h1 className="text-h1 font-bold">Đăng nhập</h1>
      <p className="mt-1.5 mb-6 text-sm text-body">Chào mừng bạn quay lại. Đăng nhập bằng tài khoản được cấp.</p>
      <LoginForm />
    </>
  );
}
