export const E2E_PASSWORD = "E2eTest!2026";

type E2eAccount = {
  username: string;
  name: string;
  role: "admin" | "member";
  mustCompleteProfile: boolean;
};

export const E2E_APPLICANT = {
  fullName: "E2E Applicant",
  username: "e2eapplicant",
  phone: "0912345678",
  capcutId: "e2e.applicant",
  capcutUid: "7000000000000000001",
  fixedUid: "7000000000000000002",
  contactEmail: "e2e.applicant@example.com",
} as const;

export const E2E_FEEDBACK_PREFIX = "E2E Feedback";
export const E2E_TREND_PREFIX = "E2E Trend";
export const E2E_TREND_COUNT = 5;

export const E2E_ACCOUNTS: readonly E2eAccount[] = [
  { username: "e2eowner", name: "E2E Owner", role: "admin", mustCompleteProfile: false },
  { username: "e2emember", name: "E2E Member", role: "member", mustCompleteProfile: false },
  { username: "e2eonboard", name: "E2E Onboard", role: "member", mustCompleteProfile: true },
  { username: "e2eonboard2", name: "E2E Onboard 2", role: "member", mustCompleteProfile: true },
];
