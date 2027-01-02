# 04 — Kiến trúc & Database

> Cập nhật: 2026-12-11 · Trạng thái: v1.1 (thêm Thư viện nội dung: Hướng dẫn Edit, Kho tư liệu, Mẹo hay & xử lý lỗi, Báo lỗi)

## 1. Sơ đồ tổng

```
 Điện thoại / Máy tính (PWA)
          │  HTTPS
          ▼
 ┌───────────────────────────── Next.js app ─────────────────────────────┐
 │  Trang (Server Components)   Server Actions   /api/events (SSE)        │
 │  /api/upload   /api/downloads/*   /api/files/*                         │
 └───────┬───────────────────────────┬───────────────────────┬──────────┘
         │ Drizzle                   │ event-bus (bộ nhớ)    │ lib/storage
         ▼                           ▼                       ▼
   PostgreSQL  ◄──────────────  (sự kiện realtime)     Ổ đĩa local / R2
          ▲
          │ Drizzle
          │
   Admin bấm "Quét TikTok" (Server Action, không worker nền)
          │
          ▼
  Nguồn ngoài: TikTok VN (video gắn đủ hashtag Pioneer Template), nhạc thêm thủ công, nhà cung cấp tải không logo
```

## 2. Môi trường chạy

|            | Local (bây giờ)                         | Deploy (sau) — vẫn free                                  |
| ---------- | --------------------------------------- | -------------------------------------------------------- |
| Web        | `pnpm dev -- -p 3001` → localhost:3001  | VPS Windows + Cloudflare (docs/06-deploy.md mục 0)       |
| Worker     | **Không dùng** — timer nội bộ trong web | Timer nội bộ gọi `/api/cron/daily` và `/api/cron/trends` |
| PostgreSQL | **Neon remote** qua `DB_URL`            | Neon (free)                                              |
| Lưu file   | Thư mục `./storage`                     | Cloudflare R2 (10GB free) — chưa xong                    |

> Quét trend TikTok chạy qua nút **"Quét TikTok"** hoặc tự động theo lịch 08:00 & 20:00 (giờ VN) nhờ bộ hẹn giờ ngay trong tiến trình web (`src/lib/daily-timer.ts`, không cần cron ngoài hay worker riêng). Sau khi trend có `video_url` được đăng, web tải video về VPS trong `after()` của chính request đó (mục 3.1.1). "Quét CapCut" chỉ xếp lệnh cho trạm quét trên máy của team (mục 3.1.1).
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
4. Tính **điểm nóng** = tốc độ tăng view/lượt dùng trong 24h giữa 2 lần chụp, có trọng số độ mới. Hai lần chụp cách nhau dưới 1 giờ thì giữ điểm cũ (bấm quét/đẩy liên tiếp không làm điểm về 0).
5. Trend mới từ nguồn tự động (bộ quét TikTok, `capcut-app`) → `published` ngay (cập nhật 2026-12-28, 01-scope mục 14). Admin thêm thủ công vẫn chọn đăng ngay hoặc để `pending`.
6. Ghi kết quả vào `trend_runs` (thành công/lỗi, số lượng) → admin thấy nguồn nào đang hỏng.

Nguồn dữ liệu dự kiến (miễn phí trước):

| Loại          | Nguồn                                                                                                                                     | Ghi chú                                                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Edit CapCut   | Hashtag động lưu ở `settings.tiktok_trend_config` (mặc định 5 tag VN) qua TikWM (`challenge/info`, `challenge/search`, `challenge/posts`) | VN, lọc theo `maxAgeDays` + `minViews` + danh sách kênh ưu tiên (`watchlistAuthors`); xếp theo view/giờ; top N mỗi hashtag |
| Trend Nhạc    | Gom nhóm `music_info` từ toàn bộ video VN mới trong cùng lượt quét (nguồn `tiktok-vn-sounds`)                                             | Giữ âm thanh xuất hiện ≥ 2 video (âm thanh gốc cần ≥ 2 tác giả); URL dạng video gốc kèm `?sound=<musicId>` để tải MP3 được |
| AI lọc & tag  | `src/lib/ai-trend-classifier.ts` gọi chung lớp Chat AI miễn phí (`src/lib/ai-chat.ts`) khi `aiFilterEnabled = true`                       | Chỉ chạy cho trend **mới** chưa có trong DB; lọc rác bán hàng/tin tức, gán `category_id` và gợi ý ngắn; lỗi thì bỏ qua     |
| Gợi ý member  | `suggestTrendAction` (`trend:read`, tối đa 10 lượt/giờ) nhận link TikTok (oEmbed) hoặc mẫu CapCut (`capcut-page.ts`)                      | Lưu `status = "pending"`, `source = "member_suggest"`, báo chuông cho admin                                                |
| Mẫu CapCut    | Tool quét app CapCut (ngoài web) đẩy vào `POST /api/trends/ingest`                                                                        | Nguồn `capcut-app`, đăng thẳng; xem mục 3.1.1                                                                              |
| Dự phòng      | Admin dán link thủ công                                                                                                                   | Luôn hoạt động                                                                                                             |
| Trả phí (sau) | Apify / RapidAPI                                                                                                                          | Chỉ thêm 1 file adapter                                                                                                    |

### 3.1.1 Nguồn đẩy vào: Mẫu CapCut từ app (2026-12-26)

Khác các nguồn TikTok (web tự đi lấy), nguồn này do **tool bên ngoài đẩy vào**: `capcut_app_scan.py` lướt tab Mẫu của app CapCut trên BlueStacks, lấy `templateId` qua link chia sẻ rồi đọc số liệu trên `capcut.com/template-detail/{id}`.

