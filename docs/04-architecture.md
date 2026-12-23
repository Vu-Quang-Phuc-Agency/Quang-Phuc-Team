# 04 — Kiến trúc & Database

> Cập nhật: 2026-12-11 · Trạng thái: v1.1 (thêm Thư viện nội dung: Hướng dẫn Edit, Kho tư liệu, Mẹo hay & mẹo xử lý lỗi, Báo lỗi)

## 1. Sơ đồ tổng

```
 Điện thoại / Máy tính (PWA)
          │  HTTPS
          ▼
 ┌───────────────────────────── Next.js app ─────────────────────────────┐
 │  Trang (Server Components)   Server Actions   /api/events (SSE)        │
 │  /api/upload   /api/downloads/*   /api/files/*                         │
 └───────┬───────────────────────────┬───────────────────────┬──────────┘
         │ Drizzle                   │ LISTEN/NOTIFY         │ lib/storage
         ▼                           ▼                       ▼
   PostgreSQL  ◄──────────────  (sự kiện realtime)     Ổ đĩa local / R2
          ▲
          │ Drizzle
          │
   Admin bấm "Quét ngay" (Server Action, không worker nền)
          │
          ▼
  Nguồn ngoài: TikTok VN (video gắn đủ hashtag Pioneer Template), nhạc thêm thủ công, nhà cung cấp tải không logo
```

## 2. Môi trường chạy

|            | Local (bây giờ)                        | Deploy (sau) — vẫn free                            |
| ---------- | -------------------------------------- | -------------------------------------------------- |
| Web        | `pnpm dev -- -p 3001` → localhost:3001 | VPS Windows + Cloudflare (docs/06-deploy.md mục 0) |
| Worker     | **Không dùng** — quét thủ công         | Không cron; admin bấm "Quét ngay"                  |
| PostgreSQL | **Neon remote** qua `DB_URL`           | Neon (free)                                        |
| Lưu file   | Thư mục `./storage`                    | Cloudflare R2 (10GB free) — chưa xong              |

> Quét trend chạy trong Server Action khi admin bấm **"Quét ngay"**; không có worker nền, không cron, không xử lý video nền.
> Lưu ý: Node 24 LTS được khuyến nghị cho ổn định.

## 3. Các module kỹ thuật quan trọng

### 3.1 Bộ quét trend (adapter — thay nguồn không sửa code khác)

```ts
interface TrendSource {
  name: string; // "tiktok-vn-pioneer-template", "tiktok-vn-capcut-pioneer"...
  fetch(): Promise<RawTrend[]>; // lấy dữ liệu thô
}
```

Luồng mỗi lần chạy:

1. Gọi từng nguồn đang bật → dữ liệu thô.
2. Chuẩn hóa → upsert vào `trend_items` theo URL (không trùng).
3. Lưu "ảnh chụp" số liệu vào `trend_snapshots` (view, lượt dùng, thời điểm).
4. Tính **điểm nóng** = tốc độ tăng view/lượt dùng trong 24h giữa 2 lần chụp, có trọng số độ mới.
5. Mọi trend mới từ nguồn tự động → trạng thái `pending` (chờ admin duyệt). Không có tự đăng.
6. Ghi kết quả vào `trend_runs` (thành công/lỗi, số lượng) → admin thấy nguồn nào đang hỏng.

Nguồn dữ liệu dự kiến (miễn phí trước):

| Loại          | Nguồn                                                                                                                   | Ghi chú                                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Edit CapCut   | TikTok VN hashtag chiến dịch Pioneer Template (`pioneertemplate`, `capcutpioneer`, `capcutvietnam`, `capcut`) qua TikWM | Bắt buộc đủ cả 3 hashtag `#pioneertemplate #capcut #capcutpioneer`; lọc `region = VN`, 30 ngày; top 8 mỗi nguồn |
| Nhạc          | TikTok VN, thêm thủ công                                                                                                | Bộ quét tự động tập trung vào video CapCut                                                                      |
| Dự phòng      | Admin dán link thủ công                                                                                                 | Luôn hoạt động                                                                                                  |
| Trả phí (sau) | Apify / RapidAPI                                                                                                        | Chỉ thêm 1 file adapter                                                                                         |

### 3.2 Tải TikTok không logo (provider — đổi nguồn bằng biến môi trường)

```ts
interface TiktokProvider {
  resolve(url: string): Promise<{
    kind: "video" | "images";
    author: string;
    caption: string;
    cover: string;
    videoNoWatermark?: string;
    images?: string[];
    audio?: string;
  }>;
}
```

