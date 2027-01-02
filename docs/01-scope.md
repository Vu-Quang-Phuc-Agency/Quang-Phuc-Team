# 01 — Phạm vi dự án (Scope) — ĐÃ CHỐT v1

> Cập nhật: 2026-12-02 · Trạng thái: **Chốt v1** (các mục đánh dấu 🟡 là mặc định Claude đề xuất, chờ bạn xác nhận)
> Bổ sung 2026-12-02: **Giao việc & duyệt video** (M6) vào giai đoạn 2 — không phải MVP 6 sprint.
> Cập nhật 2026-12-25: **đã bỏ hoàn toàn** M6 (giao việc, duyệt video, việc của tôi, thông báo việc, bảng `video_tasks`). Xem mục 11.
> Cập nhật 2026-12-26: M4 thêm nguồn **Mẫu CapCut từ app** (tool quét app đẩy lên, đăng thẳng, phát video xem trước). Xem M4.
> Cập nhật 2026-12-26 (3): nút **Quét ngay** tách thành **Quét TikTok** (bộ quét cũ) và **Quét CapCut** (ra lệnh cho trạm quét trên máy có BlueStacks quét ~10 mẫu). Xem M4.
> Cập nhật 2026-12-26 (2): thẻ Edit CapCut **bấm mới phát, có tiếng**, nút **Tải video** thay nút Mở mẫu, bỏ @tác giả trên thẻ. Xem M4.
> Cập nhật 2026-12-28: M5 mở rộng hỗ trợ **tải ảnh và video từ Instagram** (ảnh đơn, bài nhiều ảnh/carousel, tải ZIP, video/Reel MP4, bài kết hợp ảnh + video) và thêm cấu hình cookie `sessionid` tùy chọn trong Cài đặt admin. Xem M5.
> Cập nhật 2026-12-29: trang Tải chia **2 mục riêng TikTok | Instagram** (tab trong trang, mỗi mục có ô dán link và lịch sử riêng); phần tải TikTok chuyển sang **ưu tiên gọi thẳng TikTok** (không logo), giữ TikWM làm nguồn dự phòng tự động khi gặp chặn WAF. Xem M5.
> Cập nhật 2026-12-30: thêm **M12. Trợ lý AI** (`/ai`) — chat hoàn thiện prompt (0đ, tự dự phòng Groq → Gemini → OpenRouter) và tạo ảnh AI (mặc định Cloudflare FLUX.2 `[klein]` 0đ, có công tắc nâng cấp Gemini Image trong Cài đặt admin). Xem mục 15.
> Cập nhật 2026-12-29 (2): mục **Mẹo hay & xử lý lỗi** đổi tên thành **Tư liệu quý**; danh mục mặc định là **Kiến thức cơ bản** và **Mẹo hay & xử lý lỗi**. Xem M9.

## 1. Định nghĩa sản phẩm (1 câu)

**Web Quang Phúc Team** là app web nội bộ, ưu tiên điện thoại, giúp ~20 (→100) editor CapCut của team **xem video hướng dẫn edit**, **bắt trend edit + nhạc TikTok mỗi ngày**, **tải video/ảnh TikTok không logo**; và giúp admin **quản lý thành viên** trên cùng một nơi.

## 2. Người dùng

| Chỉ số         | Giá trị                                                                                                                                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hiện tại       | 20 người                                                                                                                                                                                                         |
| 6–12 tháng     | ~100 người                                                                                                                                                                                                       |
| Thiết bị chính | **Điện thoại** → thiết kế mobile-first, desktop là phụ (admin hay dùng máy tính)                                                                                                                                 |
| Truy cập       | Nội bộ + **hai trang công khai**: trang chủ `/` hướng dẫn đăng ký nhà sáng tạo mẫu CapCut, và cổng `/thongtin` để gửi hồ sơ/góp ý. Tài khoản chỉ được tạo sau khi admin duyệt hồ sơ; không có đăng ký dùng ngay. |

## 3. Vai trò & quyền (khóa)

| Quyền \ Vai trò                                | `admin` | `member` |
| ---------------------------------------------- | :-----: | :------: |
| Xem Trend, dùng Tải TikTok                     |   ✅    |    ✅    |
| Dùng Trợ lý AI (chat prompt & tạo ảnh)         |   ✅    |    ✅    |
| Sửa hồ sơ cá nhân của mình                     |   ✅    |    ✅    |
| Duyệt / ẩn / ghim Trend                        |   ✅    |    ❌    |
| Tạo / khóa / xóa / reset mật khẩu member       |   ✅    |    ❌    |
| Xem log tải của mọi người                      |   ✅    |    ❌    |
| Đặt quyền admin / thành viên, cài đặt hệ thống |   ✅    |    ❌    |
| Duyệt hồ sơ, xử lý góp ý, cấu hình `/thongtin` |   ✅    |    ❌    |
| Gửi mẫu CapCut của mình, xem bảng xếp hạng     |   ✅    |    ✅    |
| Xác nhận kênh CapCut, quản lý mẫu cả team      |   ✅    |    ❌    |
| Quản lý danh mục nội dung (mục 12.1)           |   ✅    |    ❌    |
| Gửi thông báo cho cả team (mục 12.3)           |   ✅    |    ❌    |
| Xóa log tải (mục 12.3)                         |   ✅    |    ❌    |

> Chỉ 2 vai trò (cập nhật 2026-12-26: bỏ `owner`, mọi admin có toàn quyền). Không thêm vai trò mới khi chưa sửa tài liệu này.

- Admin đặt quyền trong trang chi tiết thành viên: **Admin** hoặc **Thành viên**. Có bước xác nhận và ghi nhật ký hoạt động.
- Không ai tự đổi quyền, tự khóa hay tự xóa chính mình, nên team luôn còn ít nhất một admin.

## 4. Các module (MVP + giai đoạn 2)

### M1. Nền tảng (Auth + Admin panel)