- `POST /api/trends/ingest` — header `Authorization: Bearer <TREND_INGEST_TOKEN>`; thiếu biến môi trường thì route trả 404 (tắt hẳn). So khóa bằng so sánh thời gian hằng.
- Thân: `{ source: "capcut-app", items: [{ templateId, title, author, coverUrl, useCount, viewCount, postedAt }] }`, tối đa 100 mục, kiểm bằng Zod. URL lưu dạng chuẩn `https://www.capcut.com/template-detail/{templateId}` (khóa không trùng).
- Đi chung đường upsert + `trend_snapshots` + `trend_runs` với bộ quét. Mẫu mới vào thẳng `published`; mẫu đã có chỉ cập nhật số liệu, trạng thái giữ nguyên (admin ẩn rồi thì vẫn ẩn).
- Điểm nóng lần đầu (chưa có ảnh chụp trước): tính theo lượt dùng/giờ kể từ ngày đăng mẫu (`postedAt`); các lần sau tính như mục 3.1.
- Video (có tiếng) cho mọi thẻ Edit CapCut — **lưu trên ổ VPS** (cập nhật 2026-12-26). Lý do: link gốc hết hạn sau vài ngày, và khoảng một nửa video xem trước của CapCut là **HEVC (H.265)**, nhiều trình duyệt chỉ phát được tiếng còn hình đứng yên.
  - Nguồn: mẫu CapCut đọc lại trang mẫu lấy `templateDetail.videoUrl` (chỉ `https` trên `capcutvod.com`/`capcut.com`); video TikTok hỏi provider tải TikTok (mục 3.2), chỉ host media đã cho phép (`isAllowedMediaUrl`). Mỗi lần chuyển hướng đều kiểm lại host.
  - Khi trend Edit CapCut chuyển sang `published` (admin duyệt, thêm tay có đăng ngay, hoặc ingest `capcut-app`), request đó gọi `after()` để chạy hàng đợi tải video. Hàng đợi một tiến trình, **từng video một**, mỗi lượt tối đa 20 trend chưa có video, mỗi trend thử tối đa 3 lần, cách nhau ít nhất 10 phút.
  - Tải file (tối đa 60 MB) vào `storage/tmp`, đọc codec bằng `ffmpeg -i`. H.264 → chỉ đóng gói lại (`-c copy -movflags +faststart`); codec khác → đổi sang H.264 (`libx264 -preset veryfast -crf 26 -maxrate 2000k -pix_fmt yuv420p`, AAC 128k, `+faststart`, 1 luồng để web không chậm). Kết quả ghi vào `storage/trend/{trendId}.mp4` (ghi file tạm rồi đổi tên), lưu `trend_items.video_key`.
  - `GET /api/trends/{id}/video` (cần đăng nhập, quyền `trend:read`, trend đã đăng): có `video_key` → phát file trên VPS, hỗ trợ `Range` (tua, phát dần); chưa có → chuyển hướng 302 tới link gốc như cũ (nhớ 1 giờ) và đẩy trend vào hàng đợi. `?download=1` trả `Content-Disposition: attachment` tên `<tiêu đề>.mp4`, ưu tiên file trên VPS.
  - **Ảnh bìa (2027-01-02):** link ảnh bìa của TikTok/CapCut hết hạn sau vài ngày, nên web giữ bản riêng ở `storage/cache/trend/<id>.webp` (rộng 480 px) và phát qua `GET /api/trends/{id}/cover` (cùng điều kiện quyền như video). Lấy từ link gốc nếu host được phép, hỏng thì cắt 1 khung hình từ video đã lưu bằng ffmpeg. Xóa trend thì xóa cả video lẫn ảnh bìa.
  - Xóa trend thì xóa luôn file video. Trend bị ẩn (`rejected`) vẫn giữ file để đăng lại không phải tải lại.
  - Đường dẫn ffmpeg lấy từ biến `FFMPEG_PATH` (mặc định `ffmpeg` trong PATH). Thiếu ffmpeg → không tải được, thẻ vẫn phát link gốc.
  - Thẻ chỉ có nút phát khi video đã lưu xong (`videoReady`); chưa xong thì hiện nhãn "Đang chuẩn bị video" và mở danh sách sẽ đẩy hàng đợi chạy; thử 3 lần vẫn lỗi thì thẻ hiện nhãn mở trang gốc (TikTok/CapCut) thay nút phát. Lưu xong một video phát realtime `trend.updated` để thẻ tự hiện nút phát. Bản sao tải xong mà ghi DB lỗi thì lần sau nhận lại file có sẵn, không tải lại.
  - Chuyển hướng 302 tới link gốc gửi `Cache-Control: no-store` (không được nhớ), trình phát gọi `…/video?f=1`.
  - Trình duyệt chỉ nạp video khi member bấm phát (`preload="none"`).
  - **Trình phát trên thẻ (2027-01-02):** điện thoại chỉ giữ được ít video cùng lúc, nên trang chỉ giữ **3 video bấm gần nhất**; video cũ hơn bị gỡ nguồn (`removeAttribute("src")` + `load()`) và hiện lại ảnh bìa, rời trang cũng gỡ. Lỗi phát, hoặc 10 giây không nhận thêm dữ liệu, thì tự nạp lại tối đa 2 lần (chờ 1 giây rồi 3 giây) từ đúng giây đang xem, kèm `&r=<mốc>` để không dùng lại bản hỏng trong bộ nhớ trình duyệt; vẫn hỏng thì gỡ nguồn và báo lỗi để lần bấm sau nạp mới. Bấm thêm khi khung hình đầu chưa hiện thì bỏ qua.
- Mã đọc trang mẫu CapCut dùng chung với M11 nằm ở `src/lib/capcut*.ts` (trước ở `features/templates`).
- **Trạm quét & nút Quét CapCut** (2026-12-26): web (VPS) không gọi được vào máy chạy BlueStacks, nên máy đó **tự hỏi** web (pull), không mở cổng nào.
  - `POST /api/trends/agent/poll` (cùng khóa Bearer `TREND_INGEST_TOKEN`, 404 khi chưa đặt): trạm gửi `{ bluestacks, capcut, busy }` mỗi ~5 giây; web trả `{ job: { id, limit } | null }`. Lệnh đang chờ được giao đúng một lần rồi chuyển `running`.
  - `POST /api/trends/agent/jobs/{id}`: trạm báo `{ ok, message, created }` khi quét xong hoặc lỗi.
  - Server Action `requestCapcutScanAction` (quyền `trend:approve`): trạm im quá 20 giây → báo "Trạm quét chưa bật"; BlueStacks chưa mở → báo; đang có lượt quét → báo; còn lại xếp lệnh `limit = 10`. Lệnh không được nhận sau 60 giây, hoặc chạy quá 10 phút, tự chuyển lỗi. Trạm báo đã rảnh (`busy = false`) mà lệnh vẫn đang chạy quá 15 giây thì nghĩa là kết quả bị mất (thường do máy quét mất mạng): web báo lỗi ngay, không chờ hết giờ.
  - Trạng thái trạm và lệnh giữ **trong bộ nhớ** của tiến trình web (một tiến trình, không cần bảng mới): web khởi động lại thì mất lệnh đang dở, trạm báo lại sau ~5 giây. Kết quả quét vẫn ghi `trend_runs` qua ingest.
  - Trạm (`D:\Tool CapCut\capcut_agent.py`): kiểm BlueStacks bằng `adb devices`, CapCut bằng `pidof`; chưa mở CapCut thì `monkey` mở app; quét bằng `capcut_app_scan.py --limit 10 --push`. Mất mạng khi đẩy kết quả thì thử lại tối đa 3 lần; kết quả chưa báo được về web thì giữ lại và gửi lại ở các lượt hỏi sau (vẫn báo `busy`). Nhật ký trạm ghi thêm vào `capcut_agent.log`.
