import { CircleAlert, CircleCheck, MessageCircle, UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";

const SEARCH_KEYWORD = "qphucs";

function ZaloButtons({ zaloUrl, zaloGroupUrl }: { zaloUrl: string; zaloGroupUrl: string }) {
  if (!zaloUrl && !zaloGroupUrl) return null;
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      {zaloUrl ? (
        <Button asChild size="lg" className="sm:flex-1">
          <a href={zaloUrl} target="_blank" rel="noreferrer">
            <MessageCircle aria-hidden />
            Liên hệ Zalo
          </a>
        </Button>
      ) : null}
      {zaloGroupUrl ? (
        <Button asChild size="lg" variant="secondary" className="sm:flex-1">
          <a href={zaloGroupUrl} target="_blank" rel="noreferrer">
            <UsersRound aria-hidden />
            Tham gia nhóm Zalo
          </a>
        </Button>
      ) : null}
    </div>
  );
}

function StepList({ items }: { items: ReactNode[] }) {
  return (
    <ol className="flex flex-col gap-3">
      {items.map((item, index) => (
        <li key={index} className="flex gap-3 text-sm text-body">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-tint text-caption font-bold text-brand-ink">
            {index + 1}
          </span>
          <span className="min-w-0 flex-1 pt-0.5">{item}</span>
        </li>
      ))}
    </ol>
  );
}

function StepHeading({ step, title }: { step: number; title: string }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-caption font-semibold tracking-[0.14em] text-muted uppercase">Bước {step}</p>
      <h2 className="text-h2 font-bold text-ink">{title}</h2>
    </div>
  );
}

function Code({ children }: { children: ReactNode }) {
  return <strong className="font-mono font-bold text-ink">{children}</strong>;
}

