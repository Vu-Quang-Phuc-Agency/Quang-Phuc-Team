# 05 — Roadmap build

> Cập nhật: 2026-12-02 · Mục tiêu: **có bản dùng được sớm nhất**. Mỗi sprint kết thúc là một bản chạy được, dùng thử được ngay.
> Thứ tự ưu tiên: thứ team dùng hằng ngày và rủi ro thấp làm trước; thứ phụ thuộc nguồn ngoài (trend tự động) làm sau.

| Sprint | Tên                | Kết quả dùng được                                           | Tag      |
| ------ | ------------------ | ----------------------------------------------------------- | -------- |
| 0      | Khung dự án        | Mở localhost thấy giao diện đúng màu/font, đăng nhập được   | `v0.1.0` |
| 1      | Thành viên & Admin | Admin tạo 20 tài khoản, member đăng nhập trên điện thoại    | `v0.2.0` |
| 2      | Tải TikTok         | Cả team tải video/ảnh không logo hằng ngày                  | `v0.3.0` |
| 3      | Thư viện Skill     | Admin đăng bài có video, member xem & học                   | `v0.4.0` |
| 4      | Lộ trình học       | Level 1→3, mở khóa, bảng tiến độ cho admin                  | `v0.5.0` |
| 5      | Radar Trend        | Trend CapCut + nhạc tự quét mỗi ngày, admin duyệt           | `v0.6.0` |
| 6      | Hoàn thiện         | PWA, thông báo, realtime toàn bộ, kiểm thử, sẵn sàng deploy | `v1.0.0` |

> Vì sao **Tải TikTok** làm trước Skill? Nó độc lập, nhỏ, và ai cũng dùng ngay → team có lý do mở web từ tuần đầu trong lúc admin chuẩn bị nội dung skill.

---

## Sprint 0 — Khung dự án

**Bạn làm:**

- [ ] Cài PostgreSQL 17 cho Windows (Claude hướng dẫn từng bước), tạo database `qpteam`
- [ ] (Tuỳ chọn) Cài Node 24 LTS

**Claude làm:**

- [x] Khởi tạo Next.js + TypeScript strict + pnpm, Git repo
- [x] Cài Tailwind v4 + `tokens.css` (đúng `02-design-system.md`, đã xóa bảng màu mặc định)
- [x] Cài shadcn/ui, chỉnh các component cơ bản theo token: Button, Input, Card, Badge, Avatar, Sheet, Toast, Skeleton
- [x] Drizzle + kết nối Postgres + migration đầu tiên
- [x] Better Auth (username/password) + trang Đăng nhập + bắt đổi mật khẩu lần đầu
- [x] Layout app: top bar, bottom nav 5 tab (mobile), sidebar (desktop)
- [x] `lib/action.ts`, `lib/errors.ts`, `lib/permissions.ts`, `lib/format.ts`
- [x] ESLint, Prettier, Husky; lệnh `pnpm seed` tạo tài khoản owner
- [x] Trang `/kitchen-sink` (chỉ dev) hiển thị toàn bộ component để soát thiết kế

**Xong khi:** đăng nhập bằng tài khoản owner trên điện thoại (cùng wifi) thấy layout đúng thiết kế.

## Sprint 1 — Thành viên & Admin

- [x] Bảng `users`, `tiktok_channels`, `audit_logs`, `settings`
- [x] Admin: danh sách thành viên (tìm, lọc trạng thái), tạo tài khoản (sinh mật khẩu tạm), sửa, khóa/mở, reset mật khẩu, đổi vai trò (owner)
- [x] Hồ sơ thành viên: thông tin cơ bản, ID CapCut, nhiều kênh TikTok, ghi chú admin
- [x] Hoàn thiện hồ sơ bắt buộc sau lần đăng nhập đầu: họ tên, SĐT, CapCut ID, CapCut UID, ngày sinh, khu vực (ảnh đại diện và link TikTok không bắt buộc)
- [x] Trang "Tôi": sửa hồ sơ, đổi mật khẩu (avatar chuyển sang Sprint 6)
- [x] SSE `/api/events` + trạng thái online + danh sách thành viên cập nhật realtime
- [x] Upload ảnh avatar qua `lib/storage` (local)

