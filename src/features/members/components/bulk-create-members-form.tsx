"use client";
import { useQueryClient } from "@tanstack/react-query";
import { ListPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Label, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { bulkCreateMembers } from "../actions";
import { BULK_MEMBER_LIMIT } from "../schemas";

type BulkRow = { username: string; name?: string; phone?: string };
type BulkResult = Awaited<ReturnType<typeof bulkCreateMembers>>;

const SEPARATOR = /\s*[,;|\t]\s*/;

function parseRows(text: string): BulkRow[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [rawUsername = "", rawName = "", rawPhone = ""] = line.split(SEPARATOR);
      const username = rawUsername.trim().replace(/^@/, "").toLowerCase();
      const name = rawName.trim();
      const phone = rawPhone.trim();
      return { username, name: name || undefined, phone: phone || undefined };
    });
}

function CredentialsResult({
  result,
  onReset,
  onDone,
}: {
  result: BulkResult;
  onReset: () => void;
  onDone?: () => void;
}) {
  if (!result.ok) {
    return (
      <p role="alert" className="rounded-md bg-danger-tint px-3 py-2 text-sm text-danger-ink">
        {result.error.message}
      </p>
    );
  }

  const { created, failed } = result.data;
  const credentials = [
    "Tên đăng nhập\tHọ tên\tMật khẩu tạm",
    ...created.map((member) => `${member.username}\t${member.name}\t${member.tempPassword}`),
  ].join("\n");

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg border border-brand/20 bg-brand-tint p-4 shadow-soft">
        <p className="text-sm font-semibold text-ink">Đã tạo {created.length} tài khoản</p>
        <p className="mt-1 text-caption text-body">
          Mật khẩu tạm chỉ hiển thị một lần. Sao chép và gửi cho từng thành viên trước khi đóng cửa sổ này.
        </p>
      </div>

      {created.length > 0 ? (
        <>
          <div className="overflow-hidden rounded-md border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface text-caption text-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Tên đăng nhập
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Mật khẩu tạm
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {created.map((member) => (
                  <tr key={member.id}>
                    <td className="px-3 py-2 font-medium text-ink">
                      {member.username}
                      <span className="block text-caption text-muted">{member.name}</span>
                    </td>
                    <td className="px-3 py-2 font-mono font-semibold tracking-wide text-ink">{member.tempPassword}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <CopyButton text={credentials} label="Sao chép tất cả" />
        </>
      ) : null}

      {failed.length > 0 ? (
        <div className="rounded-md border border-danger/25 bg-danger-tint p-3">
          <p className="text-sm font-semibold text-danger-ink">{failed.length} tài khoản chưa tạo được</p>
          <ul className="mt-2 flex flex-col gap-1 text-caption text-danger-ink">
            {failed.map((row, index) => (
              <li key={`${row.username}-${index}`}>
                <span className="font-semibold">@{row.username}</span>: {row.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <Button variant="secondary" size="lg" className="w-full" onClick={onReset}>
          <ListPlus aria-hidden />
          Tạo danh sách khác
        </Button>
        {onDone ? (
          <Button size="lg" className="w-full" onClick={onDone}>
            Xong
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function BulkCreateMembersForm({ onDone }: { onDone?: () => void }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [result, setResult] = useState<BulkResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const rows = useMemo(() => parseRows(text), [text]);
  const tooMany = rows.length > BULK_MEMBER_LIMIT;

  if (result) {
    return (
      <CredentialsResult
        result={result}
        onReset={() => {
          setResult(null);
          setText("");
        }}
        onDone={onDone}
      />
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (rows.length === 0) {
          toast.error("Dán ít nhất một tên đăng nhập.");
          return;
        }
        if (tooMany) {
          toast.error(`Mỗi lần tạo tối đa ${BULK_MEMBER_LIMIT} tài khoản.`);
          return;
        }
        setSubmitting(true);
        try {
          const response = await bulkCreateMembers({ rows });
          setResult(response);
          if (response.ok) {
            toast.success(`Đã tạo ${response.data.created.length} tài khoản.`);
            await queryClient.invalidateQueries({ queryKey: ["members"] });
          } else {
            toast.error(response.error.message);
          }
        } catch {
          toast.error("Không tạo được danh sách. Vui lòng thử lại.");
        } finally {
          setSubmitting(false);
        }
      }}
    >
      <div>
        <Label htmlFor="bulk-members">Danh sách tài khoản</Label>
        <Textarea
          id="bulk-members"
          rows={8}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={"minhanh, Minh Anh, 0901234567\nbaongoc, Bảo Ngọc\ntuananh"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby="bulk-members-hint bulk-members-count"
        />
        <p id="bulk-members-hint" className="mt-1 text-caption text-muted">
          Mỗi dòng: tên đăng nhập, họ tên (không bắt buộc), số điện thoại (không bắt buộc). Tất cả được tạo với vai trò
          thành viên.
        </p>
        <p
          id="bulk-members-count"
          className={tooMany ? "mt-1 text-caption font-semibold text-danger-ink" : "mt-1 text-caption text-muted"}
        >
          {rows.length}/{BULK_MEMBER_LIMIT} tài khoản
          {tooMany ? " — vượt giới hạn mỗi lần." : ""}
        </p>
      </div>

      <Button type="submit" size="lg" loading={submitting} className="w-full" disabled={rows.length === 0 || tooMany}>
        Tạo {rows.length > 0 ? rows.length : ""} tài khoản
      </Button>
    </form>
  );
}