export function SignupGuide({
  referralCode,
  zaloUrl,
  zaloGroupUrl,
}: {
  referralCode: string;
  zaloUrl: string;
  zaloGroupUrl: string;
}) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 pt-8 pb-28 sm:px-6 sm:pt-12">
      <section className="flex flex-col gap-4">
        <Badge variant="brand" className="self-start">
          Agency Quang Phúc
        </Badge>
        <h1 className="text-h1 font-bold text-ink sm:text-display">
          Đăng ký làm nhà sáng tạo mẫu CapCut cùng Quang Phúc
        </h1>
        <p className="text-base text-body">
          Team mình là agency Quang Phúc, đang tìm thêm thành viên. Bạn làm theo các bước dưới đây nhé. Bước nào chưa
          hiểu thì nhắn mình, mình hỗ trợ.
        </p>
        <ZaloButtons zaloUrl={zaloUrl} zaloGroupUrl={zaloGroupUrl} />
      </section>

      {referralCode ? (
        <Card className="flex items-center justify-between gap-3 border-brand/40 bg-brand-tint">
          <div className="min-w-0">
            <p className="text-caption font-semibold text-body">Mã giới thiệu team</p>
            <p className="truncate font-mono text-h2 font-bold tracking-[0.08em] text-ink select-all">{referralCode}</p>
            <p className="text-caption text-body">Nhập đúng từng ký tự khi điền form.</p>
          </div>
          <CopyButton text={referralCode} label="Chép" />
        </Card>
      ) : null}

      <section className="flex flex-col gap-4">
        <StepHeading step={1} title="Tìm đại lý trên CapCut" />
        <video
          className="mx-auto aspect-[540/1170] w-full max-w-[240px] rounded-xl border border-line bg-night"
          src="/landing/huong-dan-tim-dai-ly.mp4"
          poster="/landing/huong-dan-tim-dai-ly.jpg"
          controls
          muted
          playsInline
          preload="metadata"
        >
          Trình duyệt của bạn không phát được video.
        </video>
        <Card className="flex flex-col gap-4">
          <StepList
            items={[
              <>Mở CapCut, vào tab Mẫu, bấm ô &quot;Tìm kiếm CapCut&quot;.</>,
              <span key="search" className="flex flex-wrap items-center gap-2">
                <span>
                  Gõ: <Code>{SEARCH_KEYWORD}</Code>
                </span>
                <CopyButton text={SEARCH_KEYWORD} label="Chép" />
              </span>,
              <>Chọn tab &quot;Người dùng&quot;.</>,
              <>
                Chọn tài khoản tên &quot;Vầng&quot; (ID: <Code>{SEARCH_KEYWORD}</Code>, avatar con mèo).
              </>,
              <>Trên trang cá nhân, bấm mục &quot;Đại lý&quot; (nằm cạnh &quot;Bảng vàng thành tích&quot;).</>,
              <>Trang &quot;CapCut&quot; hiện ra. Kéo xuống đến phần &quot;Đăng ký ngay&quot;.</>,
            ]}
          />
        </Card>
      </section>

      <section className="flex flex-col gap-4">
        <StepHeading step={2} title="Kiểm tra form đăng ký" />

        <Card className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Badge variant="success" className="self-start">
              <CircleCheck aria-hidden />
              Trường hợp A
            </Badge>
            <h3 className="text-h3 font-semibold text-ink">Form đã mở</h3>
            <p className="text-sm text-body">
              Màn hình có tiêu đề &quot;Đăng ký ngay&quot; và các ô nhập. Điền lần lượt:
            </p>
          </div>
          <StepList
            items={[
              <>
                <strong className="text-ink">Zalo:</strong> nhập số Zalo của bạn (ô có dấu *, bắt buộc).
              </>,
              <>
                <strong className="text-ink">Liên kết tài khoản TikTok:</strong> liên kết tài khoản TikTok của bạn.
              </>,
              <>
                <strong className="text-ink">Tài khoản mạng xã hội:</strong> ở ô &quot;Chọn&quot;, chọn nền tảng, rồi
                dán link tài khoản vào ô &quot;https://&quot;.
              </>,
              <span key="code" className="flex flex-wrap items-center gap-2">
                <span>
                  <strong className="text-ink">Mã giới thiệu:</strong> nhập <Code>{referralCode}</Code>, đúng từng ký
                  tự.
                </span>
                {referralCode ? <CopyButton text={referralCode} label="Chép" /> : null}
              </span>,
              <>
                Đánh dấu chọn dòng &quot;Tôi đã đọc và xác nhận Tuyên bố miễn trừ trách nhiệm và Thỏa thuận cấp
                phép.&quot;
              </>,
              <>Bấm Gửi. Nút này đang màu xám, nghĩa là cần điền đủ thông tin trước.</>,
              <>Gửi xong, chờ team phản hồi.</>,
            ]}
          />
        </Card>

        <Card className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Badge variant="warning" className="self-start">
              <CircleAlert aria-hidden />
              Trường hợp B
            </Badge>
            <h3 className="text-h3 font-semibold text-ink">Form chưa mở</h3>
            <p className="text-sm text-body">Màn hình hiện thông báo:</p>
            <p className="rounded-md bg-warning-tint px-3 py-2.5 text-sm text-warning-ink">
              &quot;Bạn hiện không thể đăng ký. Để đủ điều kiện đăng ký, vui lòng tạo và xuất thêm video trên
              CapCut.&quot;
            </p>
            <p className="text-sm font-semibold text-ink">Làm nhiệm vụ mở form:</p>
          </div>
          <StepList
            items={[
              <>Dùng mẫu CapCut trong 3 ngày liên tục.</>,
              <>Edit video có dùng hiệu ứng, âm thanh, văn bản.</>,
              <>Làm liên tục 3 ngày.</>,
              <>
                Sau 3 ngày, làm lại Bước 1 để mở lại mục đăng ký, rồi kiểm tra lại form. Nếu thấy màn hình như Trường
                hợp A thì điền form.
              </>,
            ]}
          />
        </Card>
      </section>

      <Card className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <MessageCircle className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
          <div>
            <h2 className="text-h3 font-semibold text-ink">Cần hỗ trợ?</h2>
            <p className="mt-1 text-sm text-body">Nhắn team hoặc nhắn mình, mình hướng dẫn thêm từng bước.</p>
          </div>
        </div>
        <ZaloButtons zaloUrl={zaloUrl} zaloGroupUrl={zaloGroupUrl} />
      </Card>
    </div>
  );
}