**Xong khi:** admin tạo tài khoản trên máy tính → member đăng nhập trên điện thoại → admin thấy member "đang online" không cần F5.

## Sprint 2 — Tải TikTok không logo

- [x] Provider `free` + interface để đổi `paid` sau
- [x] Trang Tải: dán link (nút "Dán" đọc clipboard), xem trước, tải video MP4 / nhạc MP3 / từng ảnh (zip để sau)
- [x] Server proxy file, tên file `tacgia - tieude.mp4`
- [x] Giới hạn lượt/ngày (đọc từ `settings`, mặc định 50), lịch sử tải cá nhân, log toàn team cho admin
- [x] Xử lý lỗi rõ ràng: link sai, video riêng tư, nguồn lỗi
- [x] Tải nhiều ảnh cùng lúc (zip)

**Xong khi:** từ điện thoại dán link TikTok → có file video không logo trong máy < 10 giây.

## Sprint 3 — Thư viện Skill

> **Đã bỏ hoàn toàn 2026-12-24** theo yêu cầu chủ dự án (web, API, database). Giữ lại để tra lịch sử.

- [x] Bảng `files`, `skills`, `skill_steps`, `skill_attachments`
- [x] Upload video/ảnh/tài liệu (giới hạn dung lượng, kiểm tra định dạng); thumbnail video để giai đoạn sau
- [x] Video: chọn **upload** hoặc **dán link nhúng** YouTube/TikTok
- [x] Trình soạn bài cho admin: thông tin, các bước (thêm/xóa/kéo thả), tài liệu, nháp/đăng
- [x] Member: danh sách bài (tìm, lọc tag/độ khó), chi tiết bài, lưu bài, tải tài liệu

**Xong khi:** admin đăng 1 bài có video + 3 bước trong < 5 phút, member xem mượt trên điện thoại.

## Sprint 4 — Lộ trình học

> **Đã bỏ hoàn toàn 2026-12-24** cùng Sprint 3.

- [x] Bảng `levels`, `learning_progress`; admin tạo level, xếp bài, đánh dấu bài bắt buộc
- [x] Member: màn lộ trình (level khóa/mở), nút "Đã học", % tiến độ, level hiện tại trên hồ sơ
- [x] Admin: ma trận tiến độ người × level, xem chi tiết từng người
- [x] Realtime: member học xong → bảng admin cập nhật ngay

**Xong khi:** member học xong bài bắt buộc Level 1 → Level 2 tự mở; admin thấy ngay.

## Sprint 5 — Radar Trend

- [x] Bảng `trend_items`, `trend_snapshots`, `trend_runs`
- [x] Nút "Quét ngay" cho admin (không worker/cron) — 2026-12-26 tách thành "Quét TikTok" + "Quét CapCut"
- [x] Video trend lưu trên VPS, đổi HEVC sang H.264 để không bị đứng hình — 2026-12-26
- [x] Adapter nhạc thịnh hành VN + adapter video edit CapCut theo hashtag
- [x] Tính điểm nóng, hàng chờ duyệt (luôn chờ admin duyệt)
- [x] Admin: duyệt nhanh, ghim, gắn bài skill "cách làm", thêm/xóa trend thủ công, xem tình trạng nguồn
- [x] Member: feed trend (CapCut/Nhạc/Đã lưu), lọc thời gian, lưu, tải video trend bằng module Sprint 2

**Xong khi:** admin bấm "Quét ngay" thấy ≥ 5 trend mới trong hàng chờ mà không ai nhập tay.

## Sprint 6 — Hoàn thiện

- [x] PWA: cài lên màn hình, icon, splash, gợi ý cài app trên trang Tôi
- [x] Thông báo trong app (bài mới, trend được duyệt)
- [x] Trang chủ hoàn chỉnh + dashboard admin
- [x] Rà soát toàn bộ theo checklist "XONG" (`03-conventions.md` mục 12)
- [x] Test Playwright các luồng chính (đăng nhập, phân quyền, member/admin, PWA)
- [x] Hướng dẫn deploy free (xem docs/06-deploy.md; R2 và tên miền làm sau)

