# 02 — Design System — 🔒 KHÓA v8 (Xanh dương · chỉ nền tối)

> **v8 (2027-01-02): giao diện điện thoại gọn và nhẹ hơn** — thanh tab gắn liền đáy, tiêu đề trang nhỏ hơn trên điện thoại, lối tắt dạng ô biểu tượng, danh sách dài hiện dần, không làm mờ nền trên thẻ. Xem mục 5, 6, 7.

> **v7 (2026-12-24): ngoại lệ cho trang chủ công khai `/`** — xem mục 11. Các trang khác giữ nguyên quy tắc v6.

> **v6 (2026-12-24): toàn bộ web chỉ dùng nền tối, không còn giao diện sáng và không có nút đổi giao diện.** Các cột "Light" trong bảng dưới đây không còn dùng; giá trị thực tế là cột "Dark" ở mục 1.7.
>
> Cập nhật: 2026-12-24 · Mọi màn hình, component, email, ảnh xuất ra đều phải theo file này.
> Muốn đổi bất kỳ giá trị nào → sửa file này trước (tăng version), rồi mới sửa code.
> Bảng màu v5 đã được chủ dự án khóa: xanh dương `#38BDF8`, xanh dương đậm `#0284C7`, xanh dương nhạt `#E0F2FE` / `#BAE6FD`, đen than `#0B0B0F`, nền trắng hoặc kem xám nhạt.

## 0. Nguyên tắc thiết kế

1. **Dễ hiểu – dễ tìm – dễ dùng – ít thao tác.** Mỗi màn hình có một việc chính, người mới tự dùng được.
2. **Clean SaaS.** Nền sáng, card trắng, viền mảnh, bo vừa, bóng rất nhẹ. Màu thương hiệu chỉ dùng cho hành động chính và trạng thái đang chọn.
3. **Mobile-first.** Thiết kế cho màn 375px trước, rồi mới mở rộng lên desktop.
4. **Nội dung là nhân vật chính.** Video/ảnh nổi bật, giao diện lùi về sau.
5. **Một cách làm cho một việc.** Không tạo biến thể component mới khi đã có sẵn.
6. **Chuyển động có mục đích.** Nhanh, mượt, không rườm rà; tôn trọng “giảm chuyển động”.

## 0.1 Giá trị v5 (ghi đè toàn bộ bảng màu cũ bên dưới)

v5 thay palette cyan cũ bằng bảng màu xanh dương đã khóa. Bo góc, bóng, bề mặt và các quy tắc còn lại của v3 giữ nguyên.

| Token                                       | Light                             | Dark                                          | Dùng cho                                            |
| ------------------------------------------- | --------------------------------- | --------------------------------------------- | --------------------------------------------------- |
| `brand` / `brand-strong`                    | `#38BDF8` / `#0284C7`             | giữ nguyên                                    | Nút chính, tab chọn, tiến độ, nền nhãn đặc          |
| `brand-ink`                                 | `#0B0B0F`                         | `#7DD3FC`                                     | Chữ/link/nhãn nhấn trên nền sáng (đen than)         |
| `brand-tint` / `brand-tint-strong`          | `#E0F2FE` / `#BAE6FD`             | `#0C2A3D` / `#0E3F5C`                         | Nền phụ: mục đang chọn, badge, khối nhấn nhẹ        |
| `bg`                                        | `#F7F7F2`                         | `#0B0B0F`                                     | Nền trang (kem xám nhạt / trắng)                    |
| `ink` / `body` / `muted`                    | `#0B0B0F` / `#3D3D45` / `#6E6E77` | `#F5F5F2` / `#C9C9C4` / `#94949E`             | Tiêu đề / nội dung / chú thích                      |
| `line` / `line-soft`                        | `#E4E4DD` / `#EDEDE7`             | `#2A2A33` / `#212129`                         | Viền card, input, đường kẻ                          |
| `surface` / `surface-2`                     | `#EFEFEA` / `#E4E4DD`             | `#16161C` / `#1E1E26`                         | Nền input, khối xám, skeleton                       |
| `card` / `card-soft` / `card-hover`         | `#FFFFFF` / `#FBFBF7` / `#FFFFFF` | `rgb(22 22 28 / .94)` / `#17171D` / `#1C1C24` | Card, pill, hover                                   |
| `night` / `night-soft`                      | `#0B0B0F` / `#33333B`             | giữ nguyên                                    | Ô icon tối, overlay ảnh, chữ trên nền xanh dương    |
| `success` / `warning` / `danger` (variants) | giữ nguyên                        | giữ nguyên                                    | Chỉ trạng thái chức năng: hoàn thành, chờ, lỗi khóa |

Không còn `accent-blue`, `accent-violet`, `accent-pink`, `violet-tint`, `pink-tint`. Mọi ô icon, badge và nền nhấn khu vực chỉ dùng họ xanh dương (`brand`, `brand-strong`, `brand-tint`, `brand-tint-strong`) hoặc `night`. Các ô icon trong cùng một nhóm lối tắt dùng **cùng một tone** để không lẫn màu; lối tắt trang chủ dùng tone `brand`.

**Bo góc v3:** `xs 8 · sm 10 · md 12 · lg 16 · xl 20 · 2xl 24 · full`. Card dùng `lg` (16), hero dùng `xl` (20), input `sm` (10), nút `full`.

**Bóng v3:** chỉ dùng bóng rất nhẹ. `shadow-card` cho card, `shadow-float` cho lớp nổi, `shadow-overlay` cho sheet/dialog. Nút primary dùng nền `brand` đặc, chữ `night` (đen than), không gradient, không glow.

**Bề mặt:** sidebar và top bar nền trắng (dark: nền `card`), viền `line`. Chỉ bottom sheet, toast và bottom nav dùng kính mờ. Không dùng vệt màu nền trang.

