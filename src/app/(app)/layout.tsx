import { QueryProvider } from "@/components/providers/query-provider";
import { SignedInShell } from "@/components/layout/signed-in-shell";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <QueryProvider>
      <SignedInShell>{children}</SignedInShell>
    </QueryProvider>
  );
}
