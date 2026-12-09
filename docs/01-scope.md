# 01 — Phạm vi dự án (Scope) — ĐÃ CHỐT v1

> Cập nhật: 2026-12-02 · Trạng thái: **Chốt v1** (các mục đánh dấu 🟡 là mặc định Claude đề xuất, chờ bạn xác nhận)
> Bổ sung 2026-12-02: **Giao việc & duyệt video** (M6) vào giai đoạn 2 — không phải MVP 6 sprint.

## 1. Định nghĩa sản phẩm (1 câu)

**Web Quang Phúc Team** là app web nội bộ, ưu tiên điện thoại, giúp ~20 (→100) editor CapCut của team **học skill theo lộ trình**, **bắt trend edit + nhạc TikTok mỗi ngày**, **tải video/ảnh TikTok không logo**; và giúp admin **quản lý thành viên** trên cùng một nơi.

## 2. Người dùng

| Chỉ số         | Giá trị                                                                          |
| -------------- | -------------------------------------------------------------------------------- |
| Hiện tại       | 20 người                                                                         |
| 6–12 tháng     | ~100 người                                                                       |
| Thiết bị chính | **Điện thoại** → thiết kế mobile-first, desktop là phụ (admin hay dùng máy tính) |
| Truy cập       | **Chỉ nội bộ.** Không có trang công khai, không tự đăng ký. Admin tạo tài khoản. |

## 3. Vai trò & quyền (khóa)

| Quyền \ Vai trò                                 | `owner` | `admin` | `member` |
| ----------------------------------------------- | :-----: | :-----: | :------: |
| Xem Thư viện Skill, Trend, dùng Tải TikTok      |   ✅    |   ✅    |    ✅    |
| Đánh dấu bài đã học, lưu bài, làm theo lộ trình |   ✅    |   ✅    |    ✅    |
| Sửa hồ sơ cá nhân của mình                      |   ✅    |   ✅    |    ✅    |
| Đăng / sửa / xóa bài Skill, upload tài liệu     |   ✅    |   ✅    |    ❌    |
| Duyệt / ẩn / ghim Trend                         |   ✅    |   ✅    |    ❌    |
| Tạo / khóa / reset mật khẩu tài khoản member    |   ✅    |   ✅    |    ❌    |
| Xem tiến độ học + log tải của mọi người         |   ✅    |   ✅    |    ❌    |
| Nhận việc được giao, bắt đầu làm, gửi video     |   ✅    |   ✅    |    ✅    |
| Giao việc, duyệt / yêu cầu sửa video            |   ✅    |   ✅    |    ❌    |
| Tạo / xóa admin, cài đặt hệ thống               |   ✅    |   ❌    |    ❌    |

> Chỉ 3 vai trò. Không thêm vai trò mới khi chưa sửa tài liệu này.

## 4. Các module (MVP + giai đoạn 2)

### M1. Nền tảng (Auth + Admin panel)

- Đăng nhập bằng **tên đăng nhập + mật khẩu** (admin cấp). Lần đầu đăng nhập bắt buộc đổi mật khẩu và **hoàn thiện hồ sơ** (họ tên, số điện thoại, ID CapCut, link TikTok; ảnh đại diện không bắt buộc) trước khi dùng app.
- Admin: tạo tài khoản, khóa/mở khóa, reset mật khẩu, đổi vai trò.
- Thành viên tự xem các phiên/thiết bị đang đăng nhập, đăng xuất từng thiết bị hoặc tất cả thiết bị khác.
- Thông báo trong app (chuông): có bài skill mới, trend mới nổi bật.
- Cài được lên màn hình điện thoại như app (PWA).

### M2. Quản lý thành viên (Creator = editor trong team)

Hồ sơ **cơ bản**:

- Họ tên, ảnh đại diện, tên đăng nhập, số điện thoại, email liên hệ, Facebook, ID CapCut, ngày vào team, trạng thái (đang làm / tạm nghỉ / đã nghỉ)
- **Kênh TikTok: 0 → nhiều kênh** (link + @username) — vì chưa biết mỗi người có bao nhiêu kênh. Khi thêm kênh, tự động lấy hồ sơ công khai TikTok: tên hiển thị, avatar, bio, follower/following, lượt thích và số video.
- Level hiện tại (tự tính theo lộ trình học), số bài đã học
- Ghi chú nội bộ (chỉ admin thấy)

**Realtime:** danh sách thành viên, trạng thái online, tiến độ học cập nhật ngay không cần F5.

🟡 **"Mẫu đăng"**: chưa đưa vào MVP — xem giải thích ở cuối, chờ bạn xác nhận.

### M3. Thư viện Skill + Lộ trình học

- Bài Skill: tiêu đề, ảnh bìa, **video kết quả**, mô tả, các bước (mỗi bước: chữ + ảnh/clip), độ khó, tag, link template CapCut, file đính kèm (font, preset, nhạc…)
- **Admin upload tài liệu** trực tiếp (video, ảnh, file).
- 🟡 Video: hỗ trợ **cả 2 cách** — upload file (clip ngắn ≤ 200MB) **hoặc** dán link YouTube/TikTok để nhúng (video dài).
- **Lộ trình học:** Level 1 → 2 → 3 (admin xếp bài vào level). Học đủ bài bắt buộc của level → mở level tiếp theo.
- Member: đánh dấu "Đã học", lưu bài, xem tiến độ bản thân.
- Admin: bảng tiến độ học của cả team (ai học tới đâu).