- `TIKTOK_PROVIDER=free` (mặc định) → dịch vụ phân giải miễn phí; `=paid` → API trả phí sau này.
- Server **đứng giữa** tải file và trả về cho điện thoại (người dùng không thấy nguồn, đặt được tên file đẹp, ghi log).
- Mỗi chặng chuyển hướng của media đều được kiểm tra lại allowlist host (chống SSRF); ảnh slideshow giới hạn số ảnh và tổng dung lượng trước khi tạo ZIP.
- Cache kết quả phân giải 1 giờ theo link → bấm lại không tốn lượt.
- ⚠️ Rủi ro: vi phạm điều khoản TikTok, nguồn free có thể chậm/hỏng. Chỉ dùng nội bộ, có giới hạn lượt, có log.

### 3.3 Realtime

`emit(type, payload)` → `pg_notify('events', json)` → route `/api/events` đang `LISTEN` đẩy qua SSE → client TanStack Query làm mới đúng dữ liệu. Worker cũng phát được sự kiện (vd: `trend.detected`) vì đi qua Postgres.

Mỗi SSE stream giữ một kết nối Postgres riêng, nên route giới hạn số stream đồng thời mỗi người và toàn tiến trình; vượt giới hạn trả 429 để không cạn connection pool.

### 3.4 Đồng bộ hồ sơ công khai TikTok

Khi member/admin thêm một kênh TikTok, server gọi trang hồ sơ công khai
`https://www.tiktok.com/@username`, đọc JSON trong
`<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">` và lưu các trường công khai:

- Tên hiển thị, avatar, bio, trạng thái verified
- Follower, following, tổng lượt thích, số video
- `profile_synced_at` để biết lần đồng bộ gần nhất

Nguyên tắc:

- Chỉ đọc dữ liệu công khai, không đăng nhập/không lấy dữ liệu riêng tư.
- Lỗi TikTok **không chặn** việc thêm kênh; kênh vẫn được lưu với metadata rỗng.
- Có nút làm mới thủ công cho từng kênh; không tự đồng bộ định kỳ.
- Không lưu lịch sử video/view từng video (giai đoạn 2).

### 3.5 Thư viện nội dung Creator (MVP 2026-12-11)

- **Hướng dẫn Edit** (`guides`): video upload hoặc nhúng YouTube/TikTok, thumbnail, mô tả; trạng thái `draft | published | hidden`; ghim, xóa mềm. Member chỉ thấy `published`.
- **Kho tư liệu** (`materials`): Admin chọn ảnh → client xử lý canvas về 1080×1920 với chế độ `crop` hoặc `fit` và vị trí cắt `crop_position` (0–100). Upload **cả ảnh gốc lẫn ảnh đã xử lý**; lưu cả hai `file_id`. Member chỉ tải ảnh đã xử lý của mục `published`. Không kéo giãn ảnh. Từ v2: upload mới luôn dùng crop phủ đầy 9:16 (bỏ fit cho upload mới; ảnh cũ fit vẫn hiển thị); không giới hạn số ảnh mỗi lượt, mỗi ảnh tối đa 30 MB. Member không nhận `title`/`description`; tên tải về là `tu-lieu-9x16-<8 ký tự id>.jpg`. Yêu thích lưu bảng `saved_materials` (`user_id`, `material_id`, `created_at`, khóa `(user_id, material_id)`), mẫu như `saved_trends`.
- **Đồng bộ Pinterest**: owner/admin lưu một link Pinterest công khai (board, trang cá nhân hoặc link rút gọn `pin.it`) trong `settings`; server follow redirect, đọc board qua BoardFeedResource hoặc profile qua UserPinsResource (fallback RSS/HTML), trả tối đa 1.000 ảnh gần nhất. Client tải từng ảnh qua proxy `/api/pinterest/image` (allow-list `i.pinimg.com`), xử lý canvas 9:16, upload ảnh gốc + processed rồi tạo material theo lô 10. `materials.source_key` unique giúp bỏ qua ảnh đã nhập; xóa mềm material sẽ giải phóng `source_key`. Mỗi lượt nhập tối đa 200 ảnh mới, các lượt sau lấy tiếp phần còn lại.
- **Tải nhanh admin**: mỗi thẻ có link tải ảnh processed; nút “Tải tất cả” gọi `/api/materials/archive?ids=…` để đóng ZIP (tối đa 100 ảnh, 150 MB) bằng `fflate`.
- **Mẹo hay & mẹo xử lý lỗi** (`articles`): bài viết dạng text có định dạng nhẹ (`##`, `###`, `-`, `1.`, `>`, `**đậm**`, `` `mã` ``), ảnh bìa, media/tài liệu đính kèm (`article_attachments`), nguồn tham khảo, `content_updated_at` do admin đặt, trạng thái như trên.
- **Báo lỗi** (`content_reports`): member gửi từ trang chi tiết (`target_type`, `target_id`, `target_href` snapshot); admin đánh dấu `resolved` kèm ghi chú. Không gửi thông báo đẩy trong MVP.
- **Tìm kiếm**: một Server Action tìm song song 4 bảng nội dung (`skills`, `guides`, `materials`, `articles`) và trả nhóm kết quả cho ô tìm kiếm toàn cục.
- **Quyền tệp** (`/api/files/[id]`): mở rộng cho thumbnail/video guide đã đăng, ảnh processed của material đã đăng, cover/attachment của article đã đăng; `?download=1` trả `Content-Disposition: attachment` với tên gốc.
- **Upload**: route `/api/upload` cho phép người có một trong các quyền `skill:write`, `guide:write`, `material:write`, `article:write`; purpose vẫn là `image | video | document` (avatar giữ riêng).

