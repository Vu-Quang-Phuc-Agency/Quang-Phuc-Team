# 06 — Hướng dẫn triển khai (deploy)

> Cập nhật: 2026-12-20 · Production hiện tại: **VPS Windows** (mục 0). Các mục 1–9 phía dưới là cách deploy Vercel cũ, giữ lại để tham khảo.

## 0. Production hiện tại — VPS Windows (từ 2026-12-20)

| Thành phần      | Ở đâu                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------ |
| Tên miền        | `vuquangphuc.com` mua ở **Tenten**, nameserver trỏ về **Cloudflare**                       |
| DNS + HTTPS     | **Cloudflare**: bản ghi `A` → IP VPS, bật proxy (mây cam), SSL/TLS = **Flexible**          |
| Máy chủ         | VPS **Windows** thuê ở **vpssieutoc.vn**, IP `103.74.100.70`                               |
| Web             | Next.js `standalone` chạy bằng **Node 24 LTS** ở cổng **80**, thư mục `C:\qpteam\app`      |
| Tự khởi động    | Scheduled Task `qpteam-web` (chạy khi bật máy, tự chạy lại khi lỗi)                        |
| Database        | **Neon** (không nằm trên VPS)                                                              |
| File upload     | Ảnh lưu trong database; video/tài liệu lưu ở `C:\qpteam\storage` (không bị xóa khi deploy) |
| Biến môi trường | `C:\qpteam\.env.production` (chỉ nằm trên VPS, không commit)                               |

Bản Docker/Nginx cho Ubuntu (`Dockerfile`, `docker-compose.yml`, `deploy/deploy.sh`) không còn dùng cho production; giữ lại phòng khi quay về Linux.

### 0.1 Cài lần đầu

1. **Bật SSH trên VPS** (một lần): đăng nhập VPS bằng Remote Desktop, mở **PowerShell (Run as Administrator)**, chạy `deploy/windows/enable-ssh.ps1` với khóa công khai của máy deploy:
   ```powershell
   powershell -ExecutionPolicy Bypass -File enable-ssh.ps1 -PublicKey "ssh-ed25519 AAAA... ten-may"
   ```
2. **Cloudflare** → tên miền `vuquangphuc.com`:
   - DNS: bản ghi `A` của `vuquangphuc.com` (và `www` nếu có) trỏ `103.74.100.70`, **Proxied**.
   - SSL/TLS → Overview → chọn **Flexible** (VPS chỉ chạy HTTP cổng 80; Cloudflare lo HTTPS).
3. Trên máy deploy, tạo `deploy/.env.production` theo `deploy/.env.production.example` (dùng `BETTER_AUTH_SECRET` mới, `BETTER_AUTH_URL=https://vuquangphuc.com`).
4. Chạy deploy (mục 0.2).

### 0.2 Deploy / cập nhật

Từ máy Windows có code, tại thư mục dự án:

```powershell
powershell -ExecutionPolicy Bypass -File deploy/windows/deploy.ps1
```

Script sẽ: build `standalone` → nén → gửi lên VPS qua SSH → cài Node 24 nếu chưa có → **giải nén vào `C:\qpteam\app-new` trong khi web cũ vẫn chạy** → dừng web, đổi tên `app` → `app-old`, `app-new` → `app`, chạy lại (web ngắt vài giây) → kiểm tra `/api/health`. Sau 60 giây bản mới không trả lời thì script **tự quay lại bản cũ** và báo lỗi; bản lỗi nằm ở `C:\qpteam\app-failed`.

Script không chạy migration. Có migration mới thì chạy `pnpm db:migrate` trước khi deploy.

### 0.3 Xử lý sự cố

- Deploy báo "Cai dat tren VPS that bai" mà web vẫn mở được: script đã so mã bản đang chạy với bản vừa build và thấy khác, tức web đang chạy **bản cũ**. Chạy lại lệnh deploy.
- Cloudflare báo **522**: VPS tắt, hoặc cổng 80 bị chặn, hoặc web chưa chạy. Vào trang quản lý vpssieutoc kiểm tra trạng thái, rồi trên VPS chạy `Get-ScheduledTask qpteam-web` và `Invoke-WebRequest http://localhost/api/health`.
- Log web: `C:\qpteam\logs\web.log`.
- Web mất hiệu ứng/màu sai sau deploy: build đã dùng CSS cũ từ cache Turbopack. `deploy.ps1` luôn xóa `.next\cache\turbopack` trước khi build; nếu build tay thì tự xóa thư mục đó trước.
- **Không bấm "Install" (cài lại hệ điều hành)** trong trang vpssieutoc: việc này xóa sạch VPS, kể cả file upload.
- VPS đang chạy **Windows Server 2025 Standard Evaluation** (bản dùng thử, còn 175 ngày tính từ 2026-12-20, tức khoảng **2027-06-13**). Hết hạn, Windows tự tắt máy mỗi giờ → web sập. Cần đổi sang bản có bản quyền trước ngày đó.

### 0.4 Sao lưu và khôi phục

Bản sao nằm trên máy của chủ dự án, ở `D:\qpteam-backup` (đổi chỗ bằng biến `BACKUP_DIR`). Có thông tin cá nhân của thành viên, không đưa lên mạng.

