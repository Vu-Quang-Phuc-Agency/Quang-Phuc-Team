"use client";
import { useQuery } from "@tanstack/react-query";
import { Label, Select } from "@/components/ui/input";
import { categoryQueryKey, UNCATEGORIZED_LABEL, type CategoryOption } from "@/lib/categories";
import { unwrap } from "@/lib/result";
import { listMaterialCategoriesAction } from "../actions";

const EMPTY: CategoryOption[] = [];

/** Material categories in admin order (shared cache with the "Danh mục" manager). */
export function useMaterialCategories() {
  const query = useQuery({
    queryKey: categoryQueryKey("material"),
    queryFn: async () => unwrap(await listMaterialCategoriesAction({})),
    staleTime: 60_000,
  });
  return { categories: query.data ?? EMPTY, isPending: query.isPending };
}

/** Category dropdown used wherever an admin sets a material's category. Empty value = "Chưa phân loại". */
export function CategoryPicker({
  id,
  value,
  onChange,
  label = "Danh mục",
  disabled,
  className,
}: {
  id: string;
  value: string | null;
  onChange: (value: string | null) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}) {
  const { categories } = useMaterialCategories();
  return (
    <div className={className}>
      <Label htmlFor={id}>{label}</Label>
      <Select
        id={id}
        value={value ?? ""}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">{UNCATEGORIZED_LABEL}</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </Select>
    </div>
  );
}