- Đăng nhập bằng **tên đăng nhập + mật khẩu** (admin cấp). Lần đầu đăng nhập bắt buộc đổi mật khẩu và **hoàn thiện hồ sơ** (họ tên, số điện thoại, CapCut ID, CapCut UID, ngày sinh, khu vực; ảnh đại diện và link TikTok không bắt buộc) trước khi dùng app. Tài khoản tạo từ hồ sơ `/thongtin` đã có sẵn thông tin nên chỉ cần đổi mật khẩu.
- Admin: tạo tài khoản (một hoặc nhiều tài khoản từ danh sách), khóa/mở khóa, reset mật khẩu, đổi vai trò.
- Thành viên tự xem các phiên/thiết bị đang đăng nhập, đăng xuất từng thiết bị hoặc tất cả thiết bị khác.
- Thông báo trong app (chuông): có hướng dẫn mới, trend mới nổi bật.
- Cài được lên màn hình điện thoại như app (PWA).

### M2. Quản lý thành viên (Creator = editor trong team)

Hồ sơ **cơ bản**:

- Họ tên, ảnh đại diện, tên đăng nhập, số điện thoại, email liên hệ, Facebook, CapCut ID, **CapCut UID** (chỉ admin sửa), ngày sinh (chỉ chính chủ và admin thấy), khu vực (Miền Bắc / Miền Trung / Miền Nam), ngày vào team, trạng thái (đang làm / tạm nghỉ / đã nghỉ)
- **Kênh TikTok: 0 → nhiều kênh** (link + @username) — vì chưa biết mỗi người có bao nhiêu kênh. Khi thêm kênh, tự động lấy hồ sơ công khai TikTok: tên hiển thị, avatar, bio, follower/following, lượt thích và số video.
- Ghi chú nội bộ (chỉ admin thấy)
- **Khóa tài khoản (ngừng hoạt động)** — cập nhật 2026-12-23: tài khoản và toàn bộ dữ liệu vẫn giữ nguyên, chỉ đăng xuất mọi thiết bị và chặn đăng nhập; mở khóa lại được bất cứ lúc nào.
- **Xóa tài khoản** — cập nhật 2026-12-23: **xóa cứng** khỏi database cùng dữ liệu cá nhân (phiên, cách đăng nhập, kênh TikTok, lịch sử tải, thông báo…); nội dung người đó đã đăng (hướng dẫn, tư liệu, file…) vẫn giữ, chỉ bỏ trống người đăng. Không hoàn tác được, phải gõ lại tên đăng nhập để xác nhận.
- Ai làm được: admin khóa/xóa mọi tài khoản, kể cả admin khác. Không ai tự khóa hay tự xóa chính mình.

**Realtime:** danh sách thành viên, trạng thái online cập nhật ngay không cần F5.

**"Mẫu đăng"**: xem mục 11 (Mẫu CapCut).

### M3. Thư viện Skill + Lộ trình học — ĐÃ BỎ (2026-12-24)

Chủ dự án bỏ hoàn toàn phần Học: bài học, level, lộ trình và tiến độ học không còn trên web, API lẫn database. Video hướng dẫn nằm ở **M7. Hướng dẫn Edit**.

### M4. Radar Xu hướng (tự động quét)

Chỉ 2 loại trend:

1. **Trend edit CapCut trên TikTok VN** — video dùng template/hiệu ứng CapCut (AI, lyric, beat/shake…) đang lên tại Việt Nam
2. **Trend âm thanh/nhạc** — sound TikTok đang lên tại Việt Nam (thêm thủ công; bộ quét tự động tập trung vào video CapCut VN)

Cách hoạt động:

- **Bộ quét TikTok** chạy khi admin bấm **Quét TikTok**, đọc **hashtag TikTok qua TikWM** (`#nhachaymoingay #capcutmaster #capcut #capcutpioneer #pioneertemplate`). Chi tiết ở mục 14 (cập nhật 2026-12-28).
- Trend từ bộ quét TikTok và Mẫu CapCut từ app **đăng thẳng** cho member (cập nhật 2026-12-28); admin vẫn ẩn/ghim/sửa/xóa ở `/admin/trends`. Hàng chờ duyệt chỉ còn dùng cho trend admin thêm thủ công mà chưa bấm đăng.
- **Mẫu CapCut từ app** (cập nhật 2026-12-26): tool quét tab Mẫu của app CapCut (chạy trên máy của team, ngoài web) gửi danh sách mẫu lên web qua API có khóa bí mật. Mẫu thuộc loại **Edit CapCut**, nguồn `capcut-app`, **đăng thẳng** cho member (chủ dự án chọn), admin vẫn ẩn/ghim/xóa được ở `/admin/trends`. Mẫu đã có thì chỉ cập nhật số liệu, không đăng lại. Mỗi lần gửi có mẫu mới thì gửi **một** thông báo chung cho member.
  - Nút **Quét CapCut** ở `/admin/trends` (cập nhật 2026-12-26): web không tự với tới máy chạy BlueStacks, nên trên máy đó chạy **trạm quét** (`capcut_agent.py`, bấm đúp file để bật, không tự chạy cùng Windows). Trạm cứ vài giây báo cho web tình trạng BlueStacks/CapCut và hỏi có lệnh quét không.
    - Bấm nút khi trạm chưa bật, hoặc BlueStacks chưa mở → web **báo ngay** lý do, không quét.
    - BlueStacks đã mở mà CapCut chưa mở → trạm **tự mở CapCut** rồi quét.
    - Sẵn sàng → trạm quét **~10 mẫu** tab For you, đẩy lên như trên; admin thấy trạng thái đang quét / xong (số mẫu mới) / lỗi.
    - Mỗi lúc chỉ một lượt quét CapCut.
  - Thẻ video (Edit CapCut, cả mẫu từ app lẫn video TikTok) **chỉ phát khi bấm**, **có tiếng**, trên điện thoại và laptop như nhau. Bấm lại để dừng; bấm thẻ khác thì thẻ đang phát dừng (mỗi lúc chỉ một video); lướt khỏi màn hình thì dừng. Không tự phát.
    - **Mạng yếu hoặc rớt giữa chừng (2027-01-02):** trình phát tự thử lại và chạy tiếp đúng chỗ đang xem; không được nữa mới báo lỗi, bấm lại là tải mới, không cần mở lại trang. Đang mở video mà bấm thêm lần nữa thì vẫn mở tiếp.
    - Trend không lưu được video (quá 60 MB, hoặc mẫu không có video xem trước): giữa thẻ có nhãn **Xem trên TikTok / CapCut**, bấm vào mở trang gốc.
  - Thẻ chỉ hiện **tiêu đề** và **lượt dùng** (mẫu CapCut) hoặc thời gian phát hiện (video TikTok, không có lượt dùng); **không hiện @tác giả**.
  - Nút **Tải video** tải thẳng file MP4 (có tiếng) về máy, thay cho nút Mở mẫu / Tải sang trang M5.
