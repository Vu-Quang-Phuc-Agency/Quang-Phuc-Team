import "server-only";
import type { ReactNode } from "react";
import { isRole, ROLE_LABELS } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";
import { AdminShell } from "./admin-shell";

/** Server wrapper for the isolated admin area: verifies management permission first. */
export async function SignedInAdminShell({ children }: { children: ReactNode }) {
  const user = await requirePermission("member:manage");
  const roleLabel = isRole(user.role) ? ROLE_LABELS[user.role] : "";
  return (
    <AdminShell user={{ id: user.id, name: user.name, image: user.image, roleLabel }} isOwner={user.role === "owner"}>
      {children}
    </AdminShell>
  );
}