### 3.6 Cổng thông tin công khai `/thongtin`

- Route public duy nhất: form đăng ký thành viên hoặc góp ý theo cấu hình `settings.thongtin_forms`; tra cứu hồ sơ luôn khả dụng.
- Public action đi qua `lib/public-action.ts`: rate limit theo IP (`lib/rate-limit.ts`), trả `Result<T>`, không dùng session. Mật khẩu ứng viên được hash qua `auth.$context.password`; **không tạo user/account** ở bước đăng ký.
- Duyệt hồ sơ: admin dùng `auth.$context.internalAdapter.createUser` + `createAccount` với `providerId: "credential"` và `password` là hash có sẵn. `member_applications.user_id` liên kết user sau duyệt; session hook từ chối đăng nhập nếu còn hồ sơ chưa `APPROVED`.
- Tra cứu dùng mã `HS-…` + mật khẩu; khi `NEED_MORE_INFO` chỉ cập nhật các trường trong `requested_fields`, sau đó chuyển `UNDER_REVIEW`.
- Góp ý sinh mã `PB-…`; tệp đính kèm upload qua `POST /api/feedback/upload` (ảnh/PDF/ZIP ≤ 10 MB, giới hạn tần suất), admin đọc qua `/api/files/[id]` khi có `feedback:manage`.
- Mọi thay đổi trạng thái/ghi chú ghi audit, phát realtime `application.updated`/`feedback.updated`; lưu cấu hình phát `form.updated`.

### 3.7 Giao việc & duyệt video (giai đoạn 2)

- Admin giao một việc cho một thành viên: tiêu đề, mô tả, deadline, link tham khảo, gắn trend tuỳ chọn. Bảng `video_tasks`.
- Trạng thái: `assigned → in_progress → submitted → approved | rejected`; admin có thể `cancelled` trước khi duyệt. Bị `rejected` thì thành viên sửa và gửi lại.
- Thành viên chỉ thấy và thao tác trên việc của mình; admin có `task:review` để duyệt/yêu cầu sửa, `task:manage` để giao/sửa/hủy.
- Mỗi chuyển trạng thái ghi audit, phát realtime `task.updated` và gửi thông báo trong app cho người liên quan.

## 4. Database (bản v1)

```
users ──< tiktok_channels
  │
  ├──< learning_progress >── skills ──< skill_steps
  │                           │  └──< skill_attachments ── files
  │                           └── levels
  ├──< saved_items (skill | trend)
  ├──< downloads
  ├──< notifications
  ├──< video_tasks (assignee / người giao)
  └──< audit_logs

trend_items ──< trend_snapshots
     ├── skill_id (gắn bài "cách làm", tuỳ chọn)
     └──< video_tasks (việc tham chiếu trend, tuỳ chọn)
trend_runs
settings

guides ── files (thumbnail / video)
materials ── files (ảnh gốc / ảnh đã xử lý)
articles ──< article_attachments ── files
users ──< content_reports

users ──< member_applications ──< member_application_events
files ──< feedback_submissions
```