- Mỗi trend: video/sound, thumbnail, lượt xem hoặc lượt dùng, tốc độ tăng, ngày phát hiện, tag.
- Member: xem feed trend hôm nay / tuần này, lọc theo loại, lưu trend; mở video TikTok hoặc tải video bằng M5.
- Admin vẫn có nút **"Thêm trend thủ công"** bằng link — dự phòng khi nguồn tự động lỗi; có thể xóa hẳn trend khỏi hệ thống.

### M5. Tải TikTok & Instagram

- Dán link **TikTok** → xem trước → tải **video không logo (MP4)**, **ảnh slideshow (từng ảnh / zip)**, **âm thanh (MP3)**.
- Dán link **bài đăng / Reel Instagram** (`instagram.com/p/...`, `/reel/...`, `/reels/...`, `/tv/...`, `/share/...`) → xem trước → tải **video / Reel (MP4)**, **ảnh đơn**, **từng ảnh/video trong bài nhiều mục (carousel)** hoặc **tất cả ảnh (ZIP)** (cập nhật 2026-12-28).
- Chỉ người đã đăng nhập. **Không giới hạn số lượt** (quyết định 2026-11-22, chủ team chọn để team tải thoải mái).
- Ô dán link có nút **X** xóa nhanh link cũ (ô trống thì là nút dán); nút chính ghi **Tải xuống** (cập nhật 2026-12-28).
- Bài ảnh: mỗi nút **Tải ảnh N** có ảnh nhỏ bên cạnh để biết ảnh nào là ảnh nào (cập nhật 2026-12-28).
- Lịch sử tải của mình; admin xem log toàn team.
- Trang Tải chia **2 mục riêng: TikTok | Instagram** (cập nhật 2026-12-29). Mỗi mục có lời hướng dẫn, ô dán link và **lịch sử riêng** của nền tảng đó. Dán nhầm link Instagram vào mục TikTok (hoặc ngược lại) thì web tự chuyển sang đúng mục và xem trước luôn. Mở thẳng mục Instagram bằng `/download?tab=instagram`; mở từ thẻ Trend thì vào mục TikTok.
- Dùng nguồn **miễn phí** trước; thiết kế sẵn để đổi sang API trả phí sau mà không sửa giao diện. Bên TikTok **ưu tiên phân giải trực tiếp từ TikTok** (`playAddr` không logo, nhạc MP3, ảnh slideshow kèm cookie phiên), tự động dự phòng qua TikWM nếu IP VPS gặp WAF; bên Instagram có thêm ô cấu hình cookie `sessionid` (không bắt buộc) trong **Cài đặt admin** để lấy ảnh/video ổn định hơn khi Instagram chặn IP VPS.

### M6. Giao việc & duyệt video — ĐÃ BỎ (2026-12-25)

Chủ dự án bỏ hoàn toàn phần giao việc: trang Việc của tôi, mục Giao việc trong admin, bảng `video_tasks`, thông báo và quyền `task:*`. Nhật ký hoạt động cũ vẫn giữ để tra cứu.

## 5. KHÔNG làm trong MVP (để tránh phình)

- ❌ Trang công khai ngoài trang chủ `/` (hướng dẫn đăng ký) và cổng `/thongtin` (giới thiệu agency dài, nhận khách)
- ❌ Tự đăng ký tài khoản dùng ngay, đăng nhập Google/Facebook
- ❌ Đồng bộ lịch sử video, view từng video hoặc số liệu phân tích kênh TikTok — để giai đoạn 2 (chỉ lấy hồ sơ công khai cơ bản)
- ❌ Quản lý công việc nâng cao: KPI, lương, thu nhập
- ❌ Chat nội bộ
- ❌ Trend hashtag, trend format nội dung
- ❌ Đa ngôn ngữ, đổi giao diện sáng/tối — chỉ tiếng Việt, **chỉ nền tối** (từ 2026-12-24)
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
2. Admin đăng được 1 video hướng dẫn trong < 5 phút.
3. Mỗi sáng có ≥ 5 trend mới trong hàng chờ mà không ai phải đi tìm.
4. Tải 1 video TikTok không logo trong < 10 giây.
5. Admin nhìn 1 màn hình là biết việc nào đang cần xử lý.

## 8. Bổ sung 2026-12-11 — Cổng tài nguyên Creator CapCut (Agency Quang Phúc)

> Trạng thái: **Đã chốt** với chủ dự án. Các module cũ (M1–M6) được **giữ nguyên**; đặc tả này bổ sung 3 phân hệ nội dung cốt lõi, báo lỗi và các điểm dùng chung.

### 8.1 Người dùng & vai trò

- Vai trò: `admin`, `member` (bỏ `owner` 2026-12-26). Không thêm Moderator.
- Member: xem nội dung đã đăng, tìm kiếm, tải tư liệu, gửi báo lỗi.
- Admin: toàn quyền, gồm quản lý nội dung, xử lý báo lỗi và đặt quyền.

### 8.2 MVP mới — 3 phân hệ cốt lõi

**M7. Hướng dẫn Edit**

- Member: danh sách video, xem ảnh đại diện/tiêu đề/mô tả, phát video trực tiếp, toàn màn hình, mở link ngoài khi video nhúng.
- Admin: thêm video bằng upload **hoặc** dán link YouTube/TikTok (chốt: hỗ trợ cả hai), nhập tiêu đề/mô tả, thumbnail, xem trước, lưu nháp, đăng công khai, ẩn, xóa mềm, ghim, sửa, tìm kiếm.

**M8. Kho tư liệu**