**Top bar desktop:** cao 64px, chứa ô tìm kiếm toàn cục (`Ctrl/⌘ K`), thông báo và avatar. Sidebar thành viên rộng 240px, chỉ gồm nhóm **Cá nhân** và **Thư viện**.

**Admin shell (tách riêng):** route `/admin/**` dùng shell quản trị riêng — sidebar 240px với các nhóm **Tổng quan / Nội dung / Vận hành / Hệ thống**, top bar riêng, tìm kiếm chỉ gợi ý chức năng quản trị và không có thanh tab thành viên. Trên mobile, menu quản trị mở bằng nút hamburger trong `Sheet`; không trộn mục quản trị vào nav của thành viên.

---

## 1. Màu sắc

### 1.1 Màu thương hiệu (khóa v5)

| Token               | Hex       | Dùng cho                                            |
| ------------------- | --------- | --------------------------------------------------- |
| `brand`             | `#38BDF8` | Nút chính, tab đang chọn, thanh tiến độ, viền focus |
| `brand-strong`      | `#0284C7` | Nền nhãn đặc có chữ trắng, trạng thái nhấn/hover    |
| `brand-ink`         | `#0B0B0F` | Chữ/link/nhãn nhấn trên nền sáng (đen than)         |
| `brand-tint`        | `#E0F2FE` | Nền phụ nhạt: banner, mục chọn, badge               |
| `brand-tint-strong` | `#BAE6FD` | Nền phụ đậm hơn: ô icon nhạt, khối nhấn, avatar     |
| `bg`                | `#F7F7F2` | Nền trang: trắng hoặc kem xám nhạt                  |
| `ink`               | `#0B0B0F` | Tiêu đề, chữ chính, chữ trên nền `brand`            |
| `body`              | `#3D3D45` | Chữ nội dung chính                                  |
| `muted`             | `#6E6E77` | Chữ phụ: ngày giờ, chú thích, placeholder           |

### 1.2 Họ xanh dương thay cho bộ 3 màu nhấn

Không còn `accent-blue`, `accent-cyan`, `accent-violet`, `accent-pink`. Mọi khu vực dùng chung họ xanh dương để giữ bảng màu khóa:

| Token               | Hex       | Cách dùng                                        |
| ------------------- | --------- | ------------------------------------------------ |
| `brand`             | `#38BDF8` | Ô icon chính, icon `night`, điểm nhấn            |
| `brand-strong`      | `#0284C7` | Ô icon đậm + icon trắng, nhãn đặc                |
| `brand-tint-strong` | `#BAE6FD` | Ô icon nhạt + icon `ink`                         |
| `night`             | `#0B0B0F` | Ô icon tối + icon trắng (Tải TikTok, Chính sách) |

Ô icon chỉ dùng nền đặc (không gradient giữa nhiều màu). Icon trên `brand`, `brand-tint-strong` dùng `night`/`ink`; icon trên `brand-strong`, `night` dùng trắng.

### 1.3 Màu bổ sung bắt buộc

| Token                                      | Hex                               | Lý do cần                                        |
| ------------------------------------------ | --------------------------------- | ------------------------------------------------ |
| `surface`                                  | `#EFEFEA`                         | Nền input, khối xám, skeleton, segmented control |
| `surface-2`                                | `#E4E4DD`                         | Nền sâu hơn: thanh trượt, vùng chờ               |
| `line`                                     | `#E4E4DD`                         | Viền card, đường kẻ, viền input                  |
| `line-soft`                                | `#EDEDE7`                         | Đường kẻ nhẹ trong danh sách                     |
| `glass`                                    | `rgba(255,255,255,0.78)`          | Nền kính mờ (thanh tab, sidebar, sheet)          |
| `glass-strong`                             | `rgba(255,255,255,0.90)`          | Kính đậm hơn cho thanh điều hướng                |
| `glass-line`                               | `rgba(255,255,255,0.70)`          | Viền sáng của lớp kính                           |
| `scrim`                                    | `rgba(11,11,15,0.42)`             | Lớp phủ tối phía sau bottom sheet / dialog       |
| `success` / `success-tint` / `success-ink` | `#12B76A` / `#E8F8F0` / `#067647` | Thành công, “Đã duyệt”                           |
| `warning` / `warning-tint` / `warning-ink` | `#F79009` / `#FEF4E6` / `#B54708` | Cảnh báo, “Chờ duyệt”                            |
| `danger` / `danger-tint` / `danger-ink`    | `#F04438` / `#FEECEB` / `#B42318` | Lỗi, xóa, “Đã khóa”                              |

### 1.4 ⚠️ Kiểm tra độ tương phản

| Cặp màu                               | Tỉ lệ    | Kết luận                                                                     |
| ------------------------------------- | -------- | ---------------------------------------------------------------------------- |
| Chữ `ink` trên nền `brand`            | 9.6 : 1  | ✅ Nút chính dùng `bg-brand text-night`                                      |
| Chữ `ink` trên nền `brand-strong`     | 5.4 : 1  | ✅ Trạng thái hover/nhấn của nút chính                                       |
| Chữ trắng trên `brand-strong #0284C7` | 3.6 : 1  | ⚠️ Chỉ dùng cho nhãn đặc ngắn (`Badge variant="solid"`), không dùng cho body |
| `#38BDF8` làm chữ trên nền trắng      | 2.2 : 1  | ❌ Không dùng xanh dương làm chữ; chữ nhấn dùng `brand-ink #0B0B0F`          |
| `muted` trên nền `bg`                 | 4.7 : 1  | ✅ Chỉ dùng cho chữ phụ, không dùng cho đoạn văn dài                         |
| Chữ trắng trên `danger-ink #B42318`   | 6.6 : 1  | ✅ Nút xóa dùng nền `danger-ink`, chữ trắng                                  |
| `body` trên nền trắng                 | 10.8 : 1 | ✅ Dùng cho nội dung đọc dài                                                 |
| `ink` trên nền trắng                  | 19.6 : 1 | ✅ Tiêu đề                                                                   |

