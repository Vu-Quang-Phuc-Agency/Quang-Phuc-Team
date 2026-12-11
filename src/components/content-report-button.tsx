"use client";
import { Flag } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toaster";
import { createReportAction } from "@/features/reports/actions";
import { REPORT_TARGET_LABEL } from "@/features/reports/schemas";

type TargetType = "guide" | "material" | "article" | "skill" | "other";

export function ContentReportButton({
  targetType,
  targetId,
  targetTitle,
  targetHref,
}: {
  targetType: TargetType;
  targetId: string;
  targetTitle: string;
  targetHref: string;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const result = await createReportAction({
        targetType,
        targetId,
        targetTitle,
        targetHref,
        message,
      });
      if (!result.ok) {
        setError(result.error.fields?.message ?? result.error.message);
        return;
      }
      toast.success("Đã gửi báo lỗi. Cảm ơn bạn!");
      setMessage("");
      setOpen(false);
    } catch {
      setError("Không gửi được báo lỗi. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <Flag aria-hidden />
        Báo lỗi
      </Button>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (!busy) {
            setOpen(next);
            setError(null);
          }
        }}
        title="Báo lỗi nội dung"
        description={`${REPORT_TARGET_LABEL[targetType]}: ${targetTitle}`}
      >
        <div className="flex flex-col gap-3">
          <Textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={5}
            maxLength={1000}
            placeholder="Mô tả lỗi bạn gặp phải: link hỏng, nội dung sai, video không phát được..."
            aria-label="Nội dung báo lỗi"
            aria-invalid={Boolean(error)}
          />
          <p className="text-caption text-muted">{message.trim().length}/1000 ký tự · tối thiểu 10 ký tự</p>
          {error ? (
            <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
              {error}
            </p>
          ) : null}
          <Button
            type="button"
            className="w-full"
            loading={busy}
            disabled={message.trim().length < 10}
            onClick={submit}
          >
            Gửi báo lỗi
          </Button>
        </div>
      </Sheet>
    </>
  );
}
