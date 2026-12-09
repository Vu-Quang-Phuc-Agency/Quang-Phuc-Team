/**
 * Creates an admin account.
 * Run: pnpm create:admin admin2          (username defaults to "admin2")
 *      pnpm create:admin admin2 "Tên"    (optional display name)
 * A random temporary password is printed once; it must be changed at first sign-in,
 * then the admin completes their profile like every other new account.
 */
import { createMemberRecord } from "@/features/members/service";
import { AppError } from "@/lib/errors";
import { db } from "@/db";

async function main() {
  const username = (process.argv[2] ?? "admin2").toLowerCase();
  const name = process.argv[3];

  try {
    const created = await createMemberRecord({ username, name, role: "admin", actorId: null });
    console.log("\n✅ Đã tạo tài khoản quản trị viên");
    console.log(`   Tên đăng nhập : ${created.username}`);
    console.log(`   Mật khẩu tạm  : ${created.tempPassword}`);
    console.log("   (Bắt buộc đổi mật khẩu và hoàn thiện hồ sơ ở lần đăng nhập đầu tiên)\n");
  } catch (error) {
    if (error instanceof AppError && error.code === "CONFLICT") {
      console.log(`Tài khoản "${username}" đã tồn tại — bỏ qua.`);
      return;
    }
    throw error;
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$client.end());
