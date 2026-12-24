import { formatBirthDate, regionLabel } from "@/lib/creator-fields";
import type { ApplicationDetails, ApplicationField } from "./schemas";

/** Human-readable value of one application field. */
export function applicationFieldValue(field: ApplicationField, details: ApplicationDetails): string {
  if (field === "birthDate") return formatBirthDate(details.birthDate);
  if (field === "region") return regionLabel(details.region) ?? "";
  return details[field];
}