- Provider tải TikTok dùng chung với M5 nằm ở `src/lib/tiktok-provider.ts` (trước ở `features/downloader/provider.ts`).

### 3.2 Tải TikTok & Instagram (provider — đổi nguồn không sửa giao diện)

**TikTok:**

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

- `TIKTOK_PROVIDER=free` (mặc định) → **ưu tiên gọi thẳng TikTok** (lần redirect link ngắn `vt`/`vm.tiktok.com` trong phạm vi `*.tiktok.com`, đọc `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">` → `webapp.video-detail` lấy `playAddr`/`bitrateInfo` H.264 không logo, `music.playUrl`, `imagePost.images`, giữ `Set-Cookie` phiên để stream từ CDN TikTok); nếu TikTok trả về trang chống bot (`SlardarWAF`) hoặc không đọc được thì **tự động dự phòng qua TikWM**. `=paid` → API trả phí sau này.
- Server **đứng giữa** tải file (gửi kèm `Cookie`/`Referer` phù hợp theo nguồn đã phân giải) và trả về cho điện thoại (người dùng không thấy nguồn, đặt được tên file đẹp, ghi log). Bộ tải video trend về VPS (`src/features/trends/video.ts`) cũng dùng chung lớp này.
- Mỗi chặng chuyển hướng của media đều được kiểm tra lại allowlist host (chống SSRF); ảnh slideshow giới hạn số ảnh và tổng dung lượng trước khi tạo ZIP.
- Cache kết quả phân giải 10 phút theo link → bấm lại không tốn lượt.

**Instagram (cập nhật 2026-12-28):**

- Module riêng `src/lib/instagram-link.ts` (chuẩn hóa link bài đăng `/p/`, `/reel/`, `/reels/`, `/tv/`, `/share/` và allowlist CDN `*.cdninstagram.com`, `*.fbcdn.net`) và `src/lib/instagram-provider.ts` (phân giải bài đăng công khai sang danh sách ảnh và/hoặc video MP4 kèm ảnh bìa, thời lượng).
- Thứ tự phân giải miễn phí:
  1. Nếu admin đã cấu hình cookie `instagram_session_id` trong `settings`: ưu tiên API web/mobile của Instagram (`video_versions` + `image_versions2`) có gửi `Cookie: sessionid=…`.
  2. Trang nhúng `/p/{shortcode}/embed/captioned/` (`contextJSON` → `gql_data.shortcode_media` chứa cả `video_url` MP4 lẫn toàn bộ ảnh/video trong `edge_sidecar_to_children`), tiếp đến trang SSR crawler (`xig_polaris_media` có `video_versions` và `carousel_media`), GraphQL công khai và HTML/OpenGraph làm dự phòng.
- Link `/share/...` được theo dõi chuyển hướng thủ công (chỉ cho phép host Instagram qua HTTPS) để lấy mã bài đăng chuẩn.
- Ảnh bìa và ảnh xem trước đi qua `GET /api/downloads/preview` (`kind=image|video|cover`, cần đăng nhập + `download:use`, không ghi log tải) để tránh header `Cross-Origin-Resource-Policy` của Meta CDN chặn `<img>` trên trình duyệt và không lộ URL CDN gốc.
- Tải video MP4, tải từng ảnh và đóng gói ZIP dùng chung `/api/downloads/file` (streaming trực tiếp, kiểm tra allowlist CDN ở mọi bước chuyển hướng) và ghi nhật ký vào bảng `downloads` (`kind = "video"` hoặc `"image"`). Cookie `instagram_session_id` chỉ đọc ở server, không trả plaintext về client và không ghi vào audit log.
- ⚠️ Rủi ro: vi phạm điều khoản TikTok/Instagram, nguồn free có thể chậm/hỏng hoặc bị giới hạn IP. Chỉ dùng nội bộ, có log.

### 3.3 Realtime

`emit(type, payload)` → `src/lib/event-bus.ts` (trong bộ nhớ) → route `/api/events` đẩy qua SSE → client TanStack Query làm mới đúng dữ liệu.

