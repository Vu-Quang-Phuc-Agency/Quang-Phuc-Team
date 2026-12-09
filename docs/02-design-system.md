# 02 — Design System — 🔒 KHÓA v2 (iOS-inspired / Liquid Glass)

> Cập nhật: 2026-11-26 · Mọi màn hình, component, email, ảnh xuất ra đều phải theo file này.
> Muốn đổi bất kỳ giá trị nào → sửa file này trước (tăng version), rồi mới sửa code.

## 0. Nguyên tắc thiết kế

1. **Hiện đại, rõ ràng, tinh tế, tiện ích.** Mỗi màn hình có một việc chính.
2. **iOS-inspired “Liquid Glass”.** Bề mặt nội dung trắng, bo lớn, bóng mềm; lớp nổi (thanh tab, sidebar, bottom sheet, toast, nút phụ) dùng kính mờ. Nền trang có ánh màu thương hiệu rất nhẹ phía sau.
3. **Mobile-first.** Thiết kế cho màn 375px trước, rồi mới mở rộng lên desktop.
4. **Nội dung là nhân vật chính.** Video/ảnh nổi bật, giao diện lùi về sau.
5. **Một cách làm cho một việc.** Không tạo biến thể component mới khi đã có sẵn.
6. **Chuyển động có mục đích.** Nhanh, mượt, không rườm rà; tôn trọng “giảm chuyển động”.

---

## 1. Màu sắc

### 1.1 Màu thương hiệu (giữ nguyên từ v1)

| Token          | Hex       | Dùng cho                                           |
| -------------- | --------- | -------------------------------------------------- |
| `brand`        | `#1BC8DC` | Nút chính, tab đang chọn, điểm nhấn, thanh tiến độ |
| `brand-strong` | `#0FB6CC` | Điểm cuối gradient nút chính, trạng thái nhấn      |
| `bg`           | `#F3F6FA` | Nền trang (xám xanh rất nhạt, kiểu iOS grouped)    |
| `brand-tint`   | `#E3F9FC` | Nền phụ: banner, khối nổi bật, trạng thái chọn     |
| `violet-tint`  | `#ECE7FF` | Nền nhấn phụ: khối Trend, badge phụ                |
| `ink`          | `#0A0C12` | Tiêu đề, chữ trên nút brand                        |
| `muted`        | `#7C8698` | Chữ phụ: ngày giờ, chú thích, placeholder          |

### 1.2 Bộ 3 màu nhấn (giữ nguyên)

| Token           | Hex       | Khu vực      | Cách dùng                       |
| --------------- | --------- | ------------ | ------------------------------- |
| `accent-cyan`   | `#3DD9F0` | Học / Skill  | Gradient ô icon, tag, điểm nhấn |
| `accent-violet` | `#B57BFF` | Trend CapCut | Gradient ô icon, tag            |
| `accent-pink`   | `#F59CD8` | Trend Nhạc   | Gradient ô icon, tag            |
| `ink`           | `#0A0C12` | Tải TikTok   | Ô icon tối + icon trắng         |

Ô icon khu vực dùng **gradient nhẹ giữa 2 màu accent** (xem §1.6). Icon trên ô màu đậm dùng trắng; icon trên ô cyan nhạt dùng `ink`.

### 1.3 Màu bổ sung bắt buộc

| Token                                      | Hex                               | Lý do cần                                                                |
| ------------------------------------------ | --------------------------------- | ------------------------------------------------------------------------ |
| `body`                                     | `#475064`                         | **Chữ nội dung chính.** Xem mục 1.4                                      |
| `brand-ink`                                | `#067D8C`                         | Chữ/link màu brand trên nền sáng (cyan gốc quá nhạt để làm chữ)          |
| `pink-tint`                                | `#FDEBF7`                         | Nền badge “Nhạc” (bản nhạt của accent-pink, giống vai trò `violet-tint`) |
| `surface`                                  | `#EDF1F7`                         | Nền input, khối xám, skeleton, segmented control                         |
| `surface-2`                                | `#E4EAF3`                         | Nền sâu hơn: thanh trượt, vùng chờ                                       |
| `line`                                     | `#E3E9F1`                         | Viền card, đường kẻ, viền input                                          |
| `line-soft`                                | `#EDF1F6`                         | Đường kẻ nhẹ trong danh sách                                             |
| `glass`                                    | `rgba(255,255,255,0.66)`          | Nền kính mờ (thanh tab, sidebar, sheet)                                  |
| `glass-strong`                             | `rgba(255,255,255,0.82)`          | Kính đậm hơn cho thanh điều hướng                                        |
| `glass-line`                               | `rgba(255,255,255,0.72)`          | Viền sáng của lớp kính                                                   |
| `scrim`                                    | `rgba(10,12,18,0.35)`             | Lớp phủ tối phía sau bottom sheet / dialog                               |
| `success` / `success-tint` / `success-ink` | `#12B76A` / `#E8F8F0` / `#067647` | Thành công, “Đã học”                                                     |
| `warning` / `warning-tint` / `warning-ink` | `#F79009` / `#FEF4E6` / `#B54708` | Cảnh báo, “Chờ duyệt”                                                    |
| `danger` / `danger-tint` / `danger-ink`    | `#F04438` / `#FEECEB` / `#B42318` | Lỗi, xóa, “Đã khóa”                                                      |