- Admin: upload không giới hạn số ảnh mỗi lượt (gửi theo lô), mỗi ảnh tối đa 30 MB; ảnh không đúng 9:16 được **tự cắt phủ đầy** thành 1080×1920 theo từng ảnh (có thanh chỉnh vị trí cắt dọc, xem trước); lưu **ảnh gốc + ảnh đã xử lý**; sửa thông tin, đăng, ẩn, xóa mềm, ghim.
- Admin: tải nhanh từng ảnh 9:16 hoặc tải tất cả ảnh đang lọc dưới dạng ZIP.
- Member: xem lưới ảnh đã đăng **không có tên ảnh** (tên chỉ admin thấy; không lộ qua tìm kiếm, tên file tải về hay chữ thay thế); tải ảnh 9:16 về thiết bị — điện thoại: giữ nhấn ảnh để mở menu có nút "Lưu ảnh"; máy tính: nút "Tải ảnh" dưới ảnh; **yêu thích** (tim) để lưu vào mục "Yêu thích" riêng của mình; gửi báo lỗi.
- Ảnh gốc chỉ admin đọc được; member chỉ đọc ảnh đã xử lý của mục đã đăng.
- **Tải nét** — cập nhật 2027-01-02: mọi nút tải (member, admin, ZIP) trả ảnh 9:16 **cắt từ ảnh gốc ở độ phân giải gốc** (tối đa 2160×3840, JPEG chất lượng 95), cùng vị trí cắt đã chọn; ảnh gốc nhỏ thì vẫn nhận bản 1080×1920. Member vẫn không đọc được ảnh gốc nguyên vẹn. Ảnh gốc vì thế phải giữ lại, không xóa.
- **Danh mục ảnh** — cập nhật 2026-12-26: thay cho 2 loại cố định Ảnh người / Ảnh cảnh, admin tự quản lý danh mục (mục 12.1).
  - Member: hàng nút lọc theo danh mục (kèm số ảnh) ở Kho tư liệu và Ảnh yêu thích; lựa chọn lưu trên URL (`?loai=<mã danh mục>`), mặc định Tất cả.
  - Admin: chọn danh mục cho cả lô khi upload (sửa được từng ảnh trong lô); đổi danh mục trong trang sửa ảnh; lọc danh sách theo danh mục; chọn nhiều ảnh để chuyển danh mục hàng loạt. Mỗi lần đổi ghi nhật ký.

**M9. Tư liệu quý** (trước đây "Mẹo hay & xử lý lỗi", đổi tên 2026-12-29)

- Thư viện kiến thức cho thành viên. Chia theo danh mục **1 cấp** (mục 12.1). Danh mục ban đầu: **Kiến thức cơ bản** (mẫu CapCut, cách đăng mẫu, chính sách thưởng Creator 4.0, thuật ngữ) và **Mẹo hay & xử lý lỗi**. Admin tự thêm danh mục khác. 4 danh mục cũ (Kiến thức, Chính sách, Hỏi đáp, Khác — chưa có bài) đã xóa.
- Mọi bài kiến thức viết theo **một khuôn chung**: phần Tóm tắt 1–2 câu · các ý chính (tiêu đề nhỏ, gạch đầu dòng, chữ đậm cho số quan trọng) · trích dẫn `>` cho lưu ý · các bước đánh số (nếu có) · nguồn và ngày cập nhật. Chỉ dùng định dạng sẵn có, không thêm bảng.
- **Ảnh và video minh họa trong bài** (bổ sung 2026-12-29): admin tải ảnh/video lên phần Tệp đính kèm rồi bấm **Chèn vào bài**, ảnh/video hiện ngay tại chỗ con trỏ trong nội dung, kèm chú thích. Video phát ngay trong bài (không tự phát). Ảnh/video đã chèn không hiện thành nút tải ở cuối bài nữa; tệp khác (PDF…) vẫn là nút tải. Xóa tệp đính kèm thì chỗ chèn trong nội dung cũng bị xóa. Mỗi bài tối đa **20** tệp đính kèm (trước là 10).
- Nội dung chính sách lấy từ tài liệu nội bộ của agency nên chỉ nằm trong DB, không đưa vào repo (repo công khai).
- Đường dẫn giữ `/articles` để link cũ không hỏng.

- Admin: soạn bài viết có định dạng cơ bản, ảnh bìa, thêm ảnh/video minh họa, đính kèm tài liệu (PDF…), nguồn tham khảo, ngày cập nhật, lưu nháp, đăng, ẩn, xóa mềm, ghim.
- Member: danh sách + tìm kiếm, đọc chi tiết, xem media, tải tài liệu, xem ngày cập nhật + nguồn, gửi báo lỗi.

**M10. Báo lỗi (trong MVP)**

- Member gửi báo lỗi từ trang chi tiết video/tư liệu/bài viết (nội dung lỗi, link hỏng, tài liệu không tải được).
- Admin xem danh sách, đánh dấu đã xử lý kèm ghi chú.
- Thông báo cho thành viên khi có nội dung mới: **để giai đoạn sau** (hạ tầng chuông đã có, chưa bật cho 3 phân hệ mới).

### 8.3 Dùng chung trong MVP mới

Lưu nháp · Ghim nội dung · Ẩn nội dung (trạng thái riêng, không cần xóa) · Ngày cập nhật · Tìm kiếm toàn cục + tìm trong từng danh sách · Báo lỗi.

### 8.4 Chưa làm trong giai đoạn này

- Trend Beat / Trend AI và quản lý trend thủ công (giai đoạn 2).
- Sự kiện CapCut (giai đoạn 3).
- Thông báo nội dung mới, lên lịch đăng, thống kê view/tải chi tiết, sao lưu (giai đoạn sau).

### 8.5 Tiêu chí xong của MVP mới

1. Admin đăng 1 video hướng dẫn, 1 ảnh 9:16 và 1 bài kiến thức trong < 5 phút.
2. Member xem video toàn màn hình, tải ảnh 9:16 và tải tài liệu PDF trên điện thoại.
3. Tìm kiếm từ khóa trả về đúng cả 3 loại nội dung.
4. Báo lỗi gửi được từ trang chi tiết và admin xử lý được.

---

