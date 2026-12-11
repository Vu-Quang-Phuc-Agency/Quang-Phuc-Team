"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Images, RefreshCw, ShieldCheck, UsersRound } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { setPinterestBoardUrlAction } from "@/features/materials/actions";
import { unwrap } from "@/lib/result";
import { getOwnerSettingsAction, setContactUrlAction, setTeamInfoAction } from "../actions";

function ContactLinkCard({ initialValue }: { initialValue: string }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState(initialValue);
  const [pending, setPending] = useState(false);

  return (
    <Card className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-semibold text-ink">Link liên hệ công khai</p>
        <p className="mt-1 text-caption text-body">
          Hiển thị trong khối liên hệ nhanh, phần CTA và chân trang. Hỗ trợ https://, tel: và mailto:. Để trống để ẩn
          nút.
        </p>
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          const result = await setContactUrlAction({ value });
          setPending(false);
          if (result.ok) {
            setValue(result.data.value);
            toast.success(result.data.value ? "Đã lưu link liên hệ." : "Đã ẩn nút liên hệ.");
            await queryClient.invalidateQueries({ queryKey: ["owner-settings"] });
          } else toast.error(result.error.message);
        }}
      >
        <div className="min-w-0 flex-1">
          <Label htmlFor="contact-url">Link liên hệ</Label>
          <Input
            id="contact-url"
            type="text"
            inputMode="url"
            autoComplete="url"
            maxLength={500}
            placeholder="https://zalo.me/…"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
        <Button type="submit" loading={pending} className="sm:w-auto">
          Lưu link
        </Button>
      </form>
    </Card>
  );
}

function TeamInfoCard({
  initialValue,
}: {
  initialValue: {
    agcCode: string;
    referralCode: string;
    facebookUrl: string;
    zaloUrl: string;
    threadsUrl: string;
  };
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(initialValue);
  const [pending, setPending] = useState(false);

  const setField = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-brand-tint-strong text-ink">
          <UsersRound className="size-4" aria-hidden />
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">Thông tin team AGC</p>
          <p className="mt-1 text-caption text-body">
            Mã AGC, mã giới thiệu và các kênh liên hệ hiển thị trong khối “Gia nhập team AGC” trên trang chủ. Để trống
            link để ẩn nút tương ứng.
          </p>
        </div>
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          const result = await setTeamInfoAction(form);
          setPending(false);
          if (result.ok) {
            setForm(result.data);
            toast.success("Đã lưu thông tin team AGC.");
            await queryClient.invalidateQueries({ queryKey: ["owner-settings"] });
          } else toast.error(result.error.message);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="agc-code">Mã AGC</Label>
            <Input
              id="agc-code"
              maxLength={50}
              placeholder="CCNV0165"
              value={form.agcCode}
              onChange={(event) => setField("agcCode", event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="referral-code">Mã giới thiệu</Label>
            <Input
              id="referral-code"
              maxLength={50}
              placeholder="YDFMM3RI"
              value={form.referralCode}
              onChange={(event) => setField("referralCode", event.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="facebook-url">Link Facebook</Label>
            <Input
              id="facebook-url"
              type="text"
              inputMode="url"
              autoComplete="url"
              maxLength={500}
              placeholder="https://www.facebook.com/..."
              value={form.facebookUrl}
              onChange={(event) => setField("facebookUrl", event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="zalo-url">Link Zalo</Label>
            <Input
              id="zalo-url"
              type="text"
              inputMode="url"
              autoComplete="url"
              maxLength={500}
              placeholder="https://zalo.me/..."
              value={form.zaloUrl}
              onChange={(event) => setField("zaloUrl", event.target.value)}
            />
          </div>
        </div>
        <div>
          <Label htmlFor="threads-url">Link Threads</Label>
          <Input
            id="threads-url"
            type="text"
            inputMode="url"
            autoComplete="url"
            maxLength={500}
            placeholder="https://www.threads.com/@qphucs"
            value={form.threadsUrl}
            onChange={(event) => setField("threadsUrl", event.target.value)}
          />
        </div>
        <Button type="submit" loading={pending} className="self-start">
          Lưu thông tin team
        </Button>
      </form>
    </Card>
  );
}

function PinterestBoardCard({ initialValue }: { initialValue: string }) {
  const queryClient = useQueryClient();
  const [value, setValue] = useState(initialValue);
  const [pending, setPending] = useState(false);

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-brand-tint-strong text-ink">
          <Images className="size-4" aria-hidden />
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">Nguồn Pinterest tự động</p>
          <p className="mt-1 text-caption text-body">
            Ảnh từ link Pinterest này sẽ được lấy tự động vào Kho tư liệu khi admin bấm “Đồng bộ Pinterest”. Ảnh trùng
            được bỏ qua.
          </p>
        </div>
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          const result = await setPinterestBoardUrlAction({ value });
          setPending(false);
          if (result.ok) {
            setValue(result.data.value);
            toast.success(result.data.value ? "Đã lưu link Pinterest." : "Đã tắt đồng bộ Pinterest.");
            await queryClient.invalidateQueries({ queryKey: ["owner-settings"] });
          } else toast.error(result.error.message);
        }}
      >
        <div className="min-w-0 flex-1">
          <Label htmlFor="pinterest-board-url">Link Pinterest</Label>
          <Input
            id="pinterest-board-url"
            type="text"
            inputMode="url"
            autoComplete="url"
            maxLength={500}
            placeholder="https://pin.it/... hoặc https://www.pinterest.com/username/board/"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
        <Button type="submit" loading={pending} className="sm:w-auto">
          Lưu link
        </Button>
      </form>
    </Card>
  );
}

export function OwnerSettings() {
  const query = useQuery({
    queryKey: ["owner-settings"],
    queryFn: async () => unwrap(await getOwnerSettingsAction({})),
  });

  if (query.isPending) return <Skeleton className="h-40 w-full rounded-lg" />;
  if (query.isError) {
    return (
      <p role="alert" className="text-sm text-danger-ink">
        {query.error.message}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Cài đặt"
        description="Chỉ chủ team thấy mục này."
        action={
          <Badge variant="brand">
            <ShieldCheck aria-hidden /> Owner
          </Badge>
        }
      />
      <ContactLinkCard initialValue={query.data.contactUrl} />
      <TeamInfoCard
        initialValue={{
          agcCode: query.data.agcCode,
          referralCode: query.data.referralCode,
          facebookUrl: query.data.facebookUrl,
          zaloUrl: query.data.zaloUrl,
          threadsUrl: query.data.threadsUrl,
        }}
      />
      <PinterestBoardCard initialValue={query.data.pinterestBoardUrl} />
      <Card className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xs bg-brand-tint-strong text-ink">
          <RefreshCw className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ink">Quét trend thủ công</h2>
          <p className="text-caption text-body">Admin bấm “Quét ngay” trong trang Trend; không chạy worker nền.</p>
        </div>
      </Card>
    </div>
  );
}