Đổi ngày 2027-01-02: trước đây mỗi tab giữ một kết nối Postgres để `LISTEN`. Neon tự ngủ sau 5 phút làm mất `LISTEN` mà web không hay, nên realtime ngừng chạy âm thầm. Web chỉ có 1 tiến trình nên phát thẳng trong bộ nhớ. Giới hạn 10 stream mỗi người, 500 toàn web; vượt giới hạn trả 429.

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
- **Kho tư liệu** (`materials`): Admin chọn ảnh → client xử lý canvas về 1080×1920 với chế độ `crop` hoặc `fit` và vị trí cắt `crop_position` (0–100). Upload **cả ảnh gốc lẫn ảnh đã xử lý**; lưu cả hai `file_id`. Member chỉ tải tư liệu của mục `published`. **Tải nét (2027-01-02):** nút tải gọi `/api/materials/[id]/download`, server cắt khung 9:16 từ **ảnh gốc** theo `crop_position` ở độ phân giải gốc (tối đa 2160×3840), JPEG chất lượng 95, lưu một bản đệm trên ổ VPS (`cache/img/<material id>-hd-<vị trí>.jpg`) để chỉ đọc ảnh gốc từ database một lần; ảnh gốc nhỏ hơn 1080×1920, mục `fit` cũ hoặc ảnh gốc không đọc được thì trả ảnh đã xử lý. Ảnh xem trên web vẫn dùng ảnh đã xử lý. Vì vậy **ảnh gốc là dữ liệu đang dùng, không được xóa**. Không kéo giãn ảnh. Từ v2: upload mới luôn dùng crop phủ đầy 9:16 (bỏ fit cho upload mới; ảnh cũ fit vẫn hiển thị); không giới hạn số ảnh mỗi lượt, mỗi ảnh tối đa 30 MB. Member không nhận `title`/`description`; tên tải về là `tu-lieu-9x16-<8 ký tự id>.jpg`. Yêu thích lưu bảng `saved_materials` (`user_id`, `material_id`, `created_at`, khóa `(user_id, material_id)`), mẫu như `saved_trends`.
- **Tải nhanh admin**: mỗi thẻ có link tải ảnh bản nét; nút tải gọi `/api/materials/archive?ids=…` để đóng ZIP các ảnh đã chọn (bản tải nét như trên), hoặc 100 ảnh đầu của bộ lọc (tối đa 100 ảnh, 150 MB mỗi lần) bằng `fflate`.
- **Tư liệu quý** (`articles`, trước đây "Mẹo hay & xử lý lỗi"): bài viết dạng text có định dạng nhẹ (`##`, `###`, `-`, `1.`, `>`, `**đậm**`, `` `mã` ``), ảnh bìa, media/tài liệu đính kèm (`article_attachments`), nguồn tham khảo, `content_updated_at` do admin đặt, trạng thái như trên.
  - Ảnh/video trong bài: một dòng riêng `![chú thích](<fileId>)` trong `body`. Chỉ hiện khi `fileId` là tệp đính kèm (ảnh hoặc video) của chính bài đó, nên quyền đọc tệp (`/api/files/[id]`, cho phép tệp đính kèm của bài đã đăng) không đổi. Video phát qua Range request sẵn có. Danh sách đánh số bị ngắt bởi ảnh/video vẫn đếm tiếp theo số đã viết (`2.` hiện là 2).
- **Báo lỗi** (`content_reports`): member gửi từ trang chi tiết (`target_type`, `target_id`, `target_href` snapshot); admin đánh dấu `resolved` kèm ghi chú. Không gửi thông báo đẩy trong MVP.
- **Tìm kiếm**: một Server Action tìm song song 2 bảng nội dung (`guides`, `articles`) và trả nhóm kết quả cho ô tìm kiếm toàn cục.
- **Quyền tệp** (`/api/files/[id]`): mở rộng cho thumbnail/video guide đã đăng, ảnh processed của material đã đăng, cover/attachment của article đã đăng; `?download=1` trả `Content-Disposition: attachment` với tên gốc.
- **Upload**: route `/api/upload` cho phép người có một trong các quyền `guide:write`, `material:write`, `article:write`; purpose vẫn là `image | video | document` (avatar giữ riêng). Tệp trên 25 MB gửi từng phần qua `/api/upload/part`, cùng quyền.

### 3.6 Cổng thông tin công khai `/thongtin`

- Route public có form duy nhất: form đăng ký thành viên hoặc góp ý theo cấu hình `settings.thongtin_forms`.
- Public action đi qua `lib/public-action.ts`: rate limit theo IP (`lib/rate-limit.ts`), trả `Result<T>`, không dùng session. Không thu mật khẩu; **không tạo user/account** ở bước đăng ký.
- Duyệt hồ sơ: server tạo user + tài khoản `credential` với mật khẩu tạm (chỉ lưu hash, trả plaintext một lần), đặt `must_change_password`; chép CapCut UID, ngày sinh, khu vực sang `users`. `member_applications.user_id` liên kết user sau duyệt; session hook từ chối đăng nhập nếu còn hồ sơ chưa `APPROVED`.
- Góp ý sinh mã `PB-…`; tệp đính kèm upload qua `POST /api/feedback/upload` (ảnh/PDF/ZIP ≤ 10 MB, giới hạn tần suất), admin đọc qua `/api/files/[id]` khi có `feedback:manage`.
- Mọi thay đổi trạng thái/ghi chú ghi audit, phát realtime `application.updated`/`feedback.updated`; lưu cấu hình phát `form.updated`.

### 3.7 Giao việc & duyệt video — đã bỏ (2026-12-25)

Không còn bảng `video_tasks`, route `/tasks`, `/admin/tasks`, quyền `task:*` hay sự kiện realtime `task.updated`.

### 3.8 Mẫu CapCut của creator (2026-12-25)

- Đọc trang công khai `https://www.capcut.com/template-detail/{id}`, lấy `loaderData.$.templateDetail` trong `<script id="__MODERN_ROUTER_DATA__">`: tiêu đề, mô tả, `usageAmount`, `likeAmount`, `author.secUid`, ảnh bìa. Trang trả 404 nghĩa là mẫu không còn.
- Link ngắn (`/tv2/…`, `/t/…`) chỉ được mở khi creator tự dán, để lấy ra ID mẫu; không dò link.
- `author.secUid` là mã tác giả cố định, dùng để gắn kênh với thành viên. CapCut không công khai CapCut ID/UID trên trang mẫu nên admin phải xác nhận kênh một lần.
- Cập nhật theo lô 6 mẫu mỗi lần gọi, trang đang mở gọi lặp đến khi hết. Mẫu vừa thử trong 15 phút (creator) hoặc 60 phút (cả team) được bỏ qua, nhờ vậy dừng giữa chừng vẫn làm tiếp được. Không cron, không worker.
- Tổng và xếp hạng tính trực tiếp từ bảng mẫu; phát realtime `template.updated`.

### 3.9 Trợ lý AI — Chat viết Prompt & Tạo ảnh AI (2026-12-30)