## 9. Bổ sung 2026-12-11 — Cổng thông tin `/thongtin`

> Trạng thái: **Đã chốt**. Đây là ngoại lệ công khai duy nhất của hệ thống; mọi module M1–M10 giữ nguyên.

### 9.1 Mục tiêu

Một trang công khai cố định tại `/thongtin` để người ngoài gửi **hồ sơ tham gia team** hoặc **góp ý**. Hồ sơ đăng ký **không tạo tài khoản ngay**: admin duyệt xong mới tạo tài khoản thành viên.

### 9.2 Hai chế độ

- `registration`: form đăng ký thành viên.
- `feedback`: form góp ý/báo lỗi.
- Admin chọn chế độ đang mở, bật/tắt từng chế độ, sửa lời giới thiệu/thông báo thành công tại `/admin/forms`.
- Khi cả hai bị tắt, `/thongtin` hiển thị trạng thái tạm đóng.

### 9.3 Đăng ký thành viên (cập nhật 2026-12-24)

- Form chỉ thu thông tin creator, **tất cả bắt buộc**: họ và tên, số điện thoại (Zalo), CapCut ID, CapCut UID, ngày sinh, khu vực (Miền Bắc / Miền Trung / Miền Nam), email liên hệ. Không hỏi tên đăng nhập, mật khẩu hay TikTok. Có honeypot chống spam.
- Trước khi gửi phải xem lại toàn bộ thông tin và lưu ý về quyền lợi, rồi bấm xác nhận.
- Số điện thoại lưu về dạng `0xxxxxxxxx`; CapCut UID lưu dạng chữ. Hai thông tin này không được trùng với hồ sơ đang chờ hoặc thành viên hiện có; hồ sơ bị từ chối được gửi lại.
- Hệ thống sinh **mã hồ sơ** dạng `HS-YYMMDD-XXXXXX` để đối chiếu.
- Trạng thái: `PENDING_APPROVAL → APPROVED | REJECTED` (bước "Đang xem xét" đã bỏ 2026-12-26). Không còn "Yêu cầu bổ sung": admin hỏi lại qua Zalo và sửa thẳng trong hồ sơ, có ghi lịch sử.
- Khi duyệt, admin xác nhận tên đăng nhập (gợi ý từ họ tên). Hệ thống tạo tài khoản `member` với mật khẩu tạm hiện **một lần** để admin gửi qua Zalo; thành viên phải đổi mật khẩu ở lần đăng nhập đầu.
- Session hook chặn đăng nhập nếu người dùng có hồ sơ chưa `APPROVED`.

### 9.4 Góp ý

- Trường: họ tên, email/số điện thoại, tiêu đề, loại góp ý, nội dung; đính kèm tùy chọn (ảnh JPG/PNG/WebP, PDF, ZIP ≤ 10 MB).
- Hệ thống sinh **mã góp ý** `PB-YYMMDD-XXXXXX` để đối chiếu.
- Admin xem danh sách, lọc trạng thái/tìm kiếm, xem chi tiết và tệp đính kèm, cập nhật trạng thái `new → received → in_progress → resolved` kèm ghi chú nội bộ.

### 9.6 Quyền & bảo mật

- Quyền mới: `application:manage`, `feedback:manage`, `form:manage` — chỉ `admin`.
- Public action đi qua wrapper riêng, rate limit in-memory theo IP; upload công khai giới hạn tần suất và loại/kích thước tệp.
- Tệp góp ý chỉ người có `feedback:manage` được đọc qua `/api/files/[id]`.
- Cấu hình biểu mẫu lưu trong `settings` key `thongtin_forms`; mọi thay đổi của admin ghi audit và phát realtime.
- Không có route công khai nào khác ngoài `/`, `/thongtin` và API upload/đọc tệp cần thiết.

### 9.7 Tiêu chí xong

1. Người ngoài gửi được hồ sơ; hồ sơ được lưu và admin xem được trong `/admin/applications`.
2. Admin sửa, duyệt hoặc từ chối hồ sơ; duyệt xong có tài khoản và mật khẩu tạm để gửi thành viên.
3. Admin đổi chế độ đang mở, bật/tắt form, sửa nội dung tại `/admin/forms`.
4. Người ngoài gửi được góp ý kèm tệp; admin xem và xử lý được.
5. Không lưu mật khẩu tạm dạng plaintext, không tự tạo tài khoản trước khi duyệt.

## 10. Bổ sung 2026-12-24 — Trang chủ công khai `/` (hướng dẫn đăng ký)

Trang chủ chỉ làm một việc: giới thiệu team trong 1–2 câu rồi hướng dẫn người ngoài **đăng ký làm nhà sáng tạo mẫu CapCut** qua đại lý Quang Phúc.

- Bố cục trải rộng toàn màn hình (khung 1280px), mỗi phần là một dải ngang; điện thoại tự xếp 1 cột. Font Plus Jakarta Sans, chuyển động bằng Motion, lớp nền theo design system §11.
- Video Bước 1 đồng bộ với 6 thẻ thao tác (thẻ đang phát sáng lên, bấm thẻ để tua).
- Thanh trên (kính mờ): logo, menu nhảy tới Mã giới thiệu · Bước 1 · Bước 2 · Hỗ trợ (máy tính), nút **Đăng nhập** (đã đăng nhập thì **Khu vực nội bộ**).
- Phần đầu: tiêu đề + giới thiệu ngắn, nút **Liên hệ Zalo** (`settings.zalo_url`), **Tham gia nhóm Zalo** (`settings.zalo_group_url`) và **Xem cách đăng ký**; nút Zalo nào chưa có link thì ẩn. Cột phải: thẻ **mã giới thiệu** (`settings.referral_code`, nút Chép) và thẻ **Lộ trình đăng ký** 3 mốc. Dưới cùng: 3 ô điểm nổi bật.
- **Bước 1 — Tìm đại lý trên CapCut**: video quay màn hình trong khung điện thoại (`public/landing/huong-dan-tim-dai-ly.mp4`) + 6 thẻ thao tác; từ khóa `qphucs` có nút Chép.
- **Bước 2 — Kiểm tra form đăng ký**: hai thẻ cạnh nhau — Trường hợp A (form đã mở, 7 bước điền) và Trường hợp B (form chưa mở, thanh 3 ngày → mở form, 4 bước nhiệm vụ).
- **Cần hỗ trợ?**: dải liên hệ với 2 nút Zalo. Chân trang: © + liên kết nhanh; nút liên hệ nhanh ở góc giữ nguyên.
- Không có phần kiến thức CapCut, bảng so sánh, hỏi đáp, hiệu ứng quầng sáng/chữ hiện dần.
- **Mã AGC đã bỏ hoàn toàn (2026-12-24)**: không hiển thị, không còn ô cài đặt, không còn key `agc_code`.
- Trang chủ không có nút trỏ sang `/thongtin`; `/thongtin` vẫn hoạt động như mục 9.