| Bảng                                  | Cột chính                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **users**                             | id, username (unique), name, avatar_file_id, phone, contact_email, facebook_url, capcut_id, role (`owner\|admin\|member`), status (`active\|paused\|left`), joined_at, must_change_password, must_complete_profile, banned, admin_note, last_seen_at, deleted_at                                                                                                                                                         |
| _(sessions, accounts, verifications)_ | Bảng của Better Auth — sinh tự động                                                                                                                                                                                                                                                                                                                                                                                      |
| **tiktok_channels**                   | id, user_id, username, url, is_primary, display_name, avatar_url, bio, is_verified, follower_count, following_count, like_count, video_count, profile_synced_at                                                                                                                                                                                                                                                          |
| **levels**                            | id, number (1,2,3…), name, description, sort_order                                                                                                                                                                                                                                                                                                                                                                       |
| **skills**                            | id, slug (unique), title, summary, cover_file_id, video_kind (`upload\|embed`), video_file_id, video_embed_url, difficulty (`basic\|intermediate\|advanced`), duration_min, level_id, is_required (bắt buộc trong level), capcut_template_url, tags text[], status (`draft\|published`), author_id, published_at, deleted_at                                                                                             |
| **skill_steps**                       | id, skill_id, order, title, body (markdown), media_file_id                                                                                                                                                                                                                                                                                                                                                               |
| **skill_attachments**                 | id, skill_id, file_id, label                                                                                                                                                                                                                                                                                                                                                                                             |
| **files**                             | id, kind (`image\|video\|document`), mime, size_bytes, storage_key, width, height, duration_sec, thumbnail_key, uploaded_by                                                                                                                                                                                                                                                                                              |
| **learning_progress**                 | user_id + skill_id (khóa chính kép), status (`saved\|completed`), completed_at                                                                                                                                                                                                                                                                                                                                           |
| **trend_items**                       | id, type (`capcut_edit\|sound`), source, url (unique), title, cover_url, author, sound_name, view_count, use_count, heat_score, status (`pending\|published\|rejected`), is_pinned, skill_id, first_seen_at, published_at                                                                                                                                                                                                |
| **trend_snapshots**                   | id, trend_id, view_count, use_count, captured_at                                                                                                                                                                                                                                                                                                                                                                         |
| **trend_runs**                        | id, source, started_at, finished_at, ok, found_count, new_count, error                                                                                                                                                                                                                                                                                                                                                   |
| **saved_items**                       | user_id, item_type (`skill\|trend`), item_id, created_at                                                                                                                                                                                                                                                                                                                                                                 |
| **downloads**                         | id, user_id, source_url, kind, title, author, status (`ok\|failed`), error, created_at                                                                                                                                                                                                                                                                                                                                   |
| **video_tasks**                       | id, title, brief, assignee_id, assigned_by, trend_id, reference_url, due_at, status (`assigned\|in_progress\|submitted\|approved\|rejected\|cancelled`), submission_url, submission_note, submitted_at, review_note, reviewed_by, reviewed_at                                                                                                                                                                            |
| **notifications**                     | id, user_id, type, title, link, read_at                                                                                                                                                                                                                                                                                                                                                                                  |
| **audit_logs**                        | id, actor_id, action, target_type, target_id, meta jsonb, created_at                                                                                                                                                                                                                                                                                                                                                     |
| **settings**                          | key, value jsonb (vd: `contact_url`, `download_daily_limit`)                                                                                                                                                                                                                                                                                                                                                             |
| **guides**                            | id, title, description, thumbnail_file_id, video_kind (`upload\|embed`), video_file_id, video_embed_url, status (`draft\|published\|hidden`), is_pinned, author_id, published_at, deleted_at, timestamps                                                                                                                                                                                                                 |
| **materials**                         | id, title, description, original_file_id, processed_file_id, category (`person\|scenery`, mặc định `person`), fit_mode (`crop\|fit`), crop_position (0–100), original_width, original_height, processed_width (1080), processed_height (1920), status, is_pinned, source_key (unique, nullable), uploaded_by, published_at, deleted_at, timestamps                                                                       |
| **articles**                          | id, slug (unique), title, summary, body, category (`policy\|knowledge\|faq\|other`), cover_file_id, source, content_updated_at, status, is_pinned, author_id, published_at, deleted_at, timestamps                                                                                                                                                                                                                       |
| **article_attachments**               | id, article_id, file_id, label, position                                                                                                                                                                                                                                                                                                                                                                                 |
| **content_reports**                   | id, user_id, target_type (`guide\|material\|article\|skill\|other`), target_id, target_title, target_href, message, status (`open\|resolved`), resolution_note, resolved_by, resolved_at, timestamps                                                                                                                                                                                                                     |
| **member_applications**               | id, code (unique), user_id (sau duyệt), username (unique), password_hash, full_name, phone, zalo_phone, zalo_name, contact_email, department, skills jsonb, other_skills, capcut_experience, availability, reason, introduction, status (`PENDING_APPROVAL\|UNDER_REVIEW\|NEED_MORE_INFO\|APPROVED\|REJECTED`), admin_message, requested_fields jsonb, internal_note, reviewed_by, reviewed_at, submitted_at, timestamps |
| **member_application_events**         | id, application_id, from_status, to_status, message, actor_id, created_at                                                                                                                                                                                                                                                                                                                                                |
| **feedback_submissions**              | id, code (unique), full_name, contact, title, category (`bug\|suggestion\|complaint\|support\|other`), content, attachment_id, status (`new\|received\|in_progress\|resolved`), admin_note, handled_by, handled_at, timestamps                                                                                                                                                                                           |