### 1.4 ⚠️ Kiểm tra độ tương phản

| Cặp màu                              | Tỉ lệ    | Kết luận                                                       |
| ------------------------------------ | -------- | -------------------------------------------------------------- |
| Chữ `ink` trên gradient `brand`      | ≥ 9 : 1  | ✅ Nút chính dùng chữ `ink`                                    |
| `#1BC8DC` làm chữ trên nền trắng     | 2.0 : 1  | ❌ → link/chữ brand dùng `brand-ink #067D8C` (4.9 : 1)         |
| `muted` trên nền `bg`                | 3.6 : 1  | ⚠️ Chỉ dùng cho chữ phụ, **không dùng cho đoạn văn**           |
| Chữ trắng trên `danger-ink #B42318`  | 6.6 : 1  | ✅ Nút xóa dùng nền `danger-ink`, chữ trắng                    |
| `body` trên nền trắng                | 7.7 : 1  | ✅ Dùng cho nội dung đọc dài                                   |
| `ink` trên nền trắng                 | 19.4 : 1 | ✅ Tiêu đề                                                     |
| Icon trắng trên gradient violet/pink | ~2–3 : 1 | ⚠️ Chỉ dùng cho icon trang trí trong ô màu, không dùng cho chữ |

### 1.5 Luật dùng màu

- Một màn hình **chỉ có 1 nút `primary`** (hành động chính). Các nút khác dùng kiểu phụ.
- Màu brand chiếm ≤ 12% diện tích màn hình.
- Trạng thái luôn có **icon + chữ**, không chỉ dựa vào màu.
- ❌ Cấm viết mã hex trực tiếp trong component. Chỉ dùng token. (Tailwind được cấu hình **xóa toàn bộ bảng màu mặc định**, nên `bg-blue-500` sẽ không chạy.)

### 1.6 Luật gradient & kính mờ

- **Được phép** dùng gradient cho: nút primary, ô icon khu vực, hero/banner, lớp phủ ảnh (scrim ảnh), thanh tiến độ, vòng tiến độ.
- **Không được** dùng gradient cho: nền đoạn văn dài, nền card thông thường, chữ.
- **Kính mờ** chỉ dùng cho lớp nổi: thanh tab dưới, sidebar, top bar, bottom sheet, toast, nút phụ trên ảnh.
- Không neon, không glow chói. Bóng màu chỉ dùng cho nút primary (`shadow-glow`).

### 1.7 Dark mode

Bật bằng class `dark` trên `<html>`. Mặc định theo hệ thống (`prefers-color-scheme`); người dùng chọn Sáng/Tối bằng nút đổi giao diện ở thanh trên (mobile) hoặc sidebar (desktop), lưu `localStorage` key `qp-theme` (`light` | `dark` | `system`). Không dùng nền đen tuyệt đối — nền tối là xanh đen để giữ chất iOS.