### M4. Radar Xu hướng (tự động quét)

Chỉ 2 loại trend:

1. **Trend edit CapCut trên TikTok VN** — video dùng template/hiệu ứng CapCut (AI, lyric, beat/shake…) đang lên tại Việt Nam
2. **Trend âm thanh/nhạc** — sound TikTok đang lên tại Việt Nam (thêm thủ công; bộ quét tự động tập trung vào video CapCut VN)

Cách hoạt động:

- **Bộ quét** chạy khi admin bấm **Quét ngay** (worker/cron vẫn có sẵn nếu bật), lấy video TikTok gắn hashtag CapCut của Việt Nam (`capcutvietnam`, `capcutxuhuong`, `nhaccapcut`…), lọc `region = VN` và video trong 30 ngày gần nhất → chấm điểm "độ nóng" theo lượt xem → lưu vào hàng chờ.
- 🟡 **Admin duyệt nhanh** trước khi hiện cho member (bấm ✅/❌) — tránh rác. Có thể bật chế độ "tự đăng không cần duyệt".
- Mỗi trend: video/sound, thumbnail, lượt xem hoặc lượt dùng, tốc độ tăng, ngày phát hiện, tag; admin có thể **gắn bài Skill "cách làm"**.
- Member: xem feed trend hôm nay / tuần này, lọc theo loại, lưu trend; mở video TikTok hoặc tải video bằng M5.
- Admin vẫn có nút **"Thêm trend thủ công"** bằng link — dự phòng khi nguồn tự động lỗi.

### M5. Tải TikTok không logo

- Dán link → xem trước → tải **video không logo (MP4)**, **ảnh slideshow (từng ảnh / zip)**, **âm thanh (MP3)**.
- Chỉ người đã đăng nhập. **Không giới hạn số lượt** (quyết định 2026-11-22, chủ team chọn để team tải thoải mái). Tải được video, nhạc, từng ảnh và tải cả bài ảnh (slideshow) dưới dạng ZIP.
- Lịch sử tải của mình; admin xem log toàn team.
- Dùng nguồn **miễn phí** trước; thiết kế sẵn để đổi sang API trả phí sau mà không sửa giao diện.

### M6. Giao việc & duyệt video (giai đoạn 2 — 2026-12-02)

- Admin giao việc làm video cho từng thành viên: tiêu đề, mô tả, deadline, link tham khảo, gắn trend (tuỳ chọn).
- Thành viên: nhận thông báo, bắt đầu làm, gửi link video + ghi chú; làm lại khi bị yêu cầu sửa.
- Admin: duyệt hoặc yêu cầu sửa kèm lý do; hủy việc; xem toàn bộ việc theo trạng thái.
- Trạng thái: mới giao → đang làm → chờ duyệt → đã duyệt / cần sửa; có thể hủy.
- Realtime + thông báo trong app; mọi thao tác ghi audit log.

## 5. KHÔNG làm trong MVP (để tránh phình)

- ❌ Trang công khai / giới thiệu agency / nhận khách
- ❌ Tự đăng ký tài khoản, đăng nhập Google/Facebook
- ❌ Đồng bộ lịch sử video, view từng video hoặc số liệu phân tích kênh TikTok — để giai đoạn 2 (chỉ lấy hồ sơ công khai cơ bản)
- ❌ Quản lý công việc nâng cao: KPI, lương, thu nhập (chỉ giao việc & duyệt video cơ bản — xem M6)
- ❌ Chat nội bộ
- ❌ Trend hashtag, trend format nội dung
- ❌ Giao diện tối (dark mode), đa ngôn ngữ — chỉ tiếng Việt, giao diện sáng
- ❌ API trả phí cho tải TikTok / quét trend (thiết kế sẵn, chưa bật)
- ❌ App native iOS/Android (dùng PWA thay thế)

## 6. Ràng buộc

| Ràng buộc   | Giá trị                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------- |
| Chi phí     | **0đ** giai đoạn đầu                                                                         |
| Môi trường  | Chạy **localhost** trước; deploy sau (chưa có tên miền)                                      |
| Người build | Bạn (hiểu code) + Claude                                                                     |
| Thời gian   | Càng sớm càng tốt → MVP chia 6 sprint nhỏ, mỗi sprint ra bản dùng được (xem `05-roadmap.md`) |

## 7. Tiêu chí thành công của MVP

1. 20 thành viên đăng nhập và dùng được trên điện thoại.
2. Admin đăng được 1 bài skill có video trong < 5 phút.
3. Mỗi sáng có ≥ 5 trend mới trong hàng chờ mà không ai phải đi tìm.
4. Tải 1 video TikTok không logo trong < 10 giây.
5. Admin nhìn 1 màn hình là biết ai đang học tới đâu.
