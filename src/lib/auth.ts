import "server-only";
import { eq } from "drizzle-orm";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, username } from "better-auth/plugins";
import { adminAc, userAc } from "better-auth/plugins/admin/access";
import { db } from "@/db";
import { accounts, memberApplications, sessions, users, verifications } from "@/db/schema";
import { env } from "@/lib/env";

export const SYNTHETIC_EMAIL_DOMAIN = "qpteam.local";
export const toSyntheticEmail = (name: string) => `${name.toLowerCase()}@${SYNTHETIC_EMAIL_DOMAIN}`;

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: users, session: sessions, account: accounts, verification: verifications },
  }),
  advanced: {
    database: { generateId: "uuid" },
  },
  emailAndPassword: {
    enabled: true,
    // Accounts are created by admins only (docs/01-scope.md).
    disableSignUp: true,
    minPasswordLength: 8,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24,
  },
  databaseHooks: {
    session: {
      create: {
        // Paused/left/soft-deleted accounts must not be able to sign back in.
        before: async (session) => {
          const user = await db.query.users.findFirst({
            where: eq(users.id, session.userId),
            columns: { status: true, deletedAt: true },
          });
          if (!user || user.deletedAt || user.status !== "active") return false;
          const application = await db.query.memberApplications.findFirst({
            where: eq(memberApplications.userId, session.userId),
            columns: { status: true },
          });
          // Accounts created from /thongtin stay locked until an admin approves the profile.
          if (application && application.status !== "APPROVED") return false;
        },
      },
    },
  },
  user: {
    additionalFields: {
      phone: { type: "string", required: false, input: false },
      contactEmail: { type: "string", required: false, input: false },
      facebookUrl: { type: "string", required: false, input: false },
      capcutId: { type: "string", required: false, input: false },
      capcutUid: { type: "string", required: false, input: false },
      birthDate: { type: "string", required: false, input: false },
      region: { type: "string", required: false, input: false },
      status: { type: "string", required: false, input: false, defaultValue: "active" },
      mustChangePassword: { type: "boolean", required: false, input: false, defaultValue: true },
      mustCompleteProfile: { type: "boolean", required: false, input: false, defaultValue: false },
    },
  },
  rateLimit: {
    enabled: true,
    storage: "memory",
    // ~5 failed sign-ins per 15 minutes (docs/03-conventions.md §10).
    customRules: {
      "/sign-in/username": { window: 15 * 60, max: 5 },
      "/sign-in/email": { window: 15 * 60, max: 5 },
    },
  },
  plugins: [
    username({ minUsernameLength: 3, maxUsernameLength: 32 }),
    // Better Auth's built-in admin endpoints are restricted to the owner.
    // Day-to-day admin work goes through our own Server Actions + lib/permissions.ts.
    admin({
      roles: { owner: adminAc, admin: userAc, member: userAc },
      defaultRole: "member",
      adminRoles: ["owner"],
    }),
    nextCookies(), // must be last
  ],
});

export type Session = typeof auth.$Infer.Session;
export type SessionUser = Session["user"];