## Giai đoạn 2 (sau v1.0)

- [x] Đăng nhập & hồ sơ chuyên nghiệp: Việt hóa, hiện/ẩn mật khẩu, ghi nhớ tài khoản, quản lý phiên/thiết bị đăng nhập — 2026-12-09
- [x] Kéo số liệu kênh TikTok của thành viên (follower, following, like, video; view để sau) — 2026-12-02
- [ ] API trả phí cho tải & trend
- [x] ~~Giao việc / quy trình duyệt video~~ — 2026-12-02, đã bỏ hoàn toàn 2026-12-25
- [x] Dark mode — 2026-12-02
- [x] Production hardening: health check, security headers, error pages, ETag — 2026-12-02

---

## Giai đoạn 3 — Cổng tài nguyên Creator (MVP mới, 2026-12-11)

> Giữ nguyên toàn bộ tính năng cũ. Ba phân hệ mới + báo lỗi + tìm kiếm + dashboard. Làm theo thứ tự dưới đây; mỗi sprint ra bản dùng được.

### Sprint 7 — Hướng dẫn Edit

- [x] Bảng `guides`, enum trạng thái `draft | published | hidden`
- [x] Admin: danh sách (tìm, lọc trạng thái), soạn video upload hoặc nhúng YouTube/TikTok, thumbnail, xem trước, lưu nháp, đăng, ẩn, ghim, xóa mềm
- [x] Member: danh sách + tìm kiếm, chi tiết phát video/toàn màn hình/mở link ngoài
- [x] Cấp quyền đọc file cho thumbnail/video của guide đã đăng

### Sprint 8 — Kho tư liệu 9:16

- [x] Bảng `materials`; lưu ảnh gốc + ảnh đã xử lý
- [x] Upload nhiều ảnh; xử lý canvas 1080×1920 theo từng ảnh: Crop/Fit + vị trí cắt; xem trước
- [x] Admin: sửa thông tin, nháp/đăng/ẩn, ghim, xóa mềm
- [x] Member: lưới ảnh, xem chi tiết, tải ảnh trên điện thoại/máy tính
- [x] Chỉ member đọc ảnh đã xử lý của mục đã đăng; ảnh gốc chỉ admin
- [x] ~~Đồng bộ ảnh từ Pinterest~~ — đã gỡ 2026-12-30 (ảnh đã nhập vẫn giữ trong kho)
- [x] Admin tải nhanh từng ảnh và tải tất cả ảnh đang lọc dưới dạng ZIP

### Sprint 9 — Chính sách & Kiến thức, tìm kiếm, báo lỗi

- [x] Bảng `articles`, `article_attachments`
- [x] Admin: soạn bài có định dạng nhẹ, ảnh bìa, media/tài liệu đính kèm, nguồn, ngày cập nhật, nháp/đăng/ẩn, ghim, xóa mềm
- [x] Member: danh sách + lọc loại + tìm kiếm, đọc chi tiết, tải tài liệu
- [x] Bảng `content_reports`; nút báo lỗi ở 3 trang chi tiết; admin xử lý
- [x] Tìm kiếm toàn cục trả kết quả 4 loại nội dung
- [x] Dashboard: đếm nội dung thư viện + báo lỗi chưa xử lý; nhóm sidebar Thư viện
- [x] Cập nhật test quyền, unit test xử lý ảnh/định dạng bài viết

### Sprint 10 — Cổng thông tin `/thongtin` (2026-12-11)

