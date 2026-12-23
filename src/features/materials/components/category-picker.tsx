"use client";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { MATERIAL_CATEGORIES, MATERIAL_CATEGORY_LABEL, type MaterialCategory } from "../schemas";

const OPTIONS = MATERIAL_CATEGORIES.map((value) => ({ value, label: MATERIAL_CATEGORY_LABEL[value] }));

/** Two-way "Ảnh người / Ảnh cảnh" switch used wherever an admin sets a material's category. */
export function CategoryPicker({
  value,
  onChange,
  label = "Loại ảnh",
  className,
}: {
  value: MaterialCategory;
  onChange: (value: MaterialCategory) => void;
  label?: string;
  className?: string;
}) {
  return <SegmentedControl label={label} options={OPTIONS} value={value} onChange={onChange} className={className} />;
}