### 1.5 Luật dùng màu

- Một màn hình **chỉ có 1 nút `primary`** (hành động chính). Các nút khác dùng kiểu phụ.
- Màu brand chiếm ≤ 12% diện tích màn hình.
- Trạng thái luôn có **icon + chữ**, không chỉ dựa vào màu.
- ❌ Cấm viết mã hex trực tiếp trong component. Chỉ dùng token. (Tailwind được cấu hình **xóa toàn bộ bảng màu mặc định**, nên `bg-blue-500` sẽ không chạy.)

### 1.6 Luật gradient & kính mờ

- **Được phép** dùng gradient cho: hero/showcase trang trí, lớp phủ ảnh (scrim ảnh), thanh tiến độ, vòng tiến độ.
- **Không được** dùng gradient cho: nút primary, ô icon, nền đoạn văn dài, nền card thông thường, chữ.
- **Kính mờ** chỉ dùng cho lớp nổi: thanh tab dưới, sidebar, top bar, bottom sheet, toast, nút phụ trên ảnh.
- Không neon, không glow chói. Chỉ dùng bóng mềm; không dùng `shadow-glow`.

### 1.7 Nền tối (giao diện duy nhất)

Từ v6 các giá trị dưới đây là giá trị gốc của token trong `@theme` (`src/styles/tokens.css`); không có class `dark`, không có biến thể `dark:`, không đọc `prefers-color-scheme`, không có nút đổi giao diện. `theme-color` và manifest dùng `#0B0B0F`. Nền tối dùng than chì `#0B0B0F` (cùng họ với `ink`), không dùng đen tuyệt đối.

| Token                          | Dark                      | Dùng cho                            |
| ------------------------------ | ------------------------- | ----------------------------------- |
| `bg`                           | `#0B0B0F`                 | Nền trang                           |
| `surface`                      | `#16161C`                 | Input, khối xám, skeleton           |
| `surface-2`                    | `#1E1E26`                 | Nền sâu hơn: thanh trượt, vùng chọn |
| `card`                         | `rgb(22 22 28 / 0.94)`    | Card nội dung (thay `bg-white/90`)  |
| `card-soft`                    | `#17171D`                 | Pill/chip nổi (thay `bg-white/70`)  |
| `card-hover`                   | `#1C1C24`                 | Card/thumb khi hover hoặc active    |
| `ink`                          | `#F5F5F2`                 | Tiêu đề, chữ chính                  |
| `body`                         | `#C9C9C4`                 | Chữ nội dung                        |
| `muted`                        | `#94949E`                 | Chữ phụ, placeholder                |
| `line`                         | `#2A2A33`                 | Viền mặc định                       |
| `line-soft`                    | `#212129`                 | Đường kẻ nhẹ                        |
| `brand-ink`                    | `#7DD3FC`                 | Link/chữ brand trên nền tối         |
| `brand-tint`                   | `#0C2A3D`                 | Nền phụ brand                       |
| `brand-tint-strong`            | `#0E3F5C`                 | Nền phụ brand đậm hơn               |
| `glass`                        | `rgb(11 11 15 / 0.72)`    | Kính mờ                             |
| `glass-strong`                 | `rgb(11 11 15 / 0.88)`    | Kính mờ đậm hơn                     |
| `glass-line`                   | `rgb(255 255 255 / 0.10)` | Viền kính                           |
| `scrim`                        | `rgb(0 0 0 / 0.60)`       | Lớp phủ tối sau sheet/dialog        |
| `success-tint` / `success-ink` | `#0F2E22` / `#6CE9A6`     | Thành công                          |
| `warning-tint` / `warning-ink` | `#33230C` / `#FDB022`     | Cảnh báo                            |
| `danger-tint` / `danger-ink`   | `#3A1512` / `#FDA29B`     | Lỗi, chữ nguy hiểm                  |

**Token cố định (không đổi theo theme):**

| Token          | Hex       | Dùng cho                                                              |
| -------------- | --------- | --------------------------------------------------------------------- |
| `night`        | `#0B0B0F` | Nền tối cố định: hero, overlay ảnh, chữ trên nền xanh dương, icon ink |
| `night-soft`   | `#33333B` | Điểm cuối gradient của nền tối cố định                                |
| `danger-solid` | `#B42318` | Nền nút xóa/nguy hiểm + badge đỏ (chữ trắng)                          |

**Luật dùng trong dark mode:**

- Component chỉ dùng token semantic: `bg-card`, `bg-card-soft`, `bg-card-hover`, `border-glass-line`, `text-ink`, `text-body`, `text-muted`. Không hardcode `bg-white/90`, `border-white/70`…
- Chữ trên nền brand/xanh dương dùng `text-night`; chữ trên nền tối cố định dùng `text-white`.
- Overlay trên ảnh/video dùng gradient từ `night` (không dùng `ink`, vì `ink` đổi sang màu sáng trong dark).
- Nút xóa/nguy hiểm dùng `bg-danger-solid text-white`; chữ lỗi dùng `text-danger-ink`.
- Không có biến thể `dark:` (đã bỏ cùng giao diện sáng).
- Bật `color-scheme: dark` để form control, scrollbar và autofill hiển thị đúng.

**Kiểm tra tương phản (dark):**