- [x] Bảng `member_applications`, `member_application_events`, `feedback_submissions`; setting `thongtin_forms`
- [x] Trang public `/thongtin`: chế độ đăng ký/góp ý, liên hệ (tra cứu hồ sơ đã bỏ 2026-12-24)
- [x] Đăng ký không tạo tài khoản; hash mật khẩu, sinh mã `HS-…`, honeypot + rate limit
- [x] Admin duyệt/từ chối/yêu cầu bổ sung, tạo tài khoản khi duyệt, ghi audit + realtime
- [x] ~~Ứng viên tra cứu bằng mã + mật khẩu, chỉ cập nhật trường được yêu cầu~~ (bỏ 2026-12-24)
- [x] Góp ý kèm tệp ≤ 10 MB; admin xử lý trạng thái + ghi chú
- [x] Cấu hình chế độ/bật tắt/nội dung/nhóm tại `/admin/forms`
- [x] Dashboard + nav admin + CTA landing/login
- [x] Unit test rate limit, mã công khai, schema applications/feedback/forms
- [x] E2E luồng đăng ký → bổ sung → duyệt → đăng nhập; góp ý kèm tệp (cần `E2E_ALLOW_REMOTE=1` hoặc DB local) — 2026-12-12

### Giai đoạn tiếp theo

- [ ] Trend Beat & Trend AI (giai đoạn 2 của đặc tả mới)
- [ ] Sự kiện CapCut (giai đoạn 3)
- [ ] Thông báo nội dung mới, thống kê view/tải, lên lịch đăng

### Kho tư liệu v2

- [ ] Ẩn tên ảnh với member (API, tìm kiếm, tên file tải về)
- [ ] Upload không giới hạn số ảnh mỗi lượt, tối đa 30 MB/ảnh
- [ ] Tự cắt 9:16 cho upload mới, bỏ Fit
- [ ] Yêu thích (bảng `saved_materials`, trang `/materials/yeu-thich`)
- [ ] Lưu ảnh: giữ nhấn trên điện thoại; nút tải + tim trên máy tính

### Sprint 13 — Hồ sơ creator (2026-12-24)

- [x] Form đăng ký chỉ thu thông tin creator; bước xem lại và xác nhận trước khi gửi
- [x] Admin sửa hồ sơ, duyệt kèm tên đăng nhập, nhận mật khẩu tạm một lần; bỏ "Yêu cầu bổ sung"
- [x] CapCut UID, ngày sinh, khu vực trong hồ sơ thành viên

### Sprint 14 — Mẫu CapCut của creator (2026-12-25)

- [x] Creator gửi link mẫu, chỉ nhận mẫu có `#vqpteam`
- [x] Admin xác nhận kênh CapCut một lần
- [x] Tổng mẫu, tổng lượt xuất, bảng xếp hạng cả team
- [x] Cập nhật số liệu bằng nút cho creator và cho cả team

> Thay cho kế hoạch nhập file từ trang quản lý đại lý CapCut.

### Sprint 15 — Danh mục, dòng thời gian, quản trị bổ sung (2026-12-26)

- [x] Danh mục do admin quản lý cho Hướng dẫn, Tư liệu, Tư liệu quý (trước là Mẹo hay), Trend (bảng `content_categories`)
- [x] Mới nhất lên đầu + dòng thời gian theo ngày ở Trend, Tư liệu, Mẫu của tôi
- [x] Sửa trend (tiêu đề, ảnh bìa, ghi chú, danh mục)
- [x] Admin thêm mẫu CapCut hộ thành viên
- [x] Gửi thông báo cho cả team
- [x] Xóa nhật ký tải

### Sprint 16 — Tư liệu quý (2026-12-29)

- [x] Đổi tên "Mẹo hay & xử lý lỗi" thành **Tư liệu quý** (menu, trang chủ, tìm kiếm, admin)
- [x] Danh mục Kiến thức cơ bản · Mẹo hay & xử lý lỗi (xóa 4 danh mục cũ trống)
- [x] Đăng bài Kiến thức cơ bản từ tài liệu Lark của agency (mẫu CapCut, cách đăng mẫu, chính sách thưởng mẫu thường và mẫu AI, thuật ngữ)
- [ ] Đợt sau: rà toàn bộ bảng quản trị, đề xuất bộ lọc và thêm/sửa/xóa còn thiếu cho từng bảng, chủ dự án duyệt rồi mới làm

### Sprint 17 — Dữ liệu an toàn và cảnh báo hết hạn (2027-01-02)