| Token                          | Dark                      | Dùng cho                            |
| ------------------------------ | ------------------------- | ----------------------------------- |
| `bg`                           | `#0B0F16`                 | Nền trang                           |
| `surface`                      | `#151C27`                 | Input, khối xám, skeleton           |
| `surface-2`                    | `#1D2634`                 | Nền sâu hơn: thanh trượt, vùng chọn |
| `card`                         | `rgb(20 27 38 / 0.90)`    | Card nội dung (thay `bg-white/90`)  |
| `card-soft`                    | `rgb(20 27 38 / 0.70)`    | Pill/chip nổi (thay `bg-white/70`)  |
| `card-hover`                   | `#1A2230`                 | Card/thumb khi hover hoặc active    |
| `ink`                          | `#F2F5FA`                 | Tiêu đề, chữ chính                  |
| `body`                         | `#B7C0D0`                 | Chữ nội dung                        |
| `muted`                        | `#8B95A7`                 | Chữ phụ, placeholder                |
| `line`                         | `#26303F`                 | Viền mặc định                       |
| `line-soft`                    | `#1E2734`                 | Đường kẻ nhẹ                        |
| `brand-ink`                    | `#5EE6F5`                 | Link/chữ brand trên nền tối         |
| `brand-tint`                   | `#0D2E38`                 | Nền phụ brand                       |
| `violet-tint`                  | `#241C3A`                 | Nền phụ tím                         |
| `pink-tint`                    | `#35202F`                 | Nền phụ hồng                        |
| `glass`                        | `rgb(17 23 33 / 0.66)`    | Kính mờ                             |
| `glass-strong`                 | `rgb(17 23 33 / 0.82)`    | Kính mờ đậm hơn                     |
| `glass-line`                   | `rgb(255 255 255 / 0.10)` | Viền kính                           |
| `scrim`                        | `rgb(0 0 0 / 0.55)`       | Lớp phủ tối sau sheet/dialog        |
| `success-tint` / `success-ink` | `#0F2E22` / `#6CE9A6`     | Thành công                          |
| `warning-tint` / `warning-ink` | `#33230C` / `#FDB022`     | Cảnh báo                            |
| `danger-tint` / `danger-ink`   | `#3A1512` / `#FDA29B`     | Lỗi, chữ nguy hiểm                  |

**Token cố định (không đổi theo theme):**

| Token          | Hex       | Dùng cho                                                       |
| -------------- | --------- | -------------------------------------------------------------- |
| `night`        | `#0A0C12` | Nền tối cố định: hero, overlay ảnh, chip active, icon tile ink |
| `night-soft`   | `#475064` | Điểm cuối gradient của nền tối cố định                         |
| `danger-solid` | `#B42318` | Nền nút xóa/nguy hiểm + badge đỏ (chữ trắng)                   |

**Luật dùng trong dark mode:**

- Component chỉ dùng token semantic: `bg-card`, `bg-card-soft`, `bg-card-hover`, `border-glass-line`, `text-ink`, `text-body`, `text-muted`. Không hardcode `bg-white/90`, `border-white/70`…
- Chữ trên nền brand/cyan dùng `text-night`; chữ trên nền tối cố định dùng `text-white`.
- Overlay trên ảnh/video dùng gradient từ `night` (không dùng `ink`, vì `ink` đổi sang màu sáng trong dark).
- Nút xóa/nguy hiểm dùng `bg-danger-solid text-white`; chữ lỗi dùng `text-danger-ink`.
- Không dùng `dark:` rải rác trong component; chỉ dùng cho ngoại lệ (ví dụ đổi icon Sun/Moon).
- Bật `color-scheme: dark` để form control, scrollbar và autofill hiển thị đúng.

**Kiểm tra tương phản (dark):**

| Cặp màu                   | Tỉ lệ    | Kết luận             |
| ------------------------- | -------- | -------------------- |
| `ink` trên `bg`           | ~16 : 1  | Đạt                  |
| `body` trên `bg`          | ~9 : 1   | Đạt cho nội dung dài |
| `muted` trên `bg`         | ~5.5 : 1 | Đạt cho chữ phụ      |
| `brand-ink` trên `bg`     | ~12 : 1  | Đạt cho link         |
| Trắng trên `danger-solid` | ~6.6 : 1 | Đạt cho nút xóa      |

---

## 2. Chữ (Typography)