- Không thêm thư viện ngoài: mọi nhà cung cấp AI gọi thẳng bằng `fetch` REST từ server (`src/lib/ai-chat.ts`, `src/lib/ai-image.ts`).
- **Chat viết prompt (`src/lib/ai-chat.ts`):** nhận tối đa 14 tin nhắn gần nhất (cắt bớt còn khoảng 9.000 ký tự để không vượt hạn mức mỗi phút) kèm system prompt chuẩn cho team CapCut, yêu cầu bot bọc prompt hoàn chỉnh trong khối ` ```prompt ... ``` ` để tách nút **Sao chép** và **Tạo ảnh ngay**. Thứ tự dự phòng (đối chiếu tài liệu 2027-01-02): **Groq** (`openai/gpt-oss-120b` → `openai/gpt-oss-20b` → `qwen/qwen3.8-27b`) → **Gemini** (`gemini-3.5-flash-lite` → `gemini-3.8-flash` qua Interactions API, hội thoại gửi dạng `steps`, `store: false`) → **OpenRouter** (`openrouter/free`). Model bị khai tử (`400`/`404`) thì thử model kế; khóa sai (`401`/`403`) thì bỏ qua cả nguồn. Giới hạn tốc độ 20 tin/phút/người qua `lib/rate-limit.ts`.
- **Chat kèm ảnh mẫu (2027-01-02):** `sendChatSchema.images` (1–6 ảnh JPEG/PNG/WebP; máy thu nhỏ còn cạnh dài 1024 px, từ 4 ảnh còn 768 px; tổng base64 ≤ 3,5 MB; `serverActions.bodySizeLimit = 4mb` trong `next.config.ts`). Tin có > 3 ảnh bỏ qua Groq (qwen3.8 nhận tối đa 3 ảnh) và đi Gemini → OpenRouter. Server kiểm tra và chuẩn hóa ảnh bằng `sharp` (JPEG, cạnh dài ≤ 1024 px), lưu `ai-images/...` trên ổ VPS, ghi `ai_messages.image_keys` (mảng), xem qua `/api/ai/messages/[id]/image?i=<thứ tự>` (chủ cuộc chat hoặc admin). Ảnh chỉ gửi cho AI ở lượt có ảnh; các lượt sau AI chỉ thấy ghi chú có ảnh mẫu. Dọn theo hạn giữ ảnh AI và khi xóa cuộc chat. Tạo ảnh gửi `messageId` của tin trả lời; server tự lấy ảnh đầu tiên của tin có ảnh mẫu gần nhất trước tin đó làm ảnh tham chiếu. Groq chỉ dùng model đọc được ảnh `qwen/qwen3.8-27b` (`image_url` dạng data URL), Gemini thêm `{ type: "image", data, mime_type }` vào `content` của lượt cuối, OpenRouter `openrouter/free` tự chọn model đọc ảnh. System prompt có quy tắc tả ảnh mẫu rồi viết prompt tái tạo.
- **Tạo ảnh AI (`src/lib/ai-image.ts`):**
  - Mặc định `cloudflare`: gọi Cloudflare Workers AI `@cf/black-forest-labs/flux-2-klein-4b` dạng `multipart/form-data` (`768×1344` cho `9:16`, `1024×1024` cho `1:1`, `1344×768` cho `16:9`; ảnh mẫu thu nhỏ dưới 512 px gửi ở `input_image_0`). Lỗi không phải do khóa hoặc hết lượt thì chuyển sang `flux-1-schnell` (chỉ nhận `prompt`, `steps`) và cắt ảnh về đúng tỉ lệ bằng `sharp`.
  - Nâng cấp `gemini`: gọi Gemini Interactions API (`gemini-nano-banana-2.1` → `gemini-3.1-flash-image`, `response_format: { type: "image", aspect_ratio, image_size: "1K" }`), hỗ trợ gửi kèm 1 ảnh tham chiếu (≤ 4 MB).
  - Mỗi thành viên chỉ chạy 1 lượt tạo ảnh tại một thời điểm (khóa in-memory) và bị kiểm tra hạn mức ngày theo giờ `Asia/Ho_Chi_Minh` (`ai_daily_image_limit`; admin không bị giới hạn).
- **Lưu trữ ảnh AI trên ổ đĩa VPS:** ghi thẳng vào `storage/ai-images/<yyyy>/<mm>/<uuid>.<ext>` (tuyệt đối không ghi vào `file_blobs` của Neon để tránh đầy 512 MB Free tier). Tự dọn file quá `ai_image_retention_days` (mặc định 14 ngày) theo kiểu lazy tối đa 6 giờ/lần khi có lượt tạo mới.
- **Đọc ảnh AI (`GET /api/ai/images/[id]`):** bắt buộc đăng nhập + `ai:use` + đúng chủ ảnh (hoặc `admin`), hỗ trợ `?download=1` với tên file UTF-8.
- **Kiểm tra khóa (`testAiProviderAction`, quyền `system:settings`):** gọi thật từng nguồn bằng khóa đã lưu (chat 1 câu ngắn, ảnh 512×512) và trả về câu báo tiếng Việt; không trả khóa về client.
  - Cloudflare (2027-01-02): Account ID phải đúng 32 ký tự `0-9a-f`; dán nhầm token (bắt đầu `cf…_`) vào ô này thì web báo ngay, không lưu. Cloudflare từ chối token (401/403) thì web hỏi thêm `GET /user/tokens/verify` (token `cfat_` dùng `/accounts/{id}/tokens/verify`) để báo đúng lý do: token sai/hết hạn/bị tắt, hay token còn hiệu lực nhưng thiếu quyền Workers AI hoặc thuộc tài khoản khác với Account ID.
- **Cấu hình (`settings`):** lưu `ai_groq_api_key`, `ai_gemini_api_key`, `ai_openrouter_api_key`, `ai_cf_account_id`, `ai_cf_api_token`, `ai_image_provider`, `ai_daily_image_limit`, `ai_image_retention_days`. Các khóa bí mật không trả plaintext về client và không ghi vào audit log.

### 3.10 Hệ thống & dữ liệu (`/admin/system`, 2027-01-02)