- [x] Trang `/admin/system`: nơi lưu, dung lượng, dịch vụ và ngày hết hạn
- [ ] Chuyển ảnh, tài liệu, video hướng dẫn sang Cloudflare R2
- [x] Kiểm tra mỗi ngày, báo trước mốc 30, 7, 1 ngày
- [x] Sao lưu hằng tuần về máy của chủ dự án (đã thử khôi phục)
- [x] Dọn trend quá 30 ngày, giữ trend đã ghim hoặc được lưu (tự dọn chờ chủ dự án bật)

### Sprint 18 — Tốc độ, giao diện điện thoại, Trợ lý AI (2027-01-02)

- [x] Ảnh nhỏ tự tạo cho danh sách; trang nạp sẵn dữ liệu; danh sách dài hiện dần
- [x] Design system v8: thanh tab gắn đáy, chip lọc 1 hàng, khung chờ từng trang, bỏ hiệu ứng mờ
- [x] Realtime trong bộ nhớ, không tốn kết nối database
- [x] Trợ lý AI: model còn hoạt động, ảnh 9:16, nút kiểm tra khóa trong Cài đặt
- [x] Deploy trao bản mới nhanh, tự quay lại bản cũ khi lỗi
- [x] Trình phát trend chịu được mạng yếu trên điện thoại: tự thử lại, không kẹt sau một lần lỗi — 2027-01-02
- [ ] Thử Trợ lý AI bằng khóa thật (chờ chủ dự án điền khóa)

### Sprint 19 — Nâng cấp Radar Trend TikTok (2027-01-02)

- [x] Cấu hình quét TikTok ngay trên `/admin/trends`: thêm/bật-tắt/xóa hashtag (tự tra `challenge_id` qua TikWM, giữ sẵn 5 tag mặc định), danh sách kênh ưu tiên (`@handle`), bộ lọc chất lượng (`maxAgeDays`, `minViews`, số mục mỗi nguồn)
- [x] Tự động gom **Trend Nhạc** (`type = "sound"`) từ các video VN mới dùng chung âm thanh (`music_info`), bấm tải nhạc MP3 trực tiếp qua `/download`
- [x] Tự động quét TikTok định kỳ trên VPS (08:00 & 20:00 giờ VN, bật/tắt ngay trên `/admin/trends`, không cần cron ngoài)
- [x] Tùy chọn **AI lọc rác & tự gắn danh mục (0đ)** tận dụng nguồn Chat AI miễn phí (Groq → Gemini → OpenRouter) khi admin đã cấu hình khóa
- [x] Nút **Gợi ý trend** cho thành viên trên `/trends` (dán link TikTok hoặc mẫu CapCut → vào hàng chờ `Chờ duyệt` kèm thông báo cho admin)

### Kế hoạch nghiên cứu sau — Quét mục For You của app CapCut

> Lưu theo yêu cầu chủ dự án (2027-01-02) để nghiên cứu và triển khai ở đợt sau; hiện tại vẫn giữ nguyên trạm quét BlueStacks hiện có.

- [ ] **Phương án 1 — Gọi thẳng API For You của app CapCut bằng cookie `sessionid` trên VPS (ưu tiên nghiên cứu trước):** đăng nhập tài khoản CapCut trên app, đọc luồng For You trực tiếp từ VPS để không phụ thuộc máy chạy BlueStacks. Cần kiểm tra trước chữ ký yêu cầu (`X-Gorgon` / `X-Khronos` / `X-Argus`) và độ bền phiên đăng nhập của ByteDance.
- [ ] **Phương án 3 — Nâng cấp chính trạm BlueStacks từ "bấm Share từng nút" sang "lướt đọc JSON mạng" (dự phòng nếu ByteDance khóa API ở Phương án 1):** thay thao tác ADB bấm từng nút Share dễ trượt bằng lướt mục For You trên BlueStacks và đọc trực tiếp phản hồi JSON từ tầng mạng của app (qua proxy/mitm nội bộ trên máy quét) để lấy đủ danh sách mẫu, tiêu đề, tác giả và lượt dùng nhanh và ổn định hơn.
