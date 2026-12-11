import "server-only";
import type { ReactNode } from "react";
import { can, isRole, ROLE_LABELS } from "@/lib/permissions";
import { requireUser } from "@/lib/session";
import { AppShell } from "./app-shell";

/** Server wrapper: verifies the session, then renders the member app shell. */
export async function SignedInShell({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const roleLabel = isRole(user.role) ? ROLE_LABELS[user.role] : "";
  return (
    <AppShell
      user={{ id: user.id, name: user.name, image: user.image, roleLabel, isAdmin: can(user, "member:manage") }}
    >
      {children}
    </AppShell>
  );
}
