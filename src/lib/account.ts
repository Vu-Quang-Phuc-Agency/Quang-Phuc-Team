import "server-only";

type AccountState = {
  status?: string | null;
  banned?: boolean | null;
  mustChangePassword?: boolean | null;
  mustCompleteProfile?: boolean | null;
};

/** Paused, left and banned accounts must not act, even if an old session still exists. */
export function isAccountActive(user: AccountState): boolean {
  return (user.status ?? "active") === "active" && !user.banned;
}

/** First-login onboarding must finish before any normal action runs. */
export function isOnboardingComplete(user: AccountState): boolean {
  return !user.mustChangePassword && !user.mustCompleteProfile;
}
