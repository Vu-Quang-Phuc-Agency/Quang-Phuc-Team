# 04 — Kiến trúc & Database

> Cập nhật: 2026-12-02 · Trạng thái: v1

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
  Nguồn ngoài: TikTok VN (video gắn hashtag CapCut), nhạc thêm thủ công, nhà cung cấp tải không logo
```

## 2. Môi trường chạy

|            | Local (bây giờ)                        | Deploy (sau) — vẫn free               |
| ---------- | -------------------------------------- | ------------------------------------- |
| Web        | `pnpm dev -- -p 3001` → localhost:3001 | Vercel                                |
| Worker     | **Không dùng** — quét thủ công         | Không cron; admin bấm "Quét ngay"     |
| PostgreSQL | **Neon remote** qua `DB_URL`           | Neon (free)                           |
| Lưu file   | Thư mục `./storage`                    | Cloudflare R2 (10GB free) — chưa xong |

> Quét trend chạy trong Server Action khi admin bấm **"Quét ngay"**; không có worker nền, không cron, không xử lý video nền.
> Lưu ý: Node 24 LTS được khuyến nghị cho ổn định.

## 3. Các module kỹ thuật quan trọng

### 3.1 Bộ quét trend (adapter — thay nguồn không sửa code khác)

```ts
interface TrendSource {
  name: string; // "tiktok-vn-capcut", "tiktok-vn-capcut-music"...
  fetch(): Promise<RawTrend[]>; // lấy dữ liệu thô
}
```

Luồng mỗi lần chạy:

1. Gọi từng nguồn đang bật → dữ liệu thô.
2. Chuẩn hóa → upsert vào `trend_items` theo URL (không trùng).
3. Lưu "ảnh chụp" số liệu vào `trend_snapshots` (view, lượt dùng, thời điểm).
4. Tính **điểm nóng** = tốc độ tăng view/lượt dùng trong 24h giữa 2 lần chụp, có trọng số độ mới.
5. Trend vượt ngưỡng → trạng thái `pending` (chờ admin duyệt) hoặc `published` nếu bật tự đăng.
6. Ghi kết quả vào `trend_runs` (thành công/lỗi, số lượng) → admin thấy nguồn nào đang hỏng.

Nguồn dữ liệu dự kiến (miễn phí trước):

| Loại          | Nguồn                                                                                                      | Ghi chú                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Edit CapCut   | TikTok VN hashtag CapCut (`capcutvietnam`, `capcutxuhuong`, `capcutxuhuongtiktok`, `nhaccapcut`) qua TikWM | Lọc `region = VN`, video trong 30 ngày gần nhất; 4 nguồn, top 8 mỗi nguồn |
| Nhạc          | TikTok VN, thêm thủ công                                                                                   | Bộ quét tự động tập trung vào video CapCut                                |
| Dự phòng      | Admin dán link thủ công                                                                                    | Luôn hoạt động                                                            |
| Trả phí (sau) | Apify / RapidAPI                                                                                           | Chỉ thêm 1 file adapter                                                   |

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

### 3.5 Giao việc & duyệt video (giai đoạn 2)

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
```

| Bảng                                  | Cột chính                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **users**                             | id, username (unique), name, avatar_file_id, phone, contact_email, facebook_url, capcut_id, role (`owner\|admin\|member`), status (`active\|paused\|left`), joined_at, must_change_password, must_complete_profile, banned, admin_note, last_seen_at, deleted_at                                                             |
| _(sessions, accounts, verifications)_ | Bảng của Better Auth — sinh tự động                                                                                                                                                                                                                                                                                          |
| **tiktok_channels**                   | id, user_id, username, url, is_primary, display_name, avatar_url, bio, is_verified, follower_count, following_count, like_count, video_count, profile_synced_at                                                                                                                                                              |
| **levels**                            | id, number (1,2,3…), name, description, sort_order                                                                                                                                                                                                                                                                           |
| **skills**                            | id, slug (unique), title, summary, cover_file_id, video_kind (`upload\|embed`), video_file_id, video_embed_url, difficulty (`basic\|intermediate\|advanced`), duration_min, level_id, is_required (bắt buộc trong level), capcut_template_url, tags text[], status (`draft\|published`), author_id, published_at, deleted_at |
| **skill_steps**                       | id, skill_id, order, title, body (markdown), media_file_id                                                                                                                                                                                                                                                                   |
| **skill_attachments**                 | id, skill_id, file_id, label                                                                                                                                                                                                                                                                                                 |
| **files**                             | id, kind (`image\|video\|document`), mime, size_bytes, storage_key, width, height, duration_sec, thumbnail_key, uploaded_by                                                                                                                                                                                                  |
| **learning_progress**                 | user_id + skill_id (khóa chính kép), status (`saved\|completed`), completed_at                                                                                                                                                                                                                                               |
| **trend_items**                       | id, type (`capcut_edit\|sound`), source, url (unique), title, cover_url, author, sound_name, view_count, use_count, heat_score, status (`pending\|published\|rejected`), is_pinned, skill_id, first_seen_at, published_at                                                                                                    |
| **trend_snapshots**                   | id, trend_id, view_count, use_count, captured_at                                                                                                                                                                                                                                                                             |
| **trend_runs**                        | id, source, started_at, finished_at, ok, found_count, new_count, error                                                                                                                                                                                                                                                       |
| **saved_items**                       | user_id, item_type (`skill\|trend`), item_id, created_at                                                                                                                                                                                                                                                                     |
| **downloads**                         | id, user_id, source_url, kind, title, author, status (`ok\|failed`), error, created_at                                                                                                                                                                                                                                       |
| **video_tasks**                       | id, title, brief, assignee_id, assigned_by, trend_id, reference_url, due_at, status (`assigned\|in_progress\|submitted\|approved\|rejected\|cancelled`), submission_url, submission_note, submitted_at, review_note, reviewed_by, reviewed_at                                                                                |
| **notifications**                     | id, user_id, type, title, link, read_at                                                                                                                                                                                                                                                                                      |
| **audit_logs**                        | id, actor_id, action, target_type, target_id, meta jsonb, created_at                                                                                                                                                                                                                                                         |
| **settings**                          | key, value jsonb (vd: `download_daily_limit`, `trend_auto_publish`, `trend_schedule`)                                                                                                                                                                                                                                        |