- Quyền `system:settings`. Code ở `src/features/system/`, không thêm thư viện.
- **Tên miền:** đọc RDAP công khai của Verisign. **Windows:** `GracePeriodRemaining` qua PowerShell (chỉ khi chạy trên Windows). **Ổ đĩa/RAM:** `fs.statfs` và `os`. **Database:** `pg_database_size`. **Lưu lượng Neon:** API Neon (`data_transfer_bytes`) khi có `NEON_API_KEY` và `NEON_PROJECT_ID`.
- Kết quả từ nguồn ngoài giữ trong bộ nhớ 6 giờ (Neon 15 phút). Nguồn nào lỗi thì riêng mục đó hiện "Không lấy được", trang vẫn chạy.
- **Việc chạy mỗi ngày & quét trend định kỳ:** `src/instrumentation.ts` hẹn giờ trong chính tiến trình web (`src/lib/daily-timer.ts`), gọi `POST /api/cron/daily` lúc 08:00 (giờ VN) và `POST /api/cron/trends` lúc 08:00 & 20:00 (giờ VN) bằng mã ngẫu nhiên tạo lúc khởi động; người ngoài gọi nhận 404. Việc hằng ngày chỉ chạy 1 lần/ngày (`settings.system_daily_day`); quét trend định kỳ chỉ chạy khi `tiktok_trend_config.autoScanEnabled = true` và mỗi khung giờ chỉ chạy 1 lần (`settings.tiktok_trend_last_slot`), kể cả khi web khởi động lại. Cảnh báo đã gửi lưu ở `settings.system_alerts_sent`.
- **Dọn trend:** `src/features/trends/cleanup.ts`, chạy theo `settings.trend_auto_cleanup`. Nguồn TikTok chỉ lấy video trong 7 ngày nên trend đã xóa không bị thêm lại.
- **Sao lưu:** `scripts/backup/weekly.ts` chạy trên máy chủ dự án. Không tải lại ảnh đã có, vì mỗi lần tải cả database tốn khoảng 0,8 GB trong 5 GB lưu lượng Neon mỗi tháng.
- Dịch vụ nhập tay lưu ở `service_records`. Lần sao lưu gần nhất lưu ở `settings.backup_status` (`{ at, databaseBytes, fileCount, ok, message }`).

## 4. Database (bản v1)

```
users ──< tiktok_channels
  │
  ├──< saved_items (trend)
  ├──< downloads
  ├──< notifications
  ├──  capcut_channels ──< capcut_templates
  └──< audit_logs

trend_items ──< trend_snapshots
trend_runs
settings

guides ── files (thumbnail / video)
materials ── files (ảnh gốc / ảnh đã xử lý)
articles ──< article_attachments ── files
users ──< content_reports

users ──< member_applications ──< member_application_events
files ──< feedback_submissions
```

| Bảng                                  | Cột chính                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **users**                             | id, username (unique), name, avatar_file_id, phone, contact_email, facebook_url, capcut_id, capcut_uid (unique), birth_date, region, role (`admin\|member`), status (`active\|paused\|left`), joined_at, must_change_password, must_complete_profile, banned, admin_note, last_seen_at, deleted_at                                                                                     |
| _(sessions, accounts, verifications)_ | Bảng của Better Auth — sinh tự động                                                                                                                                                                                                                                                                                                                                                    |
| **tiktok_channels**                   | id, user_id, username, url, is_primary, display_name, avatar_url, bio, is_verified, follower_count, following_count, like_count, video_count, profile_synced_at                                                                                                                                                                                                                        |
| **files**                             | id, kind (`image\|video\|document`), mime, size_bytes, storage_key, width, height, duration_sec, thumbnail_key, uploaded_by                                                                                                                                                                                                                                                            |
| **trend_items**                       | id, type (`capcut_edit\|sound`), source, url (unique), title, video_url, cover_url, cover_file_id, author, sound_name, view_count, use_count, heat_score, status (`pending\|published\|rejected`), is_pinned, category_id, first_seen_at, published_at, video_key, video_attempts, video_attempted_at. `video_url` = video TikTok/mẫu CapCut để tải về VPS (null = thẻ không có video) |
| **trend_snapshots**                   | id, trend_id, view_count, use_count, captured_at                                                                                                                                                                                                                                                                                                                                       |
| **trend_runs**                        | id, source, started_at, finished_at, ok, found_count, new_count, error                                                                                                                                                                                                                                                                                                                 |
| **saved_items**                       | user_id, item_type (`trend`) , item_id, created_at                                                                                                                                                                                                                                                                                                                                     |
| **downloads**                         | id, user_id, source_url, kind, title, author, status (`ok\|failed`), error, created_at                                                                                                                                                                                                                                                                                                 |
| **notifications**                     | id, user_id, type, title, link, read_at                                                                                                                                                                                                                                                                                                                                                |
| **audit_logs**                        | id, actor_id, action, target_type, target_id, meta jsonb, created_at                                                                                                                                                                                                                                                                                                                   |
| **service_records**                   | id, name, purpose, expires_at (date, null = chưa nhập), renew_url, note, timestamps                                                                                                                                                                                                                                                                                                    |
| **settings**                          | key, value jsonb (vd: `contact_url`, `download_daily_limit`)                                                                                                                                                                                                                                                                                                                           |
| **content_categories**                | id, scope (`guide\|material\|article\|trend`), name (unique theo scope, không phân biệt hoa thường), sort_order, timestamps. `category_id` ở guides/materials/articles/trend_items trỏ về đây, xóa danh mục thì `set null` (Chưa phân loại)                                                                                                                                            |
| **guides**                            | id, title, description, thumbnail_file_id, video_kind (`upload\|embed`), video_file_id, video_embed_url, status (`draft\|published\|hidden`), is_pinned, category_id, author_id, published_at, deleted_at, timestamps                                                                                                                                                                  |
| **materials**                         | id, title, description, original_file_id, processed_file_id, category_id, fit_mode (`crop\|fit`), crop_position (0–100), original_width, original_height, processed_width (1080), processed_height (1920), status, is_pinned, source_key (unique, nullable), uploaded_by, published_at, deleted_at, timestamps                                                                         |
| **articles**                          | id, slug (unique), title, summary, body, category_id, cover_file_id, source, content_updated_at, status, is_pinned, author_id, published_at, deleted_at, timestamps                                                                                                                                                                                                                    |
| **article_attachments**               | id, article_id, file_id, label, position                                                                                                                                                                                                                                                                                                                                               |
| **content_reports**                   | id, user_id, target_type (`guide\|material\|article\|other`), target_id, target_title, target_href, message, status (`open\|resolved`), resolution_note, resolved_by, resolved_at, timestamps                                                                                                                                                                                          |
| **member_applications**               | id, code (unique), user_id (sau duyệt), full_name, phone, contact_email, capcut_id, capcut_uid, birth_date, region (`north\|central\|south`), status (`PENDING_APPROVAL\|APPROVED\|REJECTED`), admin_message (lý do từ chối), internal_note, reviewed_by, reviewed_at, submitted_at, timestamps                                                                                        |
| **member_application_events**         | id, application_id, from_status, to_status, message, actor_id, created_at                                                                                                                                                                                                                                                                                                              |
| **feedback_submissions**              | id, code (unique), full_name, contact, title, category (`bug\|suggestion\|complaint\|support\|other`), content, attachment_id, status (`new\|received\|in_progress\|resolved`), admin_note, handled_by, handled_at, timestamps                                                                                                                                                         |
| **capcut_channels**                   | id, user_id (unique, cascade), sec_uid (unique), name, avatar_url, confirmed_at (null = chờ xác nhận), confirmed_by, timestamps                                                                                                                                                                                                                                                        |
| **capcut_templates**                  | id, channel_id (cascade), template_id (unique), title, cover_url, usage_count, like_count, status (`ok\|missing_tag\|unavailable`), published_at, synced_at, sync_attempted_at, timestamps                                                                                                                                                                                             |
| **ai_conversations**                  | id, user_id (cascade), title, timestamps                                                                                                                                                                                                                                                                                                                                               |
| **ai_messages**                       | id, conversation_id (cascade), role (`user\|assistant`), content, suggested_prompt, provider, image_keys (mảng ảnh mẫu trên ổ VPS, tối đa 6, null khi không có/hết hạn), created_at                                                                                                                                                                                                    |
| **ai_generations**                    | id, user_id (cascade), conversation_id (set null), message_id (tin trả lời chứa prompt, set null), prompt, aspect_ratio (`9:16\|1:1\|16:9`), provider (`cloudflare\|gemini`), storage_key (ổ đĩa VPS), mime, status (`ok\|failed`), error, created_at                                                                                                                                  |

