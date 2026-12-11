import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/features/auth/components/auth-card";
import { LoginForm } from "@/features/auth/components/login-form";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function SignInPage() {
  const session = await getSession();
  if (session) {
    if (session.user.mustChangePassword) redirect("/change-password");
    if (session.user.mustCompleteProfile) redirect("/onboarding");
    redirect("/overview");
  }

  return (
    <AuthCard>
      <LoginForm />
    </AuthCard>
  );
}