Quy tắc mở khóa level: member mở được Level N+1 khi đã `completed` tất cả skill `is_required = true` của Level N. Tính khi đọc, không lưu trùng.

## 5. Bản đồ màn hình

**Member (mobile, bottom nav)**

| Tab       | Màn hình                                                                                                                     |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Trang chủ | Lời chào + level + tiến độ · Trend nóng hôm nay (3) · Bài skill mới · Lối tắt "Tải TikTok"                                   |
| Học       | Lộ trình Level 1→3 (thẻ khóa/mở) · Tìm kiếm & lọc tag · Chi tiết bài: video, các bước, tài liệu, nút "Đã học"                |
| Trend     | Tab: Edit CapCut · Nhạc · Đã lưu · Lọc Hôm nay/7 ngày · Chi tiết: video/sound, số liệu, bài "cách làm", nút Tải video TikTok |
| Tải       | Ô dán link (tự đọc clipboard) · Xem trước · Nút Tải video / Tải ảnh / Tải MP3 · Lịch sử của tôi · Còn X lượt hôm nay         |
| Tôi       | Hồ sơ, kênh TikTok, đổi mật khẩu, thiết bị & phiên đăng nhập, bài đã lưu, việc của tôi, (admin) → Quản trị                   |

> **Việc của tôi** (`/viec`) mở từ thẻ trên Trang chủ, mục trong Tôi và thông báo — bottom nav vẫn giữ đúng 5 tab.

**Admin (desktop ưu tiên, vẫn dùng được trên mobile)**

| Mục             | Màn hình                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------- |
| Tổng quan       | Số thành viên · Đang online · Trend chờ duyệt · Lượt tải hôm nay · Hoạt động gần đây (realtime)   |
| Thành viên      | Bảng danh sách + lọc trạng thái · Tạo tài khoản · Chi tiết: hồ sơ, kênh, tiến độ học, lịch sử tải |
| Skill           | Danh sách bài · Trình soạn bài (upload video/ảnh/file, kéo thả sắp bước) · Quản lý Level          |
| Trend           | Hàng chờ duyệt (vuốt/duyệt nhanh) · Đã đăng · Thêm thủ công · Tình trạng nguồn quét               |
| Giao việc       | Tạo việc cho thành viên · Lọc theo trạng thái · Duyệt / yêu cầu sửa video · Hủy việc              |
| Tiến độ học     | Bảng ma trận người × level                                                                        |
| Nhật ký         | Audit log · Log tải                                                                               |
| Cài đặt (owner) | Giới hạn tải, lịch quét, tự đăng trend, quản lý admin                                             |

## 6. Vận hành & bảo mật

- `GET /api/health` trả `{ ok, checks: { database, storage } }`; `200` khi DB OK, `503` khi lỗi. Dùng cho uptime monitor.
- Header bảo mật đặt trong `next.config.ts`: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`; HSTS chỉ bật ở production.
- Proxy chỉ chặn điều hướng trang; request Server Action thiếu phiên vẫn đi qua để `lib/action.ts` trả `UNAUTHENTICATED`, tránh lỗi "unexpected response" do bị redirect sang HTML `/login`.
- File trong `/api/files/[id]` được cache `private, max-age=3600` và trả `ETag`; trình duyệt nhận `304` khi file không đổi. Member chỉ đọc được file của bài đã đăng trong level đã mở (hoặc avatar); editor có `skill:write` đọc được mọi file.
- Upload yêu cầu `Content-Length` hợp lệ và kiểm tra dung lượng thật trước khi ghi; route từ chối request thiếu kích thước để tránh đệm body không giới hạn.
- Trang lỗi: `src/app/error.tsx` (có nút thử lại) và `src/app/not-found.tsx` (404).
- `src/lib/tiktok-profile.ts` là module dùng chung cho profile và members.