**Font duy nhất: [Be Vietnam Pro](https://fonts.google.com/specimen/Be+Vietnam+Pro)** — font do người Việt thiết kế, dấu tiếng Việt chuẩn và đẹp, miễn phí. Tải về tự host (`next/font`), không gọi Google lúc chạy.

Độ đậm dùng: **400** (thường), **500** (vừa), **600** (đậm vừa), **700** (đậm). Không dùng độ đậm khác.
Số liệu (lượt xem, thời gian, bảng) bật `font-variant-numeric: tabular-nums`.

| Token     | Cỡ / Line-height | Đậm | Dùng cho                                                                |
| --------- | ---------------- | --- | ----------------------------------------------------------------------- |
| `display` | 34 / 40          | 700 | Lời chào, tiêu đề trang chủ, số lớn trên dashboard                      |
| `h1`      | 28 / 34          | 700 | Tiêu đề trang (large title kiểu iOS)                                    |
| `h2`      | 22 / 28          | 600 | Tiêu đề khu vực                                                         |
| `h3`      | 18 / 24          | 600 | Tiêu đề card                                                            |
| `base`    | 16 / 24          | 400 | Nội dung chính (**không nhỏ hơn 16 trên input** — tránh iPhone tự zoom) |
| `sm`      | 14 / 20          | 400 | Nội dung phụ, mô tả card                                                |
| `caption` | 12 / 16          | 500 | Ngày giờ, nhãn nhỏ, badge                                               |
| `button`  | 15 / 20          | 600 | Chữ trên nút                                                            |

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
| `shadow-glow`    | `0 8px 24px -8px rgba(27,200,220,.55)` — chỉ nút primary                                 |

---

## 4. Icon & hình ảnh

- Bộ icon duy nhất: **Lucide**. Cỡ 20px (mặc định), 24px (thanh điều hướng), 16px (trong badge). Nét `1.75`.
- Màu icon: `ink` (chính) hoặc `muted` (phụ). Icon trong ô màu khu vực dùng trắng (ô đậm) hoặc `ink` (ô cyan).
- ❌ Không dùng emoji trong giao diện.
- Video/ảnh TikTok hiển thị tỉ lệ **9:16**; ảnh bìa bài Skill **16:9**; avatar hình tròn.
- Ảnh luôn có nền `surface` khi đang tải + skeleton.
- Ảnh trong card dùng `radius-md`; ảnh tràn viền (hero, trend) dùng `radius-lg`/`radius-xl`.
- Lớp phủ chữ trên ảnh: gradient từ `ink/90` lên trong suốt; chữ trắng.

---

## 5. Bố cục

| Breakpoint | Rộng     | Bố cục                                                        |
| ---------- | -------- | ------------------------------------------------------------- |
| mặc định   | < 768px  | 1 cột, **thanh tab nổi dưới** (floating glass tab bar)        |
| `md`       | ≥ 768px  | 2 cột lưới card, vẫn thanh tab nổi                            |
| `lg`       | ≥ 1024px | **Sidebar trái 240px** thay thanh tab, nội dung tối đa 1200px |

**Thanh tab dưới (member) — 5 mục, cố định:**
`Trang chủ` · `Học` · `Trend` · `Tải` · `Tôi`
(Admin: thêm mục **Quản trị** trong trang `Tôi` trên mobile; trên desktop là nhóm riêng ở sidebar.)

| Phần tử              | Kích thước                                                               |
| -------------------- | ------------------------------------------------------------------------ |
| Thanh trên (top bar) | cao 56px, kính mờ, viền dưới `glass-line`                                |
| Thanh tab dưới       | cao 64px, cách mép 12px, bo full, kính mờ, `shadow-float` + vùng an toàn |
| Vùng chạm tối thiểu  | **44 × 44px**                                                            |
| Nội dung dưới tab    | chừa ≥ 96px đáy trên mobile                                              |

Nền trang có 2–3 vệt sáng màu (`accent-cyan`, `accent-violet`, `accent-pink`) rất nhạt, mờ, cố định phía sau nội dung. Không ảnh hưởng đọc chữ.

---

## 6. Component (danh sách khóa)

Dựng trên **shadcn/ui** rồi chỉnh theo token. Chỉ dùng các biến thể dưới đây.

| Component                     | Biến thể được phép                                                                                                                                           | Quy định                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| **Button**                    | `primary` (gradient brand, chữ ink, `shadow-glow`) · `secondary` (kính trắng, viền `glass-line`, chữ ink) · `ghost` · `danger` (nền `danger-ink`, chữ trắng) | Bo full. Cao: `sm` 36 · `md` 44 · `lg` 52 · `icon` 44. Nhấn: `scale(.97)`. Loading: spinner thay icon, giữ chiều rộng |
| **Input / Textarea / Select** | 1 kiểu                                                                                                                                                       | Cao 48, nền trắng/80, viền `line`, bo `sm`, chữ 16px, nhãn luôn nằm trên ô, lỗi hiện chữ `danger-ink` bên dưới        |
| **Card**                      | `default` · `glass` · `interactive` (bấm được: nhấc nhẹ + bóng tăng)                                                                                         | Nền trắng/90, viền `glass-line`, bo `lg`, padding 16–20, `shadow-card`                                                |
| **Badge / Tag**               | `neutral` · `brand` · `success` · `warning` · `danger` · `violet` · `pink`                                                                                   | Nền tint + chữ ink tương ứng + viền ring nhạt, bo full, chữ `caption`                                                 |
| **Segmented control**         | 1 kiểu                                                                                                                                                       | Khay `surface` bo full, mục đang chọn là viên trắng nổi `shadow-soft`. Dùng cho tab phụ và bộ lọc 3–5 mục             |
| **Chip**                      | `default` · `active`                                                                                                                                         | Bo full, cao 36. Chip active nền `ink`, chữ trắng. Dùng cho bộ lọc nhanh                                              |
| **Icon tile**                 | cyan · violet · pink · ink                                                                                                                                   | Ô gradient bo `md`, icon 24. Chỉ trang trí, luôn có nhãn chữ đi kèm                                                   |
| **Avatar**                    | 24 · 32 · 40 · 64                                                                                                                                            | Tròn, viền trắng 2px; không có ảnh → chữ cái đầu trên nền `brand-tint`                                                |
| **Bottom sheet**              | 1 kiểu                                                                                                                                                       | Kính mờ, bo trên `lg`, có thanh kéo, `shadow-overlay`                                                                 |
| **Dialog**                    | 1 kiểu                                                                                                                                                       | Chỉ dùng trên desktop và để xác nhận hành động nguy hiểm                                                              |
| **Toast**                     | `success` · `error` · `info`                                                                                                                                 | Kính mờ, bo `md`, hiện giữa phía trên, tự ẩn sau 4 giây                                                               |
| **Tabs**                      | `segmented`                                                                                                                                                  | Dùng segmented control; không dùng tab gạch chân                                                                      |
| **Progress**                  | thanh · vòng                                                                                                                                                 | Gradient brand trên nền `surface`; vòng có tâm chứa số/level                                                          |
| **List row**                  | 1 kiểu                                                                                                                                                       | Cao ≥ 56, icon trong ô tint, tiêu đề + phụ, mũi tên `muted`; nhấn đổi nền `surface`                                   |
| **Skeleton**                  | —                                                                                                                                                            | Nền `surface`, nhấp nháy nhẹ. Luôn dùng khi tải danh sách                                                             |
| **Empty state**               | —                                                                                                                                                            | Icon 40px trong ô tint + 1 câu + (tuỳ chọn) 1 nút                                                                     |
| **Video player**              | 1 kiểu                                                                                                                                                       | Tỉ lệ 9:16 hoặc 16:9, bo `md`, không tự phát tiếng                                                                    |

**Tiếp cận (a11y):** mỗi ô nhập có `<Label htmlFor>`; khi lỗi phải đặt `aria-invalid` và `aria-describedby` trỏ tới `FieldError` có `id` tương ứng; nút chỉ có icon phải có `aria-label`; bottom sheet luôn có title/description (dùng `sr-only` nếu không hiện chữ); app shell có skip-link "Bỏ qua tới nội dung"; trạng thái đang tải dùng `aria-busy`; mọi phần tử bấm được (kể cả link dạng card) có `focus-visible` ring theo token brand.

---

## 7. Chuyển động

- Thời gian: **150ms** (nhấn, hover) · **200ms** (mở sheet, chuyển tab) · **250ms** (chuyển trang) · **300ms** (hero).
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

  /* Thương hiệu */
  --color-brand: #1bc8dc;
  --color-brand-strong: #0fb6cc;
  --color-brand-ink: #067d8c;
  --color-brand-tint: #e3f9fc;
  --color-violet-tint: #ece7ff;
  --color-bg: #f3f6fa;
  --color-ink: #0a0c12;
  --color-body: #475064;
  --color-muted: #7c8698;
  --color-line: #e3e9f1;
  --color-line-soft: #edf1f6;
  --color-surface: #edf1f7;
  --color-surface-2: #e4eaf3;
  --color-white: #ffffff;
  --color-transparent: transparent;
  --color-current: currentColor;

  /* Kính mờ */
  --color-glass: rgb(255 255 255 / 0.66);
  --color-glass-strong: rgb(255 255 255 / 0.82);
  --color-glass-line: rgb(255 255 255 / 0.72);
  --color-scrim: rgb(10 12 18 / 0.35);

  /* Màu nhấn khu vực */
  --color-accent-cyan: #3dd9f0;
  --color-accent-violet: #b57bff;
  --color-accent-pink: #f59cd8;
  --color-pink-tint: #fdebf7;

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
  --color-card: rgb(255 255 255 / 0.9);
  --color-card-soft: rgb(255 255 255 / 0.7);
  --color-card-hover: #ffffff;
  --color-night: #0a0c12;
  --color-night-soft: #475064;
  --color-danger-solid: #b42318;

  /* Chữ */
  --font-sans: "Be Vietnam Pro", system-ui, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;
  --text-display: 34px;
  --text-display--line-height: 40px;
  --text-h1: 28px;
  --text-h1--line-height: 34px;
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

  /* Bo góc */
  --radius-xs: 10px;
  --radius-sm: 14px;
  --radius-md: 18px;
  --radius-lg: 24px;
  --radius-xl: 30px;
  --radius-2xl: 36px;
  --radius-full: 9999px;

  /* Bóng */
  --shadow-soft: 0 1px 2px rgb(16 24 40 / 0.04), 0 8px 24px -12px rgb(16 24 40 / 0.12);
  --shadow-card: 0 1px 2px rgb(16 24 40 / 0.03), 0 12px 32px -16px rgb(16 24 40 / 0.18);
  --shadow-float: 0 8px 32px rgb(16 24 40 / 0.12), 0 2px 8px rgb(16 24 40 / 0.06);
  --shadow-overlay: 0 24px 64px -16px rgb(16 24 40 / 0.24);
  --shadow-glow: 0 8px 24px -8px rgb(27 200 220 / 0.55);

  /* Chuyển động */
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-spring: cubic-bezier(0.34, 1.4, 0.64, 1);
}