Quy tắc mở khóa level: member mở được Level N+1 khi đã `completed` tất cả skill `is_required = true` của Level N. Tính khi đọc, không lưu trùng.

## 5. Bản đồ màn hình

**Member (mobile, bottom nav)**

| Tab       | Màn hình                                                                                                                     |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Trang chủ | Lời chào + level + tiến độ · Trend nóng hôm nay (3) · Bài skill mới · Lối tắt "Tải TikTok"                                   |
| Học       | Lộ trình Level 1→3 (thẻ khóa/mở) · Tìm kiếm & lọc tag · Chi tiết bài: video, các bước, tài liệu, nút "Đã học"                |
| Trend     | Tab: Edit CapCut · Nhạc · Đã lưu · Lọc Hôm nay/7 ngày · Chi tiết: video/sound, số liệu, bài "cách làm", nút Tải video TikTok |
| Tải       | Ô dán link (tự đọc clipboard) · Xem trước · Nút Tải video / Tải ảnh / Tải MP3 · Lịch sử của tôi · Còn X lượt hôm nay         |
| Tôi       | Hồ sơ, kênh TikTok, đổi mật khẩu, thiết bị & phiên đăng nhập, bài đã lưu, việc của tôi                                       |

> **Việc của tôi** (`/tasks`) mở từ thẻ trên Trang chủ, mục trong Tôi và thông báo — bottom nav vẫn giữ đúng 5 tab.

**Cổng công khai — bổ sung 2026-12-11**

| Mục         | Màn hình / Route                                                                                                                 |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `/thongtin` | Hero + form đăng ký **hoặc** góp ý theo cấu hình · Tra cứu hồ sơ bằng mã + mật khẩu · Liên hệ ban quản trị · Không cần đăng nhập |

**Thư viện Creator (member) — bổ sung 2026-12-11**

| Mục                     | Màn hình / Route                                                                                                                                               |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hướng dẫn Edit          | `/guides` danh sách + tìm kiếm · `/guides/[id]` phát video, toàn màn hình, mở link ngoài, báo lỗi                                                              |
| Kho tư liệu             | `/materials` lưới ảnh 9:16 (không tên, không tìm kiếm theo tên) · `/materials/[id]` xem ảnh, lưu/tải ảnh, tim, báo lỗi · `/materials/yeu-thich` mục ảnh đã tim |
| Mẹo hay & mẹo xử lý lỗi | `/articles` danh sách + tìm kiếm + lọc loại · `/articles/[slug]` đọc bài, media, tải tài liệu, báo lỗi                                                         |
| Tìm kiếm toàn cục       | `/search` gộp kết quả bài học, hướng dẫn, tư liệu, bài viết · hộp thoại Ctrl K gợi ý nhanh                                                                     |

> Sidebar desktop có thêm nhóm **Thư viện** (3 mục trên, kèm **Trend TikTok** trỏ `/trends`). Mobile vào qua khối lối tắt **Thư viện Creator** ở trang chủ, tìm kiếm toàn cục, hoặc liên kết từ nội dung.

**Admin — không gian quản trị tách riêng (`/admin/**`, desktop ưu tiên, vẫn dùng được trên mobile)**

> Admin shell riêng: sidebar/top bar quản trị, menu mobile bằng `Sheet`, không có thanh tab thành viên. Nav thành viên và tìm kiếm thành viên không hiển thị mục quản trị; trang `Tôi` có mục **Quản trị** (chỉ owner/admin thấy), admin quay lại app qua link **Về trang thành viên**. `member:manage` là điều kiện vào toàn bộ khu vực này.