| Thư mục            | Nội dung                                     |
| ------------------ | -------------------------------------------- |
| `db\neon-*.dump`   | Bản đầy đủ, cả ảnh (chụp tay)                |
| `db\weekly-*.dump` | Chữ, thành viên, cài đặt; giữ 4 bản gần nhất |
| `blobs\`           | Ảnh lưu trong database, mỗi ảnh một file     |
| `files\`           | Video, tài liệu trên VPS                     |
| `logs\`            | Nhật ký mỗi lần chạy                         |

- Chạy tay: `pnpm backup`. Lịch tự chạy (Chủ nhật 10:00, tắt máy thì chạy bù khi mở lại): `powershell -ExecutionPolicy Bypass -File scripts/backup/install-schedule.ps1`.
- Kết quả lần gần nhất hiện ở `/admin/system`.
- Khôi phục vào một database **trống**:
  1. `pg_restore --no-owner --no-privileges -d "<DB_URL mới>" D:\qpteam-backup\db\weekly-<ngày>.dump`
  2. `$env:RESTORE_DB_URL="<DB_URL mới>"; pnpm backup:restore-images`
  3. Chép `files\` vào `C:\qpteam\storage` trên VPS.

## 1. Kiến trúc khi deploy

| Thành phần                         | Dịch vụ (free)                        | Ghi chú                                      |
| ---------------------------------- | ------------------------------------- | -------------------------------------------- |
| Web (Next.js)                      | **Vercel** Hobby                      | Tự build khi push lên GitHub                 |
| Database (PostgreSQL)              | **Neon** hoặc **Supabase**            | Lấy chuỗi `DB_URL`                           |
| File upload (ảnh, video, tài liệu) | Ổ đĩa local (dev) → **Cloudflare R2** | Cần sửa `lib/storage` khi chuyển (xem mục 5) |
| Quét trend                         | **Không dùng worker**                 | Admin bấm "Quét TikTok"; không cron          |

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

Không chạy worker nền và không dùng cron. Admin vào `/admin/trends`, bấm **Quét TikTok**. **Quét CapCut** cần trạm quét đang bật trên máy có BlueStacks (mục 6.1).

Bộ quét TikTok (cập nhật 2026-12-28, 01-scope mục 14) đọc **hashtag TikTok qua TikWM** (`src/features/trends/sources.ts`): `#nhachaymoingay #capcutmaster #capcut #capcutpioneer #pioneertemplate`, video VN trong 7 ngày, kết quả đăng thẳng. Không cần khóa API.

### 6.1 Mẫu CapCut từ app (tool đẩy lên)

1. Tạo khóa: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
2. **ffmpeg cho video trend** (2026-12-26): chép `ffmpeg.exe` vào `C:\qpteam\tools\ffmpeg\ffmpeg.exe` trên VPS và đặt `FFMPEG_PATH=C:\qpteam\tools\ffmpeg\ffmpeg.exe` trong `deploy/.env.production`. Video trend lưu ở `C:\qpteam\storage\trend` (mỗi video ~0,5–4 MB).
3. Thêm `TREND_INGEST_TOKEN=<khóa>` vào `C:\qpteam\.env.production` trên VPS (và `deploy/.env.production` trên máy deploy) rồi deploy lại. Không có biến này thì API nhận trend tắt hẳn.
4. Trên máy chạy BlueStacks, đặt cùng khóa vào biến môi trường rồi chạy tool:
   ```powershell
   $env:QPTEAM_INGEST_TOKEN = "<khóa>"
   python capcut_app_scan.py --limit 30 --push https://vuquangphuc.com
   ```
   Mẫu mới hiện ngay ở tab **Edit CapCut** của `/trends`.
5. **Nút Quét CapCut** trên web: trên máy chạy BlueStacks đặt khóa vào biến môi trường người dùng một lần (`[Environment]::SetEnvironmentVariable('QPTEAM_INGEST_TOKEN', '<khóa>', 'User')`), rồi mỗi khi muốn quét từ web thì bấm đúp `D:\Tool CapCut\Bat tram quet.bat` (cửa sổ trạm quét phải để mở) và mở BlueStacks. Sau đó admin bấm **Quét CapCut** ở `/admin/trends`, kể cả từ điện thoại.

## 7. Tên miền riêng (sau này)

1. Mua tên miền (tại một nhà cung cấp tên miền Việt Nam, hoặc Cloudflare Registrar).
2. Vercel → Settings → Domains → thêm tên miền, làm theo hướng dẫn DNS.
3. Đổi `BETTER_AUTH_URL` sang tên miền mới rồi deploy lại.

## 8. Kiểm tra sau deploy

- [ ] Đăng nhập bằng tài khoản owner, đổi mật khẩu lần đầu được.
- [ ] Mở trang trên điện thoại (không cần cùng wifi), cài lên màn hình chính được.
- [ ] Tạo hướng dẫn, tải ảnh, xem video trên điện thoại.
- [ ] Thêm trend bằng link, duyệt, xem trên trang Trend.
- [ ] Tải một video TikTok (nếu nguồn đang hoạt động).
- [ ] `GET /api/health` trả `200` với `checks.database = "ok"`.
- [ ] Response có `X-Content-Type-Options: nosniff` và không còn header `x-powered-by`.

## 9. Cập nhật sau này

Mỗi lần đẩy code lên `main`, Vercel tự build và deploy. Nếu có thay đổi database, chạy `pnpm db:migrate` với `DB_URL` của Neon trước khi deploy.