/* Dark mode: chỉ override token semantic, giữ nguyên brand */
html.dark {
  color-scheme: dark;
  --color-bg: #0b0f16;
  --color-surface: #151c27;
  --color-surface-2: #1d2634;
  --color-card: rgb(20 27 38 / 0.9);
  --color-card-soft: rgb(20 27 38 / 0.7);
  --color-card-hover: #1a2230;
  --color-ink: #f2f5fa;
  --color-body: #b7c0d0;
  --color-muted: #8b95a7;
  --color-line: #26303f;
  --color-line-soft: #1e2734;
  --color-brand-ink: #5ee6f5;
  --color-brand-tint: #0d2e38;
  --color-violet-tint: #241c3a;
  --color-pink-tint: #35202f;
  --color-glass: rgb(17 23 33 / 0.66);
  --color-glass-strong: rgb(17 23 33 / 0.82);
  --color-glass-line: rgb(255 255 255 / 0.1);
  --color-scrim: rgb(0 0 0 / 0.55);
  --color-success-tint: #0f2e22;
  --color-success-ink: #6ce9a6;
  --color-warning-tint: #33230c;
  --color-warning-ink: #fdb022;
  --color-danger-tint: #3a1512;
  --color-danger-ink: #fda29b;
  --shadow-soft: 0 1px 2px rgb(0 0 0 / 0.4), 0 8px 24px -12px rgb(0 0 0 / 0.5);
  --shadow-card: 0 1px 2px rgb(0 0 0 / 0.35), 0 12px 32px -16px rgb(0 0 0 / 0.55);
  --shadow-float: 0 8px 32px rgb(0 0 0 / 0.45), 0 2px 8px rgb(0 0 0 / 0.3);
  --shadow-overlay: 0 24px 64px -16px rgb(0 0 0 / 0.65);
  --shadow-glow: 0 8px 24px -8px rgb(27 200 220 / 0.35);
}
```

---

## Lịch sử phiên bản

| Version | Ngày       | Thay đổi                                                                                                                                                                     |
| ------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1      | 2026-11-21 | Khóa lần đầu theo bảng màu của chủ dự án                                                                                                                                     |
| v1.1    | 2026-11-21 | Đổi tên cỡ chữ `body`/`body-sm` → `base`/`sm` (tránh trùng màu `body`). Giá trị không đổi                                                                                    |
| v2      | 2026-11-26 | Chuyển sang hướng iOS-inspired / Liquid Glass: nền ambient, kính mờ cho lớp nổi, bo lớn, bóng mềm, segmented control, chip, progress ring. Giữ nguyên bảng màu thương hiệu   |
| v2.1    | 2026-12-02 | Thêm dark mode: token semantic `card`/`card-soft`/`card-hover`, token cố định `night`/`night-soft`/`danger-solid`, override `.dark`, nút đổi giao diện và quy tắc tương phản |
