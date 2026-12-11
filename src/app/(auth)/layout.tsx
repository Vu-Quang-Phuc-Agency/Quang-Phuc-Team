import { cookies } from "next/headers";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { LanguageProvider, type Lang } from "@/features/auth/components/language-provider";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const cookieStore = await cookies();
  const initialLang: Lang = cookieStore.get("qp-lang")?.value === "en" ? "en" : "vi";

  return (
    <LanguageProvider initialLang={initialLang}>
      <AuthShell>{children}</AuthShell>
    </LanguageProvider>
  );
}
