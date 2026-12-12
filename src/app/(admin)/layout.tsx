import { QueryProvider } from "@/components/providers/query-provider";
import { SignedInAdminShell } from "@/components/layout/signed-in-admin-shell";

export default function AdminLayout({ children }: LayoutProps<"/">) {
  return (
    <QueryProvider>
      <SignedInAdminShell>{children}</SignedInAdminShell>
    </QueryProvider>
  );
}
