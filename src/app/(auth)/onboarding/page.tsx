import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/features/auth/components/auth-card";
import { CompleteProfileForm } from "@/features/profile/components/complete-profile-form";
import { isCreatorRegion } from "@/lib/creator-fields";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Hoàn thiện hồ sơ" };

export default async function CompleteProfilePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.user.mustChangePassword) redirect("/change-password");
  if (!session.user.mustCompleteProfile) redirect("/overview");

  return (
    <AuthCard>
      <h1 className="text-[26px] leading-8 font-bold tracking-[-0.02em] text-ink">Hoàn thiện hồ sơ</h1>
      <p className="mt-1.5 mb-6 text-sm text-body">
        Chào {session.user.name}! Điền nhanh vài thông tin để team biết bạn là ai và tiện liên hệ khi cần.
      </p>
      <CompleteProfileForm
        defaults={{
          name: session.user.name,
          phone: session.user.phone ?? "",
          contactEmail: session.user.contactEmail ?? "",
          facebookUrl: session.user.facebookUrl ?? "",
          capcutId: session.user.capcutId ?? "",
          capcutUid: session.user.capcutUid ?? "",
          birthDate: session.user.birthDate ?? "",
          region: isCreatorRegion(session.user.region) ? session.user.region : undefined,
        }}
      />
    </AuthCard>
  );
}
