# 06 — Hướng dẫn triển khai (deploy)

> Cập nhật: 2026-12-02 · Mục tiêu: đưa web lên internet, chi phí 0đ giai đoạn đầu, có tên miền sau.

## 1. Kiến trúc khi deploy

| Thành phần                         | Dịch vụ (free)                        | Ghi chú                                      |
| ---------------------------------- | ------------------------------------- | -------------------------------------------- |
| Web (Next.js)                      | **Vercel** Hobby                      | Tự build khi push lên GitHub                 |
| Database (PostgreSQL)              | **Neon** hoặc **Supabase**            | Lấy chuỗi `DB_URL`                           |
| File upload (ảnh, video, tài liệu) | Ổ đĩa local (dev) → **Cloudflare R2** | Cần sửa `lib/storage` khi chuyển (xem mục 5) |
| Quét trend                         | **Không dùng worker**                 | Admin bấm "Quét ngay"; không cron            |

## 2. Trước khi deploy

- [ ] Gộp các nhánh `feat/sprint-*` vào `main` (chỉ làm khi bạn đồng ý).
- [ ] Tạo tài khoản GitHub, đẩy code lên một repository **riêng tư** (private).
- [ ] Tạo chuỗi bí mật mới cho `BETTER_AUTH_SECRET` (không dùng lại giá trị trong máy local):
  ```powershell
  node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
  ```
- [ ] Không bao giờ commit file `.env` (đã nằm trong `.gitignore` cùng `.env.*`, `storage/`, `.next/`, `e2e/.auth/`).
- [ ] Chạy E2E trên database local. `e2e:seed`/`e2e:clean` từ chối database không phải localhost trừ khi đặt `E2E_ALLOW_REMOTE=1` (chỉ dùng khi thật sự muốn xóa tài khoản test trên DB remote).
  - Đặt biến `DB_URL` khi chạy lệnh để ghi đè `.env` (biến môi trường luôn thắng file). Ví dụ PowerShell: `$env:DB_URL="postgresql://postgres:postgres@localhost:5432/qpteam"; pnpm e2e`.
  - Mỗi lượt chạy, seed đưa `/thongtin` về chế độ đăng ký và dọn góp ý E2E cũ; teardown dọn tài khoản, hồ sơ và tệp test.

## 3. Tạo database

1. Đăng ký **Neon** (https://neon.tech), tạo project mới.
2. Copy chuỗi kết nối dạng `postgres://...?sslmode=require`.
3. Trên máy bạn, chạy migration vào database đó (tạm đổi `DB_URL` trong `.env` sang chuỗi của Neon):
   ```powershell
   pnpm db:migrate
   pnpm seed
   ```
   Sau đó đổi `DB_URL` trở lại database local nếu vẫn muốn làm việc local.

## 4. Deploy web lên Vercel

1. Đăng ký **Vercel** bằng tài khoản GitHub, chọn **Add New → Project**, chọn repository.
2. Framework: **Next.js** (tự nhận). Build command giữ mặc định.
3. Thêm biến môi trường (Settings → Environment Variables):

   | Tên                  | Giá trị                                                |
   | -------------------- | ------------------------------------------------------ |
   | `DB_URL`             | Chuỗi kết nối Neon                                     |
   | `BETTER_AUTH_SECRET` | Chuỗi bí mật mới (mục 2)                               |
   | `BETTER_AUTH_URL`    | `https://<tên-dự-án>.vercel.app` (hoặc tên miền riêng) |
   | `STORAGE_DRIVER`     | `local` (tạm)                                          |
   | `TIKTOK_PROVIDER`    | `free`                                                 |

4. Bấm **Deploy**. Sau khi xong, mở địa chỉ `https://...vercel.app` để kiểm tra.
5. Vercel có thể yêu cầu cài đặt Node 24 LTS; chọn trong Settings → General → Node.js Version nếu cần.

> Đã deploy production ngày 2026-12-02: **https://quang-phuc-team.vercel.app** (project `vieture1/quang-phuc-team`, Node 24.x). Các biến môi trường production đã được đặt trên Vercel; `BETTER_AUTH_URL` trỏ về tên miền này.

> Lưu ý: trên Vercel, thư mục `storage/` là tạm thời, file upload sẽ mất khi hệ thống khởi động lại. Vì vậy cần chuyển sang R2 trước khi dùng thật (mục 5).

## 5. Chuyển file upload sang Cloudflare R2 (cần làm trước khi dùng thật)

1. Tạo tài khoản Cloudflare, bật **R2**, tạo bucket `qpteam-files`, tạo API token có quyền đọc/ghi bucket.
2. Thêm nhánh `r2` cho `lib/storage.ts` (dùng `@aws-sdk/client-s3`, tương thích S3). Route `/api/files/[id]` giữ nguyên, chỉ đổi cách đọc file.
3. Thêm biến `R2_*` vào Vercel và đặt `STORAGE_DRIVER=r2`.

Đây là việc riêng, nên làm ở một phiên sau khi bạn đã chọn dịch vụ và có tài khoản Cloudflare.

## 6. Quét trend

Không chạy worker nền và không dùng cron. Admin vào `/admin/trends`, bấm **Quét ngay**.

Đã bật 4 nguồn quét miễn phí (`src/features/trends/sources.ts`): TikTok VN hashtag chiến dịch Pioneer Template (`pioneertemplate`, `capcutpioneer`, `capcutvietnam`, `capcut`). Mỗi video phải có đủ `#pioneertemplate #capcut #capcutpioneer`, `region = VN`, trong 30 ngày gần nhất và luôn vào hàng chờ duyệt.

## 7. Tên miền riêng (sau này)

1. Mua tên miền (tại một nhà cung cấp tên miền Việt Nam, hoặc Cloudflare Registrar).
2. Vercel → Settings → Domains → thêm tên miền, làm theo hướng dẫn DNS.
3. Đổi `BETTER_AUTH_URL` sang tên miền mới rồi deploy lại.

## 8. Kiểm tra sau deploy

- [ ] Đăng nhập bằng tài khoản owner, đổi mật khẩu lần đầu được.
- [ ] Mở trang trên điện thoại (không cần cùng wifi), cài lên màn hình chính được.
- [ ] Tạo bài học, tải ảnh, xem video trên điện thoại.
- [ ] Thêm trend bằng link, duyệt, xem trên trang Trend.
- [ ] Tải một video TikTok (nếu nguồn đang hoạt động).
- [ ] `GET /api/health` trả `200` với `checks.database = "ok"`.
- [ ] Response có `X-Content-Type-Options: nosniff` và không còn header `x-powered-by`.

## 9. Cập nhật sau này

Mỗi lần đẩy code lên `main`, Vercel tự build và deploy. Nếu có thay đổi database, chạy `pnpm db:migrate` với `DB_URL` của Neon trước khi deploy.