## 11. Bổ sung 2026-12-25 — Mẫu CapCut của creator

Creator gửi link mẫu của mình; web đọc số liệu công khai rồi tính **tổng mẫu**, **tổng lượt xuất** và **xếp hạng cả team**. Tổng chỉ gồm mẫu đã gửi, không phải toàn bộ mẫu trên kênh.

**Gửi link** (`/templates`)

- Dán tối đa 20 link mỗi lần, nhận cả đoạn chữ chép từ app CapCut. Nhận `capcut.com/tv2/…`, `capcut.com/t/…` và `capcut.com/…/template-detail/…`.
- Mỗi link báo kết quả riêng: đã thêm · đã có rồi · thiếu `#vqpteam` · sai kênh · không đọc được.
- **Chỉ mẫu có `#vqpteam`** trong tiêu đề hoặc mô tả mới được thêm. Mỗi mẫu tính một lần trong cả team.
- Creator xóa được mẫu của mình khỏi danh sách.

**Xác nhận kênh**

- Mỗi creator có **một** kênh CapCut, lấy từ link hợp lệ đầu tiên. Admin xác nhận một lần; trước đó mẫu ở trạng thái "Chờ xác nhận" và chưa tính vào tổng hay xếp hạng.
- Sau đó mẫu cùng kênh được tính ngay, mẫu của kênh khác bị chặn. Một kênh không thuộc về hai người.
- Admin từ chối hoặc gỡ kênh thì mẫu của kênh đó bị xóa khỏi web, creator gửi lại từ đầu.

**Cập nhật số liệu: chỉ khi bấm nút** (không tự chạy)

- Creator cập nhật mẫu của mình; admin cập nhật cả team, có tiến độ, phải giữ trang mở. Dừng giữa chừng thì lần sau làm tiếp phần còn lại.
- Mẫu bị xóa khỏi CapCut hoặc bỏ `#vqpteam` thì thôi tính, vẫn nằm trong danh sách kèm lý do. Lỗi mạng thì giữ số cũ.
- Chỉ lưu số mới nhất, không có lịch sử theo ngày.

**Ai xem gì**

- Creator: danh sách và tổng của mình. Cả team: bảng xếp hạng theo tổng lượt xuất (tên, ảnh, số mẫu, lượt xuất). Người bị khóa, tạm nghỉ hoặc đã nghỉ không hiện.
- Admin (`/admin/templates`): mẫu của từng người, xác nhận/gỡ kênh, xóa mẫu sai, cập nhật cả team.

## 12. Bổ sung 2026-12-26 — Danh mục, dòng thời gian, quản trị bổ sung

### 12.1 Danh mục do admin quản lý

- Áp dụng cho **Hướng dẫn Edit, Kho tư liệu, Tư liệu quý, Trend**. Mỗi mục có danh sách danh mục riêng.
- Admin: nút **Danh mục** trên trang quản trị của mục đó để thêm, đổi tên, đổi thứ tự (nút lên/xuống) và xóa. Tên 1–40 ký tự, không trùng trong cùng mục (không phân biệt hoa thường), tối đa 30 danh mục mỗi mục.
- Mỗi nội dung thuộc **một** danh mục hoặc **Chưa phân loại**. Admin chọn khi soạn/sửa nội dung, lọc danh sách quản trị theo danh mục.
- Xóa danh mục: nội dung bên trong chuyển về Chưa phân loại, không mất nội dung.
- Member: hàng nút lọc **Tất cả · các danh mục · Chưa phân loại** (danh mục trống và Chưa phân loại không có nội dung thì ẩn).
- Dữ liệu cũ: Ảnh người / Ảnh cảnh và Chính sách / Kiến thức / Hỏi đáp / Khác trở thành danh mục cùng tên.
- Mỗi thao tác danh mục ghi nhật ký hoạt động.

### 12.2 Mới nhất lên đầu và dòng thời gian

- **Trend CapCut** (`/trends`): xếp theo ngày đăng, mới nhất trước. Trend đã ghim nằm ở hàng "Đã ghim" trên cùng. Nhãn "Đang nóng" giữ nguyên. Mặc định hiện **mọi trend đã đăng**; lọc thời gian là ô chọn **Thời gian** (Mọi lúc / Hôm nay / 7 ngày qua), chỉ dùng khi cần (sửa 2026-12-27, trước đây mặc định "Hôm nay" làm trang trống sau 0h). Trang chủ lấy 3 trend nóng nhất.
- **Kho tư liệu** (`/materials`): xếp theo ngày đăng, mới nhất trước; ảnh ghim ở hàng "Đã ghim" trên cùng. Ảnh yêu thích xếp theo lúc bấm tim.
- **Mẫu CapCut** (`/templates`): tab "Mẫu của tôi" xếp theo ngày gửi, mới nhất trước. Tab "Xếp hạng" vẫn xếp theo lượt xuất.
- Ba danh sách trên chia nhóm theo ngày như album ảnh: **Hôm nay · Hôm qua · Thứ Hai, 22/12** (khác năm thì thêm năm). Tiêu đề ngày dính trên đầu khi cuộn. Không có cột thanh thời gian bên phải (bỏ 2026-12-27).

### 12.3 Quản trị bổ sung