## 5. Bản đồ màn hình

**Member (mobile, bottom nav)**

| Tab       | Màn hình                                                                                                                                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trang chủ | Lời chào · Lối tắt Hướng dẫn, Tư liệu, Mẹo, Trend, Tải TikTok, Mẫu CapCut · Trend nóng hôm nay (3)                                                                                                                         |
| Trend     | Tab: Edit CapCut · Nhạc · Đã lưu · Thời gian (Mọi lúc/Hôm nay/7 ngày) · Thẻ video (phát, Tải video)                                                                                                                        |
| Tải       | Tab TikTok · Instagram (`?tab=instagram`) · Ô dán link (tự đọc clipboard, nút X xóa link) · Tải xuống (xem trước) · Nút Tải video / Tải ảnh (kèm ảnh nhỏ) / Tải MP3 · Lịch sử của tôi (theo từng tab) · Còn X lượt hôm nay |
| Tôi       | Hồ sơ, kênh TikTok, đổi mật khẩu, thiết bị & phiên đăng nhập, bài đã lưu                                                                                                                                                   |

> Bottom nav giữ đúng 5 tab. Mục Việc của tôi đã bỏ (2026-12-25).

**Cổng công khai — bổ sung 2026-12-11, cập nhật 2026-12-24**

| Mục         | Màn hình / Route                                                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/`         | Giới thiệu 1–2 câu · Nút Liên hệ Zalo + Tham gia nhóm Zalo · Mã giới thiệu (Chép) · Bước 1 có video tìm đại lý · Bước 2 trường hợp A/B · Không cần đăng nhập |
| `/thongtin` | Hero + form đăng ký **hoặc** góp ý theo cấu hình · Liên hệ ban quản trị · Không cần đăng nhập                                                                |

> **Mẫu CapCut** (`/templates`) mở từ lối tắt Trang chủ, mục trong Tôi và sidebar: ô dán link · tổng mẫu, tổng lượt xuất · danh sách mẫu của tôi · bảng xếp hạng.
> **Trợ lý AI** (`/ai`) mở từ lối tắt Trang chủ, sidebar và `Ctrl K`: tab Chat viết Prompt (lịch sử hội thoại, gợi ý nhanh, nút chép & tạo ảnh ngay) · tab Tạo ảnh AI (chọn tỉ lệ 9:16 / 1:1 / 16:9, ảnh mẫu khi bật Gemini Image, lưu vào album, lịch sử ảnh & lượt còn lại).

**Thư viện Creator (member) — bổ sung 2026-12-11**

| Mục               | Màn hình / Route                                                                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hướng dẫn Edit    | `/guides` danh sách + tìm kiếm · `/guides/[id]` phát video, toàn màn hình, mở link ngoài, báo lỗi                                                              |
| Kho tư liệu       | `/materials` lưới ảnh 9:16 (không tên, không tìm kiếm theo tên) · `/materials/[id]` xem ảnh, lưu/tải ảnh, tim, báo lỗi · `/materials/yeu-thich` mục ảnh đã tim |
| Tư liệu quý       | `/articles` danh sách + tìm kiếm + lọc danh mục (Kiến thức cơ bản · Mẹo hay & xử lý lỗi · …) · `/articles/[slug]` đọc bài, media, tải tài liệu, báo lỗi        |
| Tìm kiếm toàn cục | `/search` gộp kết quả hướng dẫn, bài viết · hộp thoại Ctrl K gợi ý nhanh                                                                                       |

> Sidebar desktop có thêm nhóm **Thư viện** (3 mục trên, kèm **Trend xu hướng** trỏ `/trends`). Mobile vào qua khối lối tắt **Thư viện Creator** ở trang chủ, tìm kiếm toàn cục, hoặc liên kết từ nội dung.

**Admin — không gian quản trị tách riêng (`/admin/**`, desktop ưu tiên, vẫn dùng được trên mobile)**

> Admin shell riêng: sidebar/top bar quản trị, menu mobile bằng `Sheet`, không có thanh tab thành viên. Nav thành viên và tìm kiếm thành viên không hiển thị mục quản trị; trang `Tôi` có mục **Quản trị** (chỉ owner/admin thấy), admin quay lại app qua link **Về trang thành viên**. `member:manage` là điều kiện vào toàn bộ khu vực này.

| Mục            | Màn hình                                                                                                                                                                            |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tổng quan      | Số thành viên · Đang online · Trend chờ duyệt · Lượt tải hôm nay · Hoạt động gần đây (realtime)                                                                                     |
| Thành viên     | Bảng danh sách + lọc Tất cả / Đang hoạt động (chưa khóa) / Đã khóa · Tạo tài khoản · Tạo nhanh từ danh sách · Chi tiết: hồ sơ, kênh, lịch sử tải                                    |
| Trend          | Hàng chờ duyệt (vuốt/duyệt nhanh) · Đã đăng · Thêm thủ công · Sửa trend · Xóa trend · Danh mục · Tình trạng nguồn quét                                                              |
| ~~Giao việc~~  | Đã bỏ 2026-12-25                                                                                                                                                                    |
| Mẫu CapCut     | Tổng cả team · Kênh chờ xác nhận · Danh sách theo creator, xem/xóa mẫu, gỡ kênh · Thêm mẫu hộ thành viên · Cập nhật số liệu cả team có tiến độ                                      |
| Nhật ký        | Audit log · Log tải (xóa dòng, dọn dòng cũ)                                                                                                                                         |
| Cài đặt        | Giới hạn tải, lịch quét, quản lý admin                                                                                                                                              |
| Hệ thống       | Dữ liệu lưu ở đâu · Dung lượng đã dùng/còn lại · Dịch vụ và ngày hết hạn (thêm, sửa, xóa) · Lần sao lưu gần nhất                                                                    |
| Hồ sơ đăng ký  | Danh sách/tìm kiếm + lọc Tất cả / Chờ duyệt / Đã duyệt / Từ chối · Chi tiết hồ sơ, lịch sử xử lý · Sửa thông tin, duyệt (tạo tài khoản, hiện mật khẩu tạm), từ chối, ghi chú nội bộ |
| Góp ý          | Danh sách/lọc/tìm kiếm · Chi tiết, tệp đính kèm · Cập nhật trạng thái + ghi chú nội bộ                                                                                              |
| Biểu mẫu       | Chọn chế độ đang mở · Bật/tắt form · Sửa lời giới thiệu/thông báo · Danh sách nhóm/bộ phận · Trường không bắt buộc                                                                  |
| Hướng dẫn Edit | Danh sách + trạng thái · Soạn video upload/nhúng, thumbnail, xem trước, nháp/đăng/ẩn, ghim, xóa                                                                                     |
| Kho tư liệu    | Upload nhiều ảnh, xử lý Crop/Fit 9:16 + vị trí cắt, xem trước, nháp/đăng/ẩn, ghim, xóa, tải nhanh từng ảnh/ZIP                                                                      |
| Kiến thức      | Danh sách · Soạn bài có định dạng, media/tài liệu, nguồn, ngày cập nhật, nháp/đăng/ẩn, ghim, xóa                                                                                    |
| Báo lỗi        | Danh sách báo lỗi, lọc mở/đã xử lý, xem người gửi + nội dung, đánh dấu đã xử lý kèm ghi chú                                                                                         |
| Thông báo      | Gửi thông báo vào chuông của mọi thành viên đang hoạt động (tiêu đề, nội dung, link trong web) · Lịch sử đã gửi (lấy từ audit log `announcement.sent`)                              |

## 6. Vận hành & bảo mật

- `GET /api/health` trả `{ ok, checks: { database, storage } }`; `200` khi DB OK, `503` khi lỗi. Dùng cho uptime monitor. Kết quả "database OK" nhớ 1 giờ, kết quả lỗi không nhớ.
- **Giờ chạy của Neon Free:** 100 CU-giờ/tháng, tức khoảng 400 giờ database thức (máy 0,25 CU). Mỗi câu truy vấn giữ database thức thêm 5 phút. Hết giờ thì web ngừng tới kỳ sau. Vì vậy không để việc gì gọi database đều đặn dưới 10 phút khi không có người dùng.
- Header bảo mật đặt trong `next.config.ts`: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`; HSTS chỉ bật ở production.
- Proxy chỉ chặn điều hướng trang; request Server Action thiếu phiên vẫn đi qua để `lib/action.ts` trả `UNAUTHENTICATED`, tránh lỗi "unexpected response" do bị redirect sang HTML `/login`.
- **Bản ảnh nhỏ (`src/lib/image-variants.ts`):** `/api/files/[id]?w=160|480|1080` trả bản WebP thu nhỏ, lưu ở `storage/cache/img/<id>-<w>.webp`. Lần đầu đọc ảnh gốc một lần rồi tạo đủ 3 cỡ, tối đa 2 ảnh cùng lúc; mất thư mục `cache` thì web tự tạo lại. Danh sách dùng 480, avatar 160, trang chi tiết 1080; nút tải luôn lấy ảnh gốc. Ảnh AI có bản `?w=480` ở `storage/cache/ai/`.
- Quyền đọc tệp tra bằng một câu truy vấn (`src/lib/file-access.ts`), kết quả "được đọc" nhớ 60 giây. Tệp góp ý chỉ người có `feedback:manage` hoặc quyền ghi nội dung đọc được.
- File trong `/api/files/[id]` được cache `private, max-age=604800` và trả `ETag`; trình duyệt nhận `304` khi file không đổi. Member chỉ đọc được file của nội dung đã đăng (hoặc avatar); editor có quyền ghi nội dung đọc được mọi file. Tệp đính kèm góp ý chỉ đọc được khi có `feedback:manage`.
- Route public chỉ có `/` (trang hướng dẫn tĩnh, không có form) và `/thongtin`; form đăng ký/góp ý và upload công khai áp dụng rate limit theo IP. Hồ sơ chỉ tạo tài khoản sau khi admin duyệt.
- Upload yêu cầu `Content-Length` hợp lệ và kiểm tra dung lượng thật trước khi ghi; route từ chối request thiếu kích thước để tránh đệm body không giới hạn.
- Trang lỗi: `src/app/error.tsx` (có nút thử lại) và `src/app/not-found.tsx` (404).
- `src/lib/tiktok-profile.ts` là module dùng chung cho profile và members.
