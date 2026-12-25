import {
  ChevronRight,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { PendingTrailing } from "@/components/ui/pending-trailing";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { MyChannels } from "@/features/profile/components/my-channels";
import { ProfileCard } from "@/features/profile/components/profile-card";
import { getMyProfileOverview } from "@/features/profile/service";
import { InstallAppCard } from "@/features/pwa/components/install-app-card";
import { COPY } from "@/lib/copy";
import { isCreatorRegion } from "@/lib/creator-fields";
import { can, isRole, ROLE_LABELS } from "@/lib/permissions";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Tôi" };

const rowClass = "flex min-h-14 items-center gap-3 px-4 text-ink transition-colors active:bg-surface/70";

function AccountRow({
  href,
  icon: Icon,
  title,
  subtitle,
}: {
  href: Route;
  icon: LucideIcon;
  title: string;
  subtitle: string;
}) {
  return (
    <Link href={href} className={rowClass}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xs bg-surface text-ink">
        <Icon className="size-4" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block truncate text-caption text-muted">{subtitle}</span>
      </span>
      <PendingTrailing>
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
      </PendingTrailing>
    </Link>
  );
}

export default async function MePage() {
  const user = await requireUser();
  const overview = await getMyProfileOverview(user.id);
  const roleLabel = isRole(user.role) ? ROLE_LABELS[user.role] : "";
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Tôi" description="Hồ sơ và tài khoản của bạn." />
      <ProfileCard
        name={user.name}
        username={user.username ?? ""}
        phone={user.phone ?? null}
        contactEmail={user.contactEmail ?? null}
        facebookUrl={user.facebookUrl ?? null}
        capcutId={user.capcutId ?? null}
        capcutUid={user.capcutUid ?? null}
        birthDate={user.birthDate ?? null}
        region={isCreatorRegion(user.region) ? user.region : null}
        image={user.image ?? null}
        roleLabel={roleLabel}
        joinedAt={overview.joinedAt ?? user.createdAt}
      />

      <Card className="overflow-hidden p-0">
        <div className="px-4 pt-4 pb-2">
          <h2 className="text-h3 font-semibold text-ink">Tài khoản & bảo mật</h2>
          <p className="mt-0.5 text-caption text-muted">Quản lý đăng nhập và quyền truy cập của bạn.</p>
        </div>
        <div className="divide-y divide-line border-t border-line">
          <AccountRow
            href="/profile/security"
            icon={ShieldCheck}
            title="Thiết bị & phiên đăng nhập"
            subtitle="Xem và đăng xuất các thiết bị khác"
          />
          <AccountRow
            href="/change-password"
            icon={KeyRound}
            title="Đổi mật khẩu"
            subtitle="Cập nhật mật khẩu đăng nhập"
          />
          {can(user, "task:use") ? (
            <AccountRow
              href="/tasks"
              icon={ClipboardList}
              title="Việc của tôi"
              subtitle="Việc được giao và trạng thái xử lý"
            />
          ) : null}
          {can(user, "template:submit") ? (
            <AccountRow
              href="/templates"
              icon={LayoutTemplate}
              title="Mẫu CapCut của tôi"
              subtitle="Gửi link mẫu, xem lượt xuất và xếp hạng"
            />
          ) : null}
          {can(user, "member:manage") ? (
            <AccountRow
              href="/admin"
              icon={LayoutDashboard}
              title={COPY.admin}
              subtitle="Thành viên, nội dung và cài đặt hệ thống"
            />
          ) : null}
        </div>
      </Card>

      <MyChannels />

      <InstallAppCard />

      <SignOutButton className="w-full" />
    </div>
  );
}