- **Sửa trend**: tiêu đề, ảnh bìa (tải ảnh lên thay ảnh nguồn), ghi chú, danh mục.
- **Thêm mẫu hộ thành viên** (`/admin/templates`): chọn thành viên rồi dán link, cùng quy tắc như creator tự gửi (`#vqpteam`, đúng kênh, mỗi mẫu tính một lần). Thành viên chưa có kênh thì kênh lấy từ link hợp lệ đầu tiên và được xác nhận luôn vì do admin thêm.
- **Gửi thông báo cho team** (`/admin/announcements`): tiêu đề (tối đa 120 ký tự), nội dung (tối đa 1000 ký tự), link trong web (không bắt buộc). Gửi tới mọi thành viên đang hoạt động, hiện ở chuông thông báo. Admin xem lịch sử đã gửi.
- **Xóa nhật ký tải** (`/admin/downloads`): xóa từng dòng, xóa các dòng đã chọn, hoặc xóa mọi dòng cũ hơn 7 / 30 / 90 ngày. Có bước xác nhận, ghi nhật ký hoạt động.

## 13. Bổ sung 2026-12-27 — Tải về không rời trang

Mọi nút tải ảnh, video, nhạc, ZIP và tệp đính kèm (Trend, Kho tư liệu, Tải TikTok, Bài viết, quản trị Kho tư liệu) tải tệp ngay trong trang, **không mở trang xem tệp của trình duyệt**:

- Trong lúc tải, nút hiện vòng xoay và không bấm lại được.
- **Điện thoại, ảnh và video:** tải xong mở bảng chia sẻ của máy để người dùng bấm **"Lưu video" / "Lưu hình ảnh"** vào album (iPhone không cho web tự ghi vào app Ảnh). Bảng đóng thì vẫn ở trên web và hiện toast **"Đã lưu video/ảnh vào album"**. Nếu máy chặn vì tải quá lâu sau cú bấm, toast có nút **"Lưu vào album"** để bấm thêm một lần.
- **Máy tính, nhạc, ZIP và tệp khác:** tải ngầm về máy, toast **"Đã tải về máy"**.
- Người dùng hủy bảng chia sẻ thì không báo gì. Lỗi thì toast **"Tải không thành công, thử lại nhé."**

## 14. Bổ sung 2026-12-28 — Quét trend TikTok & Nâng cấp Radar Trend (2027-01-02)

Thay bộ quét TikWM cũ chỉ đọc hashtag chiến dịch (ra 0–3 video mỗi lần). Chủ dự án chốt: **chỉ dùng miễn phí**, **đăng thẳng** video quét tự động.

> Cập nhật 2027-01-02 — nâng cấp toàn diện nguồn quét TikTok ngay trên `/admin/trends` và mở **Gợi ý trend** cho thành viên:

- **Hashtag linh hoạt (quản trị trên web):** mặc định có sẵn 5 tag (`#nhachaymoingay`, `#capcutmaster`, `#capcut`, `#capcutpioneer`, `#pioneertemplate`). Admin bật/tắt, xóa hoặc thêm bất kỳ hashtag nào (web tự tra `challenge_id` qua TikWM); mỗi tag quét 2 trang, giữ video tài khoản **VN** đạt ngưỡng chất lượng, xếp theo **view mỗi giờ kể từ lúc đăng**.
- **Kênh TikTok ưu tiên (`@handle`):** admin thêm/xóa các kênh nguồn uy tín; video của các kênh này gặp trong lượt quét được ưu tiên giữ (không bị loại bởi ngưỡng view tối thiểu hay bộ lọc AI). _(Lưu ý: tầng miễn phí của TikWM khóa trực tiếp endpoint `/api/user/posts` sau Cloudflare nên chưa kéo trực tiếp tường kênh miễn phí.)_
- **Bộ lọc chất lượng:** admin chỉnh số ngày gần nhất (`3 / 7 / 14` ngày, mặc định `7`), lượt xem tối thiểu (`0 / 10.000 / 20.000 / 50.000 / 100.000`, mặc định `20.000`) và số trend tối đa mỗi nguồn (`5 / 8 / 12 / 15`, mặc định `8`).
- **Tự động gom Trend Nhạc (tab Nhạc):** gom các âm thanh (`music_info`) xuất hiện ở từ 2 video VN mới trở lên (hoặc nhiều tác giả khác nhau với âm thanh gốc), chọn tối đa 5 bản nhạc nóng nhất đưa vào tab **Nhạc**; thành viên bấm mở trên TikTok hoặc mở `/download` tải MP3 ngay.
- **Tự quét sáng/tối trên VPS (08:00 & 20:00 giờ VN):** bật/tắt trong `/admin/trends`, vẫn giữ nút **Quét TikTok** thủ công bất cứ lúc nào.
- **AI tự lọc rác & gắn danh mục (0đ, tùy chọn):** khi bật và hệ thống đã có ít nhất 1 khóa Chat AI miễn phí (M12), AI lọc bỏ video bán hàng/tin tức không liên quan edit, tự gán danh mục `trend` phù hợp và viết ghi chú ngắn 1 dòng. Lỗi AI hoặc chưa có khóa thì tự bỏ qua an toàn, không làm hỏng lượt quét.
- **Thành viên "Gợi ý trend" (`/trends`):** mọi thành viên (`trend:read`, tối đa 10 lượt/giờ) bấm **Gợi ý trend**, dán link video TikTok hoặc mẫu CapCut kèm ghi chú ngắn → lưu vào hàng chờ `Chờ duyệt` (`status = "pending"`) và báo chuông cho admin duyệt 1 chạm.
- Mỗi lượt quét có trend mới thì gửi **một** thông báo chung cho member; lịch sử quét ghi riêng từng nguồn (hashtag / gom nhạc).
- **Đã bỏ (2026-12-28):** nguồn Gemini tìm trên Google, tab Hashtag và thẻ trend dạng chữ.

## 15. Bổ sung 2026-12-30 — M12. Trợ lý AI (`/ai`)

Tích hợp thẳng vào Web Quang Phúc Team (mở từ lối tắt Trang chủ, sidebar máy tính và `Ctrl K`; thanh tab dưới trên điện thoại vẫn giữ đúng 5 mục).

