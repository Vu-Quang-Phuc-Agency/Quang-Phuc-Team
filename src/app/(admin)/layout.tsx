import { SignedInAdminShell } from "@/components/layout/signed-in-admin-shell";

export default function AdminLayout({ children }: LayoutProps<"/">) {
  return <SignedInAdminShell>{children}</SignedInAdminShell>;
}