| Mục             | Màn hình                                                                                                                                                                                                               |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tổng quan       | Số thành viên · Đang online · Trend chờ duyệt · Lượt tải hôm nay · Hoạt động gần đây (realtime)                                                                                                                        |
| Thành viên      | Bảng danh sách + lọc Tất cả / Đang hoạt động (chưa khóa) / Đã khóa · Tạo tài khoản · Tạo nhanh từ danh sách · Chi tiết: hồ sơ, kênh, tiến độ học, lịch sử tải                                                          |
| Skill           | Danh sách bài · Trình soạn bài (upload video/ảnh/file, kéo thả sắp bước) · Quản lý Level                                                                                                                               |
| Trend           | Hàng chờ duyệt (vuốt/duyệt nhanh) · Đã đăng · Thêm thủ công · Xóa trend · Tình trạng nguồn quét                                                                                                                        |
| Giao việc       | Tạo việc cho thành viên · Lọc theo trạng thái · Duyệt / yêu cầu sửa video · Hủy việc                                                                                                                                   |
| Tiến độ học     | Bảng ma trận người × level                                                                                                                                                                                             |
| Nhật ký         | Audit log · Log tải                                                                                                                                                                                                    |
| Cài đặt (owner) | Giới hạn tải, lịch quét, quản lý admin                                                                                                                                                                                 |
| Hồ sơ đăng ký   | Danh sách/tìm kiếm + lọc Tất cả / Chờ duyệt (gồm cả đang xem xét, cần bổ sung) / Đã duyệt / Từ chối · Chi tiết hồ sơ, lịch sử xử lý · Bắt đầu xem xét, yêu cầu bổ sung, duyệt (tạo tài khoản), từ chối, ghi chú nội bộ |
| Góp ý           | Danh sách/lọc/tìm kiếm · Chi tiết, tệp đính kèm · Cập nhật trạng thái + ghi chú nội bộ                                                                                                                                 |
| Biểu mẫu        | Chọn chế độ đang mở · Bật/tắt form · Sửa lời giới thiệu/thông báo · Danh sách nhóm/bộ phận · Trường không bắt buộc                                                                                                     |
| Hướng dẫn Edit  | Danh sách + trạng thái · Soạn video upload/nhúng, thumbnail, xem trước, nháp/đăng/ẩn, ghim, xóa                                                                                                                        |
| Kho tư liệu     | Upload nhiều ảnh, xử lý Crop/Fit 9:16 + vị trí cắt, xem trước, nháp/đăng/ẩn, ghim, xóa, đồng bộ Pinterest, tải nhanh từng ảnh/ZIP                                                                                      |
| Kiến thức       | Danh sách · Soạn bài có định dạng, media/tài liệu, nguồn, ngày cập nhật, nháp/đăng/ẩn, ghim, xóa                                                                                                                       |
| Báo lỗi         | Danh sách báo lỗi, lọc mở/đã xử lý, xem người gửi + nội dung, đánh dấu đã xử lý kèm ghi chú                                                                                                                            |

## 6. Vận hành & bảo mật

- `GET /api/health` trả `{ ok, checks: { database, storage } }`; `200` khi DB OK, `503` khi lỗi. Dùng cho uptime monitor.
- Header bảo mật đặt trong `next.config.ts`: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`; HSTS chỉ bật ở production.
- Proxy chỉ chặn điều hướng trang; request Server Action thiếu phiên vẫn đi qua để `lib/action.ts` trả `UNAUTHENTICATED`, tránh lỗi "unexpected response" do bị redirect sang HTML `/login`.
- File trong `/api/files/[id]` được cache `private, max-age=3600` và trả `ETag`; trình duyệt nhận `304` khi file không đổi. Member chỉ đọc được file của bài đã đăng trong level đã mở (hoặc avatar); editor có `skill:write` đọc được mọi file. Tệp đính kèm góp ý chỉ đọc được khi có `feedback:manage`.
- `/thongtin` là route public duy nhất; form đăng ký/góp ý và upload công khai áp dụng rate limit theo IP. Hồ sơ chỉ tạo tài khoản sau khi admin duyệt.
- Upload yêu cầu `Content-Length` hợp lệ và kiểm tra dung lượng thật trước khi ghi; route từ chối request thiếu kích thước để tránh đệm body không giới hạn.
- Trang lỗi: `src/app/error.tsx` (có nút thử lại) và `src/app/not-found.tsx` (404).
- `src/lib/tiktok-profile.ts` là module dùng chung cho profile và members.