> Cập nhật 2027-01-02 (2): **bỏ tab Tạo ảnh**, mọi thứ nằm trong một khung chat. Tạo ảnh ngay dưới prompt trong chat, ảnh mẫu hiện nhỏ trong tin nhắn và được lưu lại, danh sách ảnh nằm ở nút **Ảnh đã tạo**. Đường dẫn `/ai?tab=image` không còn.

- **Chat viết Prompt (0đ):** kết nối nhiều nguồn miễn phí (**Groq → Gemini → OpenRouter `:free`**) tự chuyển dự phòng khi hết lượt hoặc lỗi. Có sẵn các nút gợi ý nhanh theo mảng của team (ảnh nền 9:16 CapCut, chân dung aesthetic, prompt video AI, dịch ý tưởng Việt → Prompt Anh). Khi bot trả về prompt hoàn chỉnh sẽ tách riêng khung prompt có nút **Chép prompt** và **Tạo ảnh**; lưu lịch sử hội thoại theo từng thành viên.
  - **Gửi ảnh mẫu (2027-01-02):** bấm nút ảnh cạnh ô chat, chọn **tối đa 6 ảnh** mỗi tin (JPG/PNG/WebP). 1–3 ảnh: đi Groq như thường; 4–6 ảnh: gửi thẳng Gemini (cần khóa Gemini), Gemini lỗi thì thử OpenRouter. Trợ lý tả ngắn ảnh (chủ thể, bố cục, góc máy, ánh sáng, màu, phong cách) rồi viết prompt để tạo ảnh **giống ảnh mẫu**; có thể kèm lời dặn (ví dụ "đổi thành mèo"). Ảnh mẫu hiện nhỏ trong tin nhắn đã gửi và **được lưu** trên ổ đĩa VPS cùng hạn giữ như ảnh AI (hết hạn thì tin nhắn còn chữ, mất ảnh); xóa cuộc chat thì xóa luôn ảnh mẫu. Khi bấm **Tạo ảnh**, ảnh đầu tiên của tin có ảnh mẫu gần nhất tự được dùng làm ảnh mẫu để vẽ (công cụ vẽ chỉ nhận 1 ảnh mẫu).
- **Tạo ảnh AI ngay trong chat (0đ mặc định + công tắc nâng cấp):**
  - Bấm **Tạo ảnh** dưới khung prompt → hiện hàng chọn khung hình → chọn là vẽ; ảnh hiện ngay dưới prompt đó (bấm để xem lớn, lưu về máy, xóa). Nút **Ảnh đã tạo** cạnh nút Lịch sử mở danh sách mọi ảnh của mình.
  - Mặc định dùng **Cloudflare Workers AI (`FLUX.2 [klein] 4B`)** miễn phí khoảng 90 ảnh/ngày cho cả team; chọn được tỉ lệ **9:16** (mặc định chuẩn CapCut), **1:1**, **16:9** và dùng ảnh mẫu của cuộc chat. Model này lỗi thì tự chuyển sang `FLUX.1 [schnell]` rồi cắt về đúng tỉ lệ.
  - Có công tắc **Nâng cấp Gemini Image** trong `/admin/settings` để bật khi team cần tạo ảnh có chữ tiếng Việt chuẩn. Chế độ này **mất phí** (khoảng 0,034 USD/ảnh), mặc định tắt.
  - Trong `/admin/settings` có nút **Lưu và kiểm tra**: gọi thử từng nguồn bằng khóa vừa lưu và báo rõ chạy được, khóa sai hay hết lượt.
  - Hạn mức tạo ảnh mỗi thành viên / ngày (mặc định `5` ảnh/ngày, admin chỉnh được trong Cài đặt hoặc đặt `0` để mở không giới hạn; riêng admin không bị giới hạn).
  - Ảnh AI lưu trên ổ đĩa VPS (không lưu vào Neon DB) và tự dọn ảnh cũ quá hạn (mặc định `14` ngày, chỉnh được `7/14/30` ngày). Thành viên lưu ảnh trực tiếp vào album điện thoại qua `useSaveFile`.
- **Cài đặt (`/admin/settings`):** admin nhập/xóa API key (chỉ lưu ở server, không hiển thị lại, không ghi vào audit log), chọn công cụ tạo ảnh và chỉnh hạn mức.

## 16. Bổ sung 2027-01-02 — M13. Hệ thống & dữ liệu (`/admin/system`, chỉ admin)

Lý do: web từng sập vì hết lưu lượng Neon mà không ai biết trước.

- **Dữ liệu lưu ở đâu:** từng loại dữ liệu nằm ở nơi nào, bao nhiêu file, bao nhiêu dung lượng, đã có bản sao chưa.
- **Dung lượng:** đã dùng và còn lại của database, lưu lượng Neon, ổ đĩa và RAM của VPS.
- **Dịch vụ và ngày hết hạn:** tên miền và Windows của VPS lấy tự động; VPS và dịch vụ khác do admin nhập tay (thêm, sửa, xóa). Mục chưa nhập ngày hiện cảnh báo.
- **Mức cảnh báo:** vàng khi còn dưới 30 ngày hoặc đã dùng từ 80%; đỏ khi còn dưới 7 ngày hoặc đã dùng từ 95%.
- Số nào không lấy được thì ghi rõ "Không lấy được", không đoán.
- **Báo trước (mỗi ngày 8:00):** web tự kiểm tra, có mục sắp hết hạn (mốc 30, 7, 1 ngày và khi đã hết hạn), sắp đầy, tên miền bị khóa hoặc bản sao quá 14 ngày thì báo vào chuông của admin và gửi email (khi đã cấu hình email). Mỗi mốc chỉ báo một lần.
- **Sao lưu hằng tuần:** máy của chủ dự án tự chép về `D:\qpteam-backup`: chữ và cài đặt (giữ 4 bản gần nhất), ảnh và file mới. Web xóa thì bản sao vẫn còn.
- **Dọn trend cũ (`/admin/trends`, quyền `trend:approve`):** trend quá 30 ngày bị xóa cả video lẫn dữ liệu; giữ trend đã ghim hoặc có thành viên lưu. Admin xem số lượng trước, bấm dọn tay hoặc bật tự dọn mỗi ngày (mặc định **tắt**).
