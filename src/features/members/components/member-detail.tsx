"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Camera,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  LockOpen,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CredentialsPanel } from "@/components/credentials-panel";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { Input, Label } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { AUDIT_LABELS } from "@/lib/audit-labels";
import { formatBirthDate, regionLabel } from "@/lib/creator-fields";
import { formatCompact, formatDate, formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import { ROLE_LABELS, isRole } from "@/lib/permissions";
import { unwrap } from "@/lib/result";
import { uploadFile } from "@/lib/upload";
import {
  addMemberChannel,
  deleteMember,
  getMember,
  removeMemberChannel,
  resetMemberPassword,
  setMemberAvatar,
  setMemberBanned,
  setMemberRole,
  syncMemberChannel,
} from "../actions";
import { EditMemberForm } from "./edit-member-form";

const STATUS_LABEL = { active: "Đang làm", paused: "Tạm nghỉ", left: "Đã nghỉ" } as const;
const DOWNLOAD_KIND_LABEL = { video: "Video", audio: "Nhạc", image: "Ảnh" } as const;

export function MemberDetail({ id, viewerId }: { id: string; viewerId: string }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [banOpen, setBanOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const [resetResult, setResetResult] = useState<{ username: string; tempPassword: string } | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [channelHandle, setChannelHandle] = useState("");
  const [addingChannel, setAddingChannel] = useState(false);
  const [syncingChannelId, setSyncingChannelId] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const query = useQuery({
    queryKey: ["member", id],
    queryFn: async () => unwrap(await getMember({ id })),
  });

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-36 w-full rounded-lg" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <Card>
        <p role="alert" className="text-sm text-danger-ink">
          {query.error.message}
        </p>
      </Card>
    );
  }

  const { member, channels, downloads, history } = query.data;
  const isSelf = member.id === viewerId;
  // Every admin manages every account except their own (docs/01-scope.md §3).
  const canManage = !isSelf;
  const canRemove = canManage;
  const roleLabel = isRole(member.role) ? ROLE_LABELS[member.role] : "";
  const failedDownloads = downloads.stats.total - downloads.stats.ok;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["member", id] });
    void queryClient.invalidateQueries({ queryKey: ["members"] });
  };

  const changeAvatar = async (file: File) => {
    setUploadingAvatar(true);
    try {
      const uploaded = await uploadFile(file, "avatar");
      const result = await setMemberAvatar({ id, fileId: uploaded.id });
      if (!result.ok) throw new Error(result.error.message);
      toast.success("Đã đổi ảnh đại diện.");
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không đổi được ảnh. Hãy thử lại.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/admin/members"
        className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold text-brand-ink transition-colors hover:border-brand/30"
      >
        <ArrowLeft className="size-4" aria-hidden /> Danh sách
      </Link>

      <Card className="overflow-hidden p-0">
        <div className="relative h-24 border-b border-line bg-brand-tint">
          <div aria-hidden className="absolute -top-8 -right-6 size-28 rounded-full bg-brand/10" />
          <div className="absolute top-3 right-3 flex flex-wrap justify-end gap-1.5">
            {member.banned ? (
              <Badge variant="danger">Đã khóa</Badge>
            ) : (
              <Badge variant="success">{STATUS_LABEL[member.status]}</Badge>
            )}
          </div>
        </div>
        <div className="px-4 pb-4">
          <div className="relative -mt-8 flex items-end gap-3">
            <div className="relative">
              <Avatar name={member.name} src={member.image} size={64} className="ring-4" />
              {member.isOnline ? (
                <span
                  className="absolute right-0 bottom-0 size-3.5 rounded-full border-2 border-card bg-success"
                  role="img"
                  aria-label="Đang online"
                />
              ) : null}
            </div>
            <div className="min-w-0 flex-1 pb-1">
              <h1 className="truncate text-h3 font-bold text-ink">{member.name}</h1>
              <p className="truncate text-sm text-muted">@{member.username}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="brand">{roleLabel}</Badge>
            <Badge>Vào team {formatDate(member.joinedAt)}</Badge>
            <Badge variant={member.mustChangePassword ? "warning" : "neutral"}>
              {member.mustChangePassword ? "Chưa đổi mật khẩu tạm" : "Đã đổi mật khẩu"}
            </Badge>
            <Badge variant={member.mustCompleteProfile ? "warning" : "neutral"}>
              {member.mustCompleteProfile ? "Chưa hoàn thiện hồ sơ" : "Đã hoàn thiện hồ sơ"}
            </Badge>
          </div>
        </div>
      </Card>

      {canRemove ? (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {canManage ? (
              <>
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  <Pencil aria-hidden />
                  Sửa thông tin
                </Button>
                <Button variant="secondary" loading={uploadingAvatar} onClick={() => avatarInputRef.current?.click()}>
                  <Camera aria-hidden />
                  Đổi ảnh
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setResetResult(null);
                    setResetOpen(true);
                  }}
                >
                  <KeyRound aria-hidden />
                  Đặt lại mật khẩu
                </Button>
              </>
            ) : null}
            <Button variant={member.banned ? "secondary" : "danger"} onClick={() => setBanOpen(true)}>
              {member.banned ? <LockOpen aria-hidden /> : <Lock aria-hidden />}
              {member.banned ? "Mở khóa" : "Ngừng hoạt động"}
            </Button>
          </div>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void changeAvatar(file);
              e.target.value = "";
            }}
          />
        </>
      ) : null}

      <RoleCard memberId={member.id} memberName={member.name} role={member.role} isSelf={isSelf} onChanged={refresh} />

      <div className="grid grid-cols-2 gap-2">
        <StatCard
          label="Lượt tải"
          value={formatNumber(downloads.stats.total)}
          hint={`${downloads.stats.ok} thành công · ${failedDownloads} lỗi`}
        />
        <StatCard
          label="Kênh TikTok"
          value={String(channels.length)}
          hint={channels.length > 0 ? "Đang theo dõi" : "Chưa có kênh"}
        />
      </div>

      <Card className="flex flex-col gap-3">
        <h2 className="text-h3 font-semibold text-ink">Thông tin</h2>
        <dl className="flex flex-col divide-y divide-line">
          <div className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt className="text-muted">Số điện thoại</dt>
            <dd className="font-medium text-ink">{member.phone ?? "Chưa có"}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt className="text-muted">Email</dt>
            <dd
              className="max-w-[60%] truncate text-right font-medium text-ink"
              title={member.contactEmail ?? undefined}
            >
              {member.contactEmail ? (
                <a href={`mailto:${member.contactEmail}`} className="text-brand-ink hover:underline">
                  {member.contactEmail}
                </a>
              ) : (
                "Chưa có"
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt className="text-muted">Facebook</dt>
            <dd className="font-medium text-ink">
              {member.facebookUrl ? (
                <a
                  href={member.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-ink hover:underline"
                >
                  Mở trang
                </a>
              ) : (
                "Chưa có"
              )}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt className="text-muted">CapCut ID</dt>
            <dd className="max-w-[60%] truncate text-right font-medium text-ink" title={member.capcutId ?? undefined}>
              {member.capcutId ?? "Chưa có"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt className="text-muted">CapCut UID</dt>
            <dd className="font-medium text-ink">{member.capcutUid ?? "Chưa có"}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt className="text-muted">Ngày sinh</dt>
            <dd className="font-medium text-ink">{member.birthDate ? formatBirthDate(member.birthDate) : "Chưa có"}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt className="text-muted">Khu vực</dt>
            <dd className="font-medium text-ink">{regionLabel(member.region) ?? "Chưa có"}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt className="text-muted">Ngày vào team</dt>
            <dd className="font-medium text-ink">{formatDate(member.joinedAt)}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt className="text-muted">Lần cuối online</dt>
            <dd className="font-medium text-ink">
              {member.lastSeenAt ? formatRelative(member.lastSeenAt) : "Chưa đăng nhập"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2 text-sm">
            <dt className="text-muted">Tạo tài khoản</dt>
            <dd className="font-medium text-ink">{formatDate(member.createdAt)}</dd>
          </div>
        </dl>
        {member.adminNote ? <p className="rounded-md bg-surface/70 p-3 text-sm text-body">{member.adminNote}</p> : null}
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-h3 font-semibold text-ink">Kênh TikTok</h2>
        {channels.length === 0 ? (
          <p className="text-sm text-muted">Chưa có kênh nào.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {channels.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2">
                <a
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 text-sm font-semibold text-brand-ink"
                >
                  <Avatar name={c.displayName ?? c.username} src={c.avatarUrl} size={40} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">@{c.username}</span>
                    <span className="truncate text-caption font-normal text-muted">
                      {c.displayName ?? "Chưa có hồ sơ"}
                      {c.followerCount !== null ? ` · ${formatCompact(c.followerCount)} follower` : ""}
                    </span>
                  </span>
                  <ExternalLink className="size-4 shrink-0" aria-hidden />
                </a>
                {canManage ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Cập nhật hồ sơ @${c.username}`}
                    loading={syncingChannelId === c.id}
                    disabled={syncingChannelId !== null}
                    onClick={async () => {
                      setSyncingChannelId(c.id);
                      const result = await syncMemberChannel({ userId: id, channelId: c.id });
                      setSyncingChannelId(null);
                      if (!result.ok) toast.error(result.error.message);
                      else {
                        toast.success("Đã cập nhật hồ sơ TikTok.");
                        refresh();
                      }
                    }}
                  >
                    <RefreshCw className="text-muted" aria-hidden />
                  </Button>
                ) : null}
                {canManage ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Xóa kênh @${c.username}`}
                    onClick={async () => {
                      const result = await removeMemberChannel({ userId: id, channelId: c.id });
                      if (!result.ok) toast.error(result.error.message);
                      else refresh();
                    }}
                  >
                    <Trash2 className="text-muted" aria-hidden />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {canManage ? (
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!channelHandle.trim()) return;
              setAddingChannel(true);
              const result = await addMemberChannel({ userId: id, username: channelHandle });
              setAddingChannel(false);
              if (!result.ok) {
                toast.error(result.error.fields?.username ?? result.error.message);
                return;
              }
              if (result.data.profileSynced) toast.success("Đã thêm kênh TikTok.");
              else toast.info("Đã thêm kênh nhưng chưa lấy được hồ sơ TikTok.");
              setChannelHandle("");
              refresh();
            }}
          >
            <Input
              aria-label="Tên kênh TikTok"
              placeholder="@tenkenh"
              autoCapitalize="none"
              autoCorrect="off"
              value={channelHandle}
              onChange={(e) => setChannelHandle(e.target.value)}
              className="rounded-full"
            />
            <Button type="submit" variant="secondary" loading={addingChannel} className="shrink-0">
              <Plus aria-hidden />
              Thêm
            </Button>
          </form>
        ) : null}
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-h3 font-semibold text-ink">Lịch sử tải</h2>
          <Link href="/admin/downloads" className="text-sm font-semibold text-brand-ink">
            Xem tất cả
          </Link>
        </div>
        <p className="text-caption text-muted">
          {downloads.stats.total} lượt · {downloads.stats.ok} thành công · {failedDownloads} lỗi
        </p>
        {downloads.recent.length === 0 ? (
          <p className="text-sm text-muted">Chưa có lượt tải nào.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {downloads.recent.map((row) => (
              <li key={row.id} className="flex items-start gap-3 py-2">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xs bg-surface text-ink">
                  <Download className="size-4" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-medium text-ink">
                      {row.title || row.author || "Không tên"}
                    </span>
                    <Badge variant={row.status === "ok" ? "success" : "danger"}>
                      {row.status === "ok" ? DOWNLOAD_KIND_LABEL[row.kind] : "Lỗi"}
                    </Badge>
                  </div>
                  <span className="text-caption text-muted">{formatDateTime(row.createdAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-h3 font-semibold text-ink">Lịch sử hoạt động</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted">Chưa có hoạt động nào.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {history.map((h) => (
              <li key={h.id} className="flex items-start gap-3 rounded-md px-1 py-2">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand ring-4 ring-brand-tint" aria-hidden />
                <div className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium text-ink">{AUDIT_LABELS[h.action] ?? h.action}</span>
                  <span className="text-caption text-muted">
                    {h.actorName ?? "Hệ thống"} · {formatDateTime(h.createdAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {canRemove ? (
        <>
          <Card className="flex flex-col gap-3 border-danger/30">
            <div>
              <h2 className="text-h3 font-semibold text-danger-ink">Xóa tài khoản vĩnh viễn</h2>
              <p className="mt-1 text-sm text-body">
                Xóa hẳn khỏi hệ thống cùng kênh TikTok, lịch sử tải và thông báo. Không thể khôi phục. Nội dung người
                này đã đăng vẫn được giữ lại.
              </p>
              <p className="mt-1 text-sm text-muted">
                Chỉ muốn tạm cho nghỉ? Dùng nút Ngừng hoạt động — tài khoản và dữ liệu vẫn còn, mở lại được.
              </p>
            </div>
            <Button
              variant="danger"
              onClick={() => {
                setDeleteConfirmText("");
                setDeleteOpen(true);
              }}
            >
              <Trash2 aria-hidden />
              Xóa vĩnh viễn
            </Button>
          </Card>
        </>
      ) : null}

      {canRemove ? (
        <>
          <ConfirmSheet
            open={banOpen}
            onOpenChange={setBanOpen}
            title={member.banned ? "Mở khóa tài khoản?" : "Ngừng hoạt động tài khoản?"}
            description={
              member.banned
                ? `${member.name} sẽ đăng nhập lại được.`
                : `${member.name} sẽ bị đăng xuất và không đăng nhập được cho đến khi được mở khóa. Tài khoản và dữ liệu vẫn được giữ nguyên.`
            }
            confirmLabel={member.banned ? "Mở khóa" : "Ngừng hoạt động"}
            danger={!member.banned}
            onConfirm={async () => {
              const result = await setMemberBanned({ id, banned: !member.banned });
              if (result.ok) refresh();
              return result.ok ? { ok: true } : { ok: false, message: result.error.message };
            }}
          />

          <ConfirmSheet
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            title="Xóa vĩnh viễn tài khoản?"
            description={`${member.name} sẽ bị xóa hẳn khỏi hệ thống. Thao tác này không thể hoàn tác.`}
            confirmLabel="Xóa vĩnh viễn"
            danger
            onConfirm={async () => {
              if (deleteConfirmText.trim().toLowerCase() !== (member.username ?? "").toLowerCase()) {
                return { ok: false, message: "Tên đăng nhập không khớp." };
              }
              const result = await deleteMember({ id });
              if (!result.ok) return { ok: false, message: result.error.message };
              toast.success("Đã xóa tài khoản.");
              void queryClient.invalidateQueries({ queryKey: ["members"] });
              router.push("/admin/members");
              return { ok: true };
            }}
          >
            <div className="mb-4 flex flex-col gap-1.5">
              <Label htmlFor="delete-confirm">
                Gõ <span className="font-semibold">{member.username}</span> để xác nhận
              </Label>
              <Input
                id="delete-confirm"
                autoComplete="off"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
              />
            </div>
          </ConfirmSheet>
        </>
      ) : null}

      {canManage ? (
        <>
          <Sheet open={editing} onOpenChange={setEditing} title="Sửa thông tin">
            <EditMemberForm member={member} canChangeStatus onDone={() => setEditing(false)} />
          </Sheet>

          <Sheet
            open={resetOpen}
            onOpenChange={(next) => {
              setResetOpen(next);
              if (!next) setResetResult(null);
            }}
            title="Đặt lại mật khẩu"
            description={resetResult ? undefined : `Tạo mật khẩu tạm mới cho ${member.name}.`}
          >
            {resetResult ? (
              <div className="flex flex-col gap-4">
                <CredentialsPanel username={resetResult.username} tempPassword={resetResult.tempPassword} />
                <Button size="lg" className="w-full" onClick={() => setResetOpen(false)}>
                  Xong
                </Button>
              </div>
            ) : (
              <ResetPasswordStep
                onConfirm={async () => {
                  const result = await resetMemberPassword({ id });
                  if (!result.ok) return { ok: false as const, message: result.error.message };
                  setResetResult(result.data);
                  refresh();
                  return { ok: true as const };
                }}
                onCancel={() => setResetOpen(false)}
              />
            )}
          </Sheet>
        </>
      ) : null}
    </div>
  );
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-3">
      <p className="text-caption font-semibold text-muted">{label}</p>
      <p className="mt-1 text-h3 font-bold text-ink tabular-nums">{value}</p>
      {hint ? <p className="mt-0.5 truncate text-caption text-muted">{hint}</p> : null}
    </Card>
  );
}

/** Confirm step for the reset sheet. Kept separate so the result step can replace it in the same sheet. */
function ResetPasswordStep({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => Promise<{ ok: true } | { ok: false; message: string }>;
  onCancel: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">
        Mật khẩu cũ sẽ không dùng được nữa, và thành viên sẽ bị đăng xuất khỏi mọi thiết bị.
      </p>
      {error ? (
        <p role="alert" className="rounded-sm bg-danger-tint px-3 py-2 text-sm text-danger-ink">
          {error}
        </p>
      ) : null}
      <Button
        variant="danger"
        size="lg"
        loading={pending}
        className="w-full"
        onClick={async () => {
          setPending(true);
          setError(null);
          const result = await onConfirm();
          setPending(false);
          if (!result.ok) setError(result.message);
        }}
      >
        Đặt lại mật khẩu
      </Button>
      <Button variant="secondary" size="lg" className="w-full" disabled={pending} onClick={onCancel}>
        Hủy
      </Button>
    </div>
  );
}

const ROLE_OPTIONS = [
  { value: "member", label: "Thành viên" },
  { value: "admin", label: "Admin" },
] as const;

/** 🔒 Admin / Thành viên switch (docs/01-scope.md §3). Admins get every right; nobody changes their own role. */
function RoleCard({
  memberId,
  memberName,
  role,
  isSelf,
  onChanged,
}: {
  memberId: string;
  memberName: string;
  role: "admin" | "member";
  isSelf: boolean;
  onChanged: () => void;
}) {
  const [next, setNext] = useState<"admin" | "member" | null>(null);
  return (
    <Card className="flex flex-col gap-3">
      <div>
        <h2 className="text-h3 font-semibold text-ink">Quyền</h2>
        <p className="mt-0.5 text-sm text-body">
          {isSelf
            ? "Bạn không tự đổi quyền của mình được. Nhờ một admin khác nếu cần."
            : "Admin có toàn quyền: quản lý thành viên, nội dung, cài đặt và đặt quyền cho người khác."}
        </p>
      </div>
      {isSelf ? null : (
        <SegmentedControl
          label="Quyền của thành viên"
          options={ROLE_OPTIONS}
          value={role}
          onChange={(value) => {
            if (value !== role) setNext(value);
          }}
        />
      )}
      <ConfirmSheet
        open={next !== null}
        onOpenChange={(open) => (open ? null : setNext(null))}
        title={next === "admin" ? `Cấp quyền Admin cho ${memberName}?` : `Gỡ quyền Admin của ${memberName}?`}
        description={
          next === "admin"
            ? "Người này sẽ có toàn quyền như bạn, kể cả khóa, xóa và đổi quyền của admin khác."
            : "Người này trở về quyền Thành viên và không vào được khu vực Quản trị nữa."
        }
        confirmLabel={next === "admin" ? "Cấp quyền Admin" : "Gỡ quyền Admin"}
        danger={next === "member"}
        onConfirm={async () => {
          if (!next) return { ok: true };
          const result = await setMemberRole({ id: memberId, role: next });
          if (!result.ok) return { ok: false, message: result.error.message };
          toast.success(next === "admin" ? `${memberName} đã là Admin.` : `${memberName} đã về quyền Thành viên.`);
          onChanged();
          return { ok: true };
        }}
      />
    </Card>
  );
}