| Cặp màu                   | Tỉ lệ     | Kết luận             |
| ------------------------- | --------- | -------------------- |
| `ink` trên `bg`           | ~18 : 1   | Đạt                  |
| `body` trên `bg`          | ~11.8 : 1 | Đạt cho nội dung dài |
| `muted` trên `bg`         | ~6.5 : 1  | Đạt cho chữ phụ      |
| `brand-ink` trên `bg`     | ~14.7 : 1 | Đạt cho link         |
| Trắng trên `danger-solid` | ~6.6 : 1  | Đạt cho nút xóa      |

---

## 2. Chữ (Typography)

**Font ứng dụng: [Be Vietnam Pro](https://fonts.google.com/specimen/Be+Vietnam+Pro)** (trang chủ `/` dùng Plus Jakarta Sans — mục 11) — font do người Việt thiết kế, dấu tiếng Việt chuẩn và đẹp, miễn phí. Tải về tự host (`next/font`), không gọi Google lúc chạy.

Độ đậm dùng: **400** (thường), **500** (vừa), **600** (đậm vừa), **700** (đậm). Không dùng độ đậm khác.
Số liệu (lượt xem, thời gian, bảng) bật `font-variant-numeric: tabular-nums`.

| Token     | Cỡ / Line-height           | Đậm | Dùng cho                                                                |
| --------- | -------------------------- | --- | ----------------------------------------------------------------------- |
| `display` | 34 / 40                    | 700 | Lời chào, tiêu đề trang chủ, số lớn trên dashboard                      |
| `h1`      | 24 / 30 (≥ 768px: 28 / 34) | 700 | Tiêu đề trang                                                           |
| `h2`      | 22 / 28                    | 600 | Tiêu đề khu vực                                                         |
| `h3`      | 18 / 24                    | 600 | Tiêu đề card                                                            |
| `base`    | 16 / 24                    | 400 | Nội dung chính (**không nhỏ hơn 16 trên input** — tránh iPhone tự zoom) |
| `sm`      | 14 / 20                    | 400 | Nội dung phụ, mô tả card                                                |
| `caption` | 12 / 16                    | 500 | Ngày giờ, nhãn nhỏ, badge                                               |
| `button`  | 15 / 20                    | 600 | Chữ trên nút                                                            |

Letter-spacing: `display`/`h1` là `-0.02em`, còn lại `0`. Không viết HOA toàn bộ (trừ badge rất ngắn).

---

## 3. Khoảng cách, bo góc, viền, bóng

**Lưới 4px.** Chỉ dùng các giá trị: `0 · 4 · 8 · 12 · 16 · 20 · 24 · 28 · 32 · 40 · 48 · 64`.

| Hạng mục                     | Giá trị                        |
| ---------------------------- | ------------------------------ |
| Lề 2 bên màn hình            | 16px (mobile) · 24px (≥768px)  |
| Khoảng cách giữa các card    | 12px (mobile) · 16px (desktop) |
| Padding trong card           | 16px (mobile) · 20px (desktop) |
| Khoảng cách giữa các khu vực | 28px (mobile) · 32px (desktop) |

| Bo góc        | Giá trị | Dùng cho                                    |
| ------------- | ------- | ------------------------------------------- |
| `radius-xs`   | 10px    | Badge vuông, thumbnail nhỏ                  |
| `radius-sm`   | 14px    | Input, nút nhỏ, ô chọn                      |
| `radius-md`   | 18px    | Thumbnail, ảnh trong card                   |
| `radius-lg`   | 24px    | Card, bottom sheet trên mobile              |
| `radius-xl`   | 30px    | Hero, card lớn, sheet desktop               |
| `radius-2xl`  | 36px    | Khung lớn (login, empty state)              |
| `radius-full` | 9999px  | Nút, avatar, tag dạng viên thuốc, icon tròn |

| Viền / Bóng      | Giá trị                                                                                  |
| ---------------- | ---------------------------------------------------------------------------------------- |
| Viền mặc định    | `1px solid line`                                                                         |
| Viền kính        | `1px solid glass-line`                                                                   |
| Viền khi focus   | `2px brand` + vòng `4px brand/15` (focus ring)                                           |
| `shadow-soft`    | `0 1px 2px rgba(16,24,40,.04), 0 8px 24px -12px rgba(16,24,40,.12)` — nút phụ, chip      |
| `shadow-card`    | `0 1px 2px rgba(16,24,40,.03), 0 12px 32px -16px rgba(16,24,40,.18)` — card nội dung     |
| `shadow-float`   | `0 8px 32px rgba(16,24,40,.12), 0 2px 8px rgba(16,24,40,.06)` — thanh tab, menu, lớp nổi |
| `shadow-overlay` | `0 24px 64px -16px rgba(16,24,40,.24)` — bottom sheet, dialog                            |

---

## 4. Icon & hình ảnh

- Bộ icon duy nhất: **Lucide**. Cỡ 20px (mặc định), 24px (thanh điều hướng), 16px (trong badge). Nét `1.75`.
- Màu icon: `ink` (chính) hoặc `muted` (phụ). Icon trong ô màu dùng `night` trên nền `brand`/`brand-tint-strong`, dùng trắng trên nền `brand-strong`/`night`.
- ❌ Không dùng emoji trong giao diện.
- Video/ảnh TikTok hiển thị tỉ lệ **9:16**; ảnh bìa video hướng dẫn **16:9**; avatar hình tròn.
- Ảnh luôn có nền `surface` khi đang tải + skeleton.
- Ảnh trong card dùng `radius-md`; ảnh tràn viền (hero, trend) dùng `radius-lg`/`radius-xl`.
- Lớp phủ chữ trên ảnh: gradient từ `night/90` lên trong suốt; chữ trắng.

---

## 5. Bố cục

| Breakpoint | Rộng     | Bố cục                                                                                 |
| ---------- | -------- | -------------------------------------------------------------------------------------- |
| mặc định   | < 768px  | 1 cột, **thanh tab gắn liền đáy**                                                      |
| `md`       | ≥ 768px  | 2 cột lưới card, vẫn thanh tab dưới                                                    |
| `lg`       | ≥ 1024px | **Sidebar trái 240px** thay thanh tab, nội dung full chiều rộng còn lại (padding 32px) |

**Thanh tab dưới (member) — 5 mục, cố định:**
`Trang chủ` · `Hướng dẫn` · `Trend` · `Tải` · `Tôi`
(Admin dùng shell quản trị riêng tại `/admin`, không thêm mục vào thanh tab hoặc sidebar thành viên; có link **Về trang thành viên** trong shell quản trị.)

**Nhóm Thư viện (bổ sung v3.1):** desktop sidebar có `Trend xu hướng` (trỏ `/trends`) cùng `Hướng dẫn` · `Tư liệu` · `Kiến thức`; thanh tab dưới giữ đúng 5 mục. Trên mobile, truy cập qua khối lối tắt trang chủ, qua tìm kiếm toàn cục và qua liên kết trong trang chi tiết liên quan.

| Phần tử              | Kích thước                                                                                                                                                                                                |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thanh trên (top bar) | cao 64px, nền đặc `card-soft`, viền dưới `line`, không làm mờ nền                                                                                                                                         |
| Thanh tab dưới       | cao 64px + vùng an toàn, rộng hết màn hình, nền đặc `card-soft`, viền trên `line`. Mục đang chọn: biểu tượng trong viên `brand-tint` 56 × 32, chữ `brand-ink`; đổi ngay khi chạm, không đợi trang mở xong |
| Vùng chạm tối thiểu  | **44 × 44px**                                                                                                                                                                                             |
| Nội dung dưới tab    | chừa ≥ 96px đáy trên mobile                                                                                                                                                                               |

Trang ứng dụng và trang chủ công khai không dùng vệt màu nền, quầng sáng hay hiệu ứng chữ hiện dần. Chỉ trang đăng nhập có thể dùng quầng `brand` rất nhạt, mờ, cố định phía sau nội dung; không ảnh hưởng đọc chữ.

---

## 6. Component (danh sách khóa)

Dựng trên **shadcn/ui** rồi chỉnh theo token. Chỉ dùng các biến thể dưới đây.

| Component                     | Biến thể được phép                                                                                                                                      | Quy định                                                                                                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Button**                    | `primary` (nền `brand`, chữ `night`, `shadow-soft`) · `secondary` (viền `line`, nền `card`, chữ ink) · `ghost` · `danger` (nền `danger-ink`, chữ trắng) | Bo full. Cao: `sm` 36 · `md` 44 · `lg` 52 · `icon` 44. Nhấn: `scale(.97)`. Loading: spinner thay icon, giữ chiều rộng                                                                           |
| **Input / Textarea / Select** | 1 kiểu                                                                                                                                                  | Cao 48, nền trắng/80, viền `line`, bo `sm`, chữ 16px, nhãn luôn nằm trên ô, lỗi hiện chữ `danger-ink` bên dưới                                                                                  |
| **Card**                      | `default` · `glass` · `interactive` (bấm được: nhấc nhẹ + bóng tăng)                                                                                    | Nền trắng/90, viền `glass-line`, bo `lg`, padding 16–20, `shadow-card`                                                                                                                          |
| **Badge / Tag**               | `neutral` · `brand` · `solid` · `success` · `warning` · `danger`                                                                                        | Nền tint + chữ ink tương ứng + viền ring nhạt, bo full, chữ `caption`. `solid` dùng nền `brand-strong` + chữ trắng                                                                              |
| **Segmented control**         | 1 kiểu                                                                                                                                                  | Khay `surface` bo full, mục đang chọn là viên trắng nổi `shadow-soft`. Dùng cho tab phụ và bộ lọc 3–5 mục                                                                                       |
| **Chip**                      | `default` · `active`                                                                                                                                    | Bo full, cao 36. Chip active nền `ink`, chữ trắng. Dùng cho bộ lọc nhanh                                                                                                                        |
| **Icon tile**                 | xanh dương · deep · soft · ink                                                                                                                          | Ô đặc bo `md`, icon 24. `deep` nền `brand-strong` chữ trắng; `brand`/`soft` chữ `night`/`ink`. Luôn có nhãn chữ đi kèm                                                                          |
| **Avatar**                    | 24 · 32 · 40 · 64                                                                                                                                       | Tròn, viền trắng 2px; không có ảnh → chữ cái đầu trên nền `brand-tint`                                                                                                                          |
| **Bottom sheet**              | 1 kiểu                                                                                                                                                  | Kính mờ, bo trên `lg`, có thanh kéo, `shadow-overlay`                                                                                                                                           |
| **Dialog**                    | 1 kiểu                                                                                                                                                  | Chỉ dùng trên desktop và để xác nhận hành động nguy hiểm                                                                                                                                        |
| **Toast**                     | `success` · `error` · `info`                                                                                                                            | Kính mờ, bo `md`, hiện giữa phía trên, tự ẩn sau 4 giây                                                                                                                                         |
| **Tabs**                      | `segmented`                                                                                                                                             | Dùng segmented control; không dùng tab gạch chân                                                                                                                                                |
| **Progress**                  | thanh · vòng                                                                                                                                            | Gradient brand trên nền `surface`; vòng có tâm chứa số/level                                                                                                                                    |
| **List row**                  | 1 kiểu                                                                                                                                                  | Cao ≥ 56, icon trong ô tint, tiêu đề + phụ, mũi tên `muted`; nhấn đổi nền `surface`                                                                                                             |
| **Skeleton**                  | —                                                                                                                                                       | Nền `surface`, nhấp nháy nhẹ. Luôn dùng khi tải danh sách                                                                                                                                       |
| **Empty state**               | —                                                                                                                                                       | Icon 40px trong ô tint + 1 câu + (tuỳ chọn) 1 nút                                                                                                                                               |
| **Video player**              | 1 kiểu                                                                                                                                                  | Tỉ lệ 9:16 hoặc 16:9, bo `md`, không tự phát tiếng                                                                                                                                              |
| **Date timeline**             | 1 kiểu                                                                                                                                                  | Nhóm theo ngày giờ Việt Nam: "Đã ghim" trước, rồi Hôm nay · Hôm qua · Thứ Hai, 22/12. Tiêu đề ngày dính dưới top bar (nền đặc `bg`) kèm tổng số mục của ngày. Không có thanh thời gian bên phải |
| **Lối tắt trang chủ**         | 1 kiểu                                                                                                                                                  | Điện thoại: lưới 4 cột, `Icon tile` `soft` cỡ `lg` + nhãn `caption` tối đa 2 dòng, không cắt chữ. Từ 640px: thẻ có mô tả                                                                        |
| **Hàng chip**                 | 1 kiểu                                                                                                                                                  | Điện thoại: một hàng vuốt ngang, không hiện thanh cuộn. Từ 768px: xuống dòng                                                                                                                    |
| **Danh sách hiện dần**        | 1 kiểu                                                                                                                                                  | Danh sách ảnh/trend dài chỉ vẽ 36 mục đầu, gần tới cuối thì vẽ thêm 36. Quay lại từ trang chi tiết vẫn giữ số mục đã mở                                                                         |
| **Khung chờ trang**           | `media` · `cards` · `list` · `form`                                                                                                                     | Hiện ngay khi chạm link, có hình dạng giống trang sắp mở                                                                                                                                        |

**Tiếp cận (a11y):** mỗi ô nhập có `<Label htmlFor>`; khi lỗi phải đặt `aria-invalid` và `aria-describedby` trỏ tới `FieldError` có `id` tương ứng; nút chỉ có icon phải có `aria-label`; bottom sheet luôn có title/description (dùng `sr-only` nếu không hiện chữ); app shell có skip-link "Bỏ qua tới nội dung"; trạng thái đang tải dùng `aria-busy`; mọi phần tử bấm được (kể cả link dạng card) có `focus-visible` ring theo token brand.

---

## 7. Chuyển động

- Thời gian: **150ms** (nhấn, hover, chuyển trang) · **200ms** (mở sheet, chuyển tab) · **300ms** (hero).
- Chuyển trang chỉ hiện rõ dần, không trượt. Không dùng `backdrop-blur` trên thẻ, tiêu đề dính và thanh cố định: máy yếu cuộn bị giật.
- Mọi lần chạm phải có phản hồi ngay: đổi trạng thái nút, khung chờ hoặc vòng xoay, rồi mới đợi máy chủ.
- Kiểu: `ease-out`. Nhấn nút/card: `scale(.97–.99)`. ❌ Không nảy, không xoay, không hiệu ứng rườm rà.
- Tôn trọng cài đặt "giảm chuyển động" của máy → tắt hết animation.

---

## 8. Giọng văn & định dạng

- Tiếng Việt, ngắn gọn, xưng **"bạn"**. Thân thiện nhưng không suồng sã.
- Chữ trên nút = **động từ + đối tượng**: "Tải video", "Lưu bài", "Tạo tài khoản". Không dùng "OK", "Submit".
- Thông báo lỗi nói **chuyện gì xảy ra + làm gì tiếp**: "Link không hợp lệ. Hãy dán link video TikTok."
- Ngày: `21/11/2026` · Giờ: `14:30` (24h) · Tương đối: "5 phút trước", "Hôm qua".
- Số lớn: `1,2K` · `3,4M` · `1,1B`; số thường dùng dấu chấm ngăn nghìn: `12.500`.
- Múi giờ hiển thị: **Asia/Ho_Chi_Minh (GMT+7)**.

---

## 9. Token dạng code (nguồn sự thật duy nhất)

File `src/styles/tokens.css` — Tailwind v4:

```css
@import "tailwindcss";

@theme {
  /* Xóa sạch bảng mặc định → chỉ token dưới đây dùng được */
  --color-*: initial;
  --text-*: initial;
  --radius-*: initial;
  --shadow-*: initial;
  --font-weight-*: initial;
  --font-*: initial;

  /* Thương hiệu — bảng màu khóa v5 (xanh dương) */
  --color-brand: #38bdf8;
  --color-brand-strong: #0284c7;
  --color-brand-ink: #0b0b0f;
  --color-brand-tint: #e0f2fe;
  --color-brand-tint-strong: #bae6fd;
  --color-bg: #f7f7f2;
  --color-ink: #0b0b0f;
  --color-body: #3d3d45;
  --color-muted: #6e6e77;
  --color-line: #e4e4dd;
  --color-line-soft: #edede7;
  --color-surface: #efefea;
  --color-surface-2: #e4e4dd;
  --color-white: #ffffff;
  --color-transparent: transparent;
  --color-current: currentColor;

  /* Kính mờ */
  --color-glass: rgb(255 255 255 / 0.78);
  --color-glass-strong: rgb(255 255 255 / 0.9);
  --color-glass-line: rgb(255 255 255 / 0.7);
  --color-scrim: rgb(11 11 15 / 0.42);

  /* Trạng thái */
  --color-success: #12b76a;
  --color-success-tint: #e8f8f0;
  --color-success-ink: #067647;
  --color-warning: #f79009;
  --color-warning-tint: #fef4e6;
  --color-warning-ink: #b54708;
  --color-danger: #f04438;
  --color-danger-tint: #feeceb;
  --color-danger-ink: #b42318;

  /* Card & nền tối cố định */
  --color-card: #ffffff;
  --color-card-soft: #fbfbf7;
  --color-card-hover: #ffffff;
  --color-night: #0b0b0f;
  --color-night-soft: #33333b;
  --color-danger-solid: #b42318;

  /* Chữ */
  --font-sans: var(--font-be-vietnam), system-ui, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;
  --text-display: 34px;
  --text-display--line-height: 40px;
  --text-h1: 24px; /* ≥ 768px: 28px */
  --text-h1--line-height: 30px; /* ≥ 768px: 34px */
  --text-h2: 22px;
  --text-h2--line-height: 28px;
  --text-h3: 18px;
  --text-h3--line-height: 24px;
  --text-base: 16px;
  --text-base--line-height: 24px;
  --text-sm: 14px;
  --text-sm--line-height: 20px;
  --text-caption: 12px;
  --text-caption--line-height: 16px;
  --text-button: 15px;
  --text-button--line-height: 20px;
  --font-weight-normal: 400;
  --font-weight-medium: 500;
  --font-weight-semibold: 600;
  --font-weight-bold: 700;

  /* Bo góc */
  --radius-xs: 8px;
  --radius-sm: 10px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-xl: 20px;
  --radius-2xl: 24px;
  --radius-full: 9999px;

  /* Bóng */
  --shadow-soft: 0 1px 2px rgb(11 11 15 / 0.04), 0 4px 12px -6px rgb(11 11 15 / 0.08);
  --shadow-card: 0 1px 2px rgb(11 11 15 / 0.04), 0 8px 24px -16px rgb(11 11 15 / 0.14);
  --shadow-float: 0 8px 28px rgb(11 11 15 / 0.1), 0 2px 8px rgb(11 11 15 / 0.05);
  --shadow-overlay: 0 24px 64px -16px rgb(11 11 15 / 0.24);

  /* Chuyển động */
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-spring: cubic-bezier(0.34, 1.4, 0.64, 1);
  --default-transition-duration: 150ms;
  --default-transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
}

/* Dark mode: chỉ override token semantic, giữ nguyên brand */
html.dark {
  color-scheme: dark;
  --color-bg: #0b0b0f;
  --color-surface: #16161c;
  --color-surface-2: #1e1e26;
  --color-card: rgb(22 22 28 / 0.94);
  --color-card-soft: #17171d;
  --color-card-hover: #1c1c24;
  --color-ink: #f5f5f2;
  --color-body: #c9c9c4;
  --color-muted: #94949e;
  --color-line: #2a2a33;
  --color-line-soft: #212129;
  --color-brand-ink: #7dd3fc;
  --color-brand-tint: #0c2a3d;
  --color-brand-tint-strong: #0e3f5c;
  --color-glass: rgb(11 11 15 / 0.72);
  --color-glass-strong: rgb(11 11 15 / 0.88);
  --color-glass-line: rgb(255 255 255 / 0.1);
  --color-scrim: rgb(0 0 0 / 0.6);
  --color-success-tint: #0f2e22;
  --color-success-ink: #6ce9a6;
  --color-warning-tint: #33230c;
  --color-warning-ink: #fdb022;
  --color-danger-tint: #3a1512;
  --color-danger-ink: #fda29b;
  --shadow-soft: 0 1px 2px rgb(0 0 0 / 0.4), 0 4px 12px -6px rgb(0 0 0 / 0.4);
  --shadow-card: 0 1px 2px rgb(0 0 0 / 0.35), 0 8px 24px -16px rgb(0 0 0 / 0.45);
  --shadow-float: 0 8px 32px rgb(0 0 0 / 0.45), 0 2px 8px rgb(0 0 0 / 0.3);
  --shadow-overlay: 0 24px 64px -16px rgb(0 0 0 / 0.65);
}
```

---

## Lịch sử phiên bản

| Version | Ngày       | Thay đổi                                                                                                                                                                                                                                                          |
| ------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1      | 2026-11-21 | Khóa lần đầu theo bảng màu của chủ dự án                                                                                                                                                                                                                          |
| v1.1    | 2026-11-21 | Đổi tên cỡ chữ `body`/`body-sm` → `base`/`sm` (tránh trùng màu `body`). Giá trị không đổi                                                                                                                                                                         |
| v2      | 2026-11-26 | Chuyển sang hướng iOS-inspired / Liquid Glass: nền ambient, kính mờ cho lớp nổi, bo lớn, bóng mềm, segmented control, chip, progress ring. Giữ nguyên bảng màu thương hiệu                                                                                        |
| v2.1    | 2026-12-02 | Thêm dark mode: token semantic `card`/`card-soft`/`card-hover`, token cố định `night`/`night-soft`/`danger-solid`, override `.dark`, nút đổi giao diện và quy tắc tương phản                                                                                      |
| v3      | 2026-12-11 | Clean SaaS: brand xanh dương `#2563EB`, bỏ gradient/glow ở nút chính, bo vừa, viền mảnh, sidebar + top bar trắng, thêm ô tìm kiếm toàn cục và nhãn nhóm menu                                                                                                      |
| v3.1    | 2026-12-11 | Thêm nhóm sidebar **Thư viện** (Hướng dẫn · Tư liệu · Kiến thức); giữ nguyên thanh tab dưới 5 mục, mobile vào qua lối tắt trang chủ và tìm kiếm toàn cục                                                                                                          |
| v5      | 2026-12-11 | Chuyển brand sang xanh dương: `#38BDF8` / `#0284C7` / `#E0F2FE` / `#BAE6FD` / `#0B0B0F`; giữ nền kem trắng và nút chính dùng chữ đen than                                                                                                                         |
| v7.2    | 2026-12-26 | Thêm component **Date timeline** (nhóm theo ngày + thanh thời gian) cho Trend, Kho tư liệu, Mẫu của tôi (01-scope mục 12.2)                                                                                                                                       |
| v7.3    | 2026-12-27 | Bỏ thanh thời gian bên phải của **Date timeline**; giữ tiêu đề nhóm theo ngày                                                                                                                                                                                     |
| v7.4    | 2026-12-27 | Nút tải dùng `Button` trạng thái **Loading** khi đang tải; xong báo bằng **Toast** `success` (có nút "Lưu vào album" khi cần), không mở trang xem tệp (01-scope mục 13)                                                                                           |
| v7.5    | 2026-12-28 | Thẻ trend **dạng chữ** (không video): nền `surface`, tên + mô tả 4 dòng, `Badge` "Từ tìm kiếm", nút mở TikTok và nguồn; tab **Hashtag** ở Trend (01-scope mục 14)                                                                                                 |
| v7.6    | 2026-12-28 | Bỏ thẻ trend dạng chữ và tab **Hashtag** (bỏ nguồn Gemini, 01-scope mục 14)                                                                                                                                                                                       |
| v7.7    | 2026-12-28 | Trang Tải: nút icon **X** xóa link (thay nút dán khi ô có chữ), nút chính "Tải xuống"; mỗi dòng Tải ảnh có ảnh nhỏ 9:16 bên trái nút (01-scope M5)                                                                                                                |
| v7.8    | 2026-12-29 | Trang Tải: `SegmentedControl` **TikTok · Instagram** đầu trang tách 2 mục, mỗi mục ô dán link + lịch sử riêng (01-scope M5)                                                                                                                                       |
| v7.9    | 2026-12-29 | Bài Tư liệu quý: khối **ảnh/video trong bài** — rộng tối đa bằng cột chữ, cao tối đa 70% màn hình, giữa cột, `rounded-lg` + viền `line`, nền `surface`; chú thích `caption` màu `muted` căn giữa bên dưới; video có thanh điều khiển, không tự phát (01-scope M9) |
| v8      | 2027-01-02 | Giao diện điện thoại: thanh tab gắn đáy nền đặc, `h1` 24px trên điện thoại, lối tắt dạng lưới 4 cột, hàng chip vuốt ngang, danh sách hiện dần, khung chờ theo trang, bỏ làm mờ nền trên thẻ                                                                       |

---

## 11. Trang chủ công khai `/` — ngoại lệ v7 (2026-12-24)

Trang chủ là bộ mặt của agency nên được phép giàu hiệu ứng hơn phần ứng dụng. Chỉ áp dụng trong `src/features/landing` và `src/app/(public)/page.tsx`.

- **Font:** Plus Jakarta Sans (`next/font/google`, subset `vietnamese` + `latin`, weight 400–800), gắn ở thẻ `main` của trang chủ. Tiêu đề dùng 700–800 (token `font-extrabold` = 800, chỉ dùng trên trang chủ), chữ thường 400–500.
- **Lớp nền được phép (nới vừa phải):**
  - Lưới chấm/ô rất mờ, có mask mờ dần ra mép.
  - Quầng `brand` rất nhạt (≤ 18% độ đậm, blur lớn): tối đa 2 sau phần đầu trang và 1 sau mỗi khối nổi bật (khung video, dải hỗ trợ).
  - Lớp hạt (grain) phủ toàn trang ở độ mờ ~3,5% để nền tối không bị bệt.
  - Viền sáng mảnh (gradient `brand` → trong suốt, 1px) cho thẻ quan trọng: mã giới thiệu, khung video, dải hỗ trợ.
  - Kính mờ nhiều lớp cho thanh trên và thẻ nổi; bóng đổ nhiều tầng.
  - Vẫn cấm: neon, chữ gradient cầu vồng, nền gradient chói, ánh sáng chạy theo chuột trên toàn trang.
- **Chuyển động (thư viện Motion):**
  - Vào trang: các khối phần đầu hiện lần lượt (stagger 60–90ms, 400–600ms, spring nhẹ).
  - Cuộn: khối hiện dần khi vào màn hình (một lần), thanh tiến độ đọc mảnh ở mép trên.
  - Hover/nhấn: nhấc nhẹ 2–4px, spring; chỉ báo chọn trượt bằng `layoutId`.
  - Video Bước 1 đồng bộ với thẻ thao tác: đang ở đoạn nào thì thẻ đó sáng; bấm thẻ để tua video tới đoạn đó.
  - Luôn tôn trọng "giảm chuyển động" (`MotionConfig reducedMotion="user"`): chỉ còn đổi độ mờ, không dịch chuyển.

---

## 12. Logo (cập nhật 2026-12-24)

Logo chính thức: biểu tượng clapper đơn sắc + chữ "AGENCY / QUANG PHÚC". Mọi chỗ trong web dùng bộ tệp dưới đây, không tự vẽ lại.

| Tệp                                     | Dùng cho                                                     |
| --------------------------------------- | ------------------------------------------------------------ |
| `public/brand/mark-white-v2.png`        | Biểu tượng trắng trên nền trong suốt — `BrandMark` mọi trang |
| `public/brand/lockup-white-v2.png`      | Logo đầy đủ màu trắng (nền tối)                              |
| `public/brand/*-black.png`              | Bản màu đen cho nền sáng (in ấn, tài liệu)                   |
| `public/brand/og-image-v2.png`          | Ảnh chia sẻ 1200×630 (nền `#0B0B0F`, logo trắng)             |
| `public/icons/*`, `src/app/favicon.ico` | Biểu tượng tab, cài app: nền `#0B0B0F`, biểu tượng trắng     |
| `public/splash/*`                       | Màn hình chờ iPhone: nền `#0B0B0F`, logo đầy đủ trắng        |

Logo chỉ dùng trắng (trên nền tối) hoặc đen (trên nền sáng); không tô màu brand, không thêm hiệu ứng.
