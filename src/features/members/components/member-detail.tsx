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
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { Input, Label } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import { AUDIT_LABELS } from "@/lib/audit-labels";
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
  syncMemberChannel,
} from "../actions";
import { CredentialsPanel } from "./credentials-panel";
import { EditMemberForm } from "./edit-member-form";

const STATUS_LABEL = { active: "Đang làm", paused: "Tạm nghỉ", left: "Đã nghỉ" } as const;
const DOWNLOAD_KIND_LABEL = { video: "Video", audio: "Nhạc", image: "Ảnh" } as const;

export function MemberDetail({
  id,
  viewerId,
  viewerIsOwner,
}: {
  id: string;
  viewerId: string;
  viewerIsOwner: boolean;
}) {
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

  const { member, channels, learning, downloads, history } = query.data;
  const isSelf = member.id === viewerId;
  const isOwnerTarget = member.role === "owner";
  const canManage = !isSelf && !isOwnerTarget && (viewerIsOwner || member.role !== "admin");
  // Lock and delete also reach other owners when the viewer is an owner (docs/01-scope.md M2).
  const canRemove = canManage || (!isSelf && isOwnerTarget && viewerIsOwner);
  const roleLabel = isRole(member.role) ? ROLE_LABELS[member.role] : "";
  const currentLevel = learning.levels.find((l) => l.id === learning.currentLevelId) ?? null;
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

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard
          label="Level hiện tại"
          value={currentLevel ? `L${currentLevel.number}` : "—"}
          hint={currentLevel?.name ?? "Chưa có lộ trình"}
        />
        <StatCard
          label="Bài đã học"
          value={`${learning.stats.completed}/${learning.stats.published}`}
          hint={`${learning.stats.saved} bài đã lưu`}
        />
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
            <dt className="text-muted">ID CapCut</dt>
            <dd className="max-w-[60%] truncate text-right font-medium text-ink" title={member.capcutId ?? undefined}>
              {member.capcutId ?? "Chưa có"}
            </dd>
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

      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-h3 font-semibold text-ink">Tiến độ học</h2>
          {currentLevel ? (
            <Badge variant="brand">
              Level {currentLevel.number}: {currentLevel.name}
            </Badge>
          ) : null}
        </div>

        {learning.levels.length === 0 ? (
          <p className="text-sm text-muted">Chưa có lộ trình học nào.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {learning.levels.map((level) => {
              const pct = level.requiredTotal > 0 ? (level.requiredDone / level.requiredTotal) * 100 : 100;
              return (
                <li key={level.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-medium text-ink">
                      Level {level.number}: {level.name}
                    </span>
                    <span className="shrink-0 text-caption text-muted tabular-nums">
                      {level.requiredDone}/{level.requiredTotal} bài
                    </span>
                  </div>
                  <Progress
                    value={pct}
                    label={`Tiến độ level ${level.number}`}
                    className={level.unlocked ? undefined : "opacity-40"}
                  />
                  {!level.unlocked ? <p className="text-caption text-muted">Chưa mở khóa</p> : null}
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-ink">Bài học gần đây</h3>
          {learning.recentCompleted.length === 0 ? (
            <p className="text-sm text-muted">Chưa hoàn thành bài học nào.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {learning.recentCompleted.map((skill) => (
                <li key={skill.id}>
                  <Link
                    href={`/learn/${skill.slug}` as Route}
                    className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm"
                  >
                    <span className="min-w-0 truncate font-medium text-ink">{skill.title}</span>
                    <span className="shrink-0 text-caption text-muted">
                      {skill.levelNumber ? `L${skill.levelNumber} · ` : ""}
                      {skill.completedAt ? formatRelative(skill.completedAt) : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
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
                Xóa hẳn khỏi hệ thống cùng tiến độ học, kênh TikTok, lịch sử tải và thông báo. Không thể khôi phục. Nội
                dung người này đã đăng vẫn được giữ lại.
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
            <EditMemberForm
              member={{ ...member, role: member.role }}
              canChangeRole={viewerIsOwner}
              canChangeStatus
              onDone={() => setEditing(false)}
            />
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
