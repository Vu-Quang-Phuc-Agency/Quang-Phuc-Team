"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FieldError, Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toaster";
import {
  CATEGORY_SCOPE_LABEL,
  MAX_CATEGORIES_PER_SCOPE,
  UNCATEGORIZED_LABEL,
  categoryQueryKey,
  type CategoryScope,
} from "@/lib/categories";
import { unwrap } from "@/lib/result";
import {
  createCategoryAction,
  deleteCategoryAction,
  listManagedCategoriesAction,
  moveCategoryAction,
  renameCategoryAction,
} from "../actions";

/** Content queries that show category names; refreshed after every change. */
const CONTENT_QUERY_KEYS: Record<CategoryScope, string[][]> = {
  guide: [["guides"], ["guides-admin"], ["guide"]],
  material: [["materials"], ["materials-admin"], ["material"]],
  article: [["articles"], ["articles-admin"], ["article"]],
  trend: [["trends"], ["trend-queue"]],
};

/** "Danh mục" button + sheet where admins add, rename, reorder and delete the categories of one area. */
export function CategoryManager({ scope }: { scope: CategoryScope }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string; error?: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["categories-admin", scope],
    queryFn: async () => unwrap(await listManagedCategoriesAction({ scope })),
    enabled: open,
  });
  const rows = query.data ?? [];

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["categories-admin", scope] }),
      queryClient.invalidateQueries({ queryKey: categoryQueryKey(scope) }),
      ...CONTENT_QUERY_KEYS[scope].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    ]);
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    setCreating(true);
    const result = await createCategoryAction({ scope, name });
    setCreating(false);
    if (!result.ok) {
      setCreateError(result.error.fields?.name ?? result.error.message);
      return;
    }
    setName("");
    setCreateError(null);
    toast.success(`Đã thêm danh mục "${result.data.name}".`);
    await refresh();
  }

  async function saveRename() {
    if (!editing) return;
    setBusyId(editing.id);
    const result = await renameCategoryAction({ id: editing.id, name: editing.name });
    setBusyId(null);
    if (!result.ok) {
      setEditing({ ...editing, error: result.error.fields?.name ?? result.error.message });
      return;
    }
    setEditing(null);
    toast.success("Đã đổi tên danh mục.");
    await refresh();
  }

  async function move(id: string, direction: "up" | "down") {
    setBusyId(id);
    const result = await moveCategoryAction({ id, direction });
    setBusyId(null);
    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    await refresh();
  }

  async function remove(id: string) {
    setBusyId(id);
    const result = await deleteCategoryAction({ id });
    setBusyId(null);
    setConfirmDelete(null);
    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    toast.success("Đã xóa danh mục.");
    await refresh();
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setEditing(null);
          setConfirmDelete(null);
          setCreateError(null);
        }
      }}
      title={`Danh mục · ${CATEGORY_SCOPE_LABEL[scope]}`}
      description={`Xóa danh mục thì nội dung bên trong chuyển về "${UNCATEGORIZED_LABEL}".`}
      trigger={
        <Button variant="secondary">
          <Tags aria-hidden />
          Danh mục
        </Button>
      }
    >
      <form onSubmit={(event) => void create(event)} className="flex flex-col gap-1.5">
        <div className="flex gap-2">
          <Input
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setCreateError(null);
            }}
            placeholder="Tên danh mục mới"
            aria-label="Tên danh mục mới"
            aria-invalid={createError ? true : undefined}
            maxLength={40}
          />
          <Button type="submit" loading={creating} disabled={!name.trim() || rows.length >= MAX_CATEGORIES_PER_SCOPE}>
            <Plus aria-hidden />
            Thêm
          </Button>
        </div>
        <FieldError>{createError ?? undefined}</FieldError>
      </form>

      <div className="mt-4">
        {query.isPending ? (
          <Skeleton className="h-32 w-full rounded-lg" />
        ) : query.isError ? (
          <p role="alert" className="text-sm text-danger-ink">
            {query.error.message}
          </p>
        ) : rows.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line p-4 text-center text-sm text-muted">
            Chưa có danh mục nào. Mọi nội dung đang ở &quot;{UNCATEGORIZED_LABEL}&quot;.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
            {rows.map((row, index) => (
              <li key={row.id} className="flex flex-col gap-2 p-3">
                {editing?.id === row.id ? (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex gap-2">
                      <Input
                        value={editing.name}
                        onChange={(event) => setEditing({ id: row.id, name: event.target.value })}
                        aria-label={`Tên mới cho danh mục ${row.name}`}
                        aria-invalid={editing.error ? true : undefined}
                        maxLength={40}
                        autoFocus
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            void saveRename();
                          }
                          if (event.key === "Escape") setEditing(null);
                        }}
                      />
                      <Button
                        size="icon"
                        aria-label="Lưu tên"
                        loading={busyId === row.id}
                        disabled={!editing.name.trim()}
                        onClick={() => void saveRename()}
                      >
                        <Check aria-hidden />
                      </Button>
                      <Button size="icon" variant="secondary" aria-label="Hủy" onClick={() => setEditing(null)}>
                        <X aria-hidden />
                      </Button>
                    </div>
                    <FieldError>{editing.error}</FieldError>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-ink">{row.name}</p>
                      <p className="text-caption text-muted">{row.itemCount} mục</p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Đưa ${row.name} lên`}
                      disabled={index === 0 || busyId !== null}
                      onClick={() => void move(row.id, "up")}
                    >
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Đưa ${row.name} xuống`}
                      disabled={index === rows.length - 1 || busyId !== null}
                      onClick={() => void move(row.id, "down")}
                    >
                      <ArrowDown aria-hidden />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Đổi tên ${row.name}`}
                      onClick={() => {
                        setConfirmDelete(null);
                        setEditing({ id: row.id, name: row.name });
                      }}
                    >
                      <Pencil aria-hidden />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Xóa ${row.name}`}
                      onClick={() => {
                        setEditing(null);
                        setConfirmDelete(row.id);
                      }}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                )}
                {confirmDelete === row.id ? (
                  <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md bg-danger-tint p-2.5">
                    <p className="flex-1 text-sm text-danger-ink">
                      Xóa &quot;{row.name}&quot;?{" "}
                      {row.itemCount > 0 ? `${row.itemCount} mục sẽ chuyển về "${UNCATEGORIZED_LABEL}".` : ""}
                    </p>
                    <Button size="sm" variant="secondary" onClick={() => setConfirmDelete(null)}>
                      Không
                    </Button>
                    <Button size="sm" variant="danger" loading={busyId === row.id} onClick={() => void remove(row.id)}>
                      Xóa
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
