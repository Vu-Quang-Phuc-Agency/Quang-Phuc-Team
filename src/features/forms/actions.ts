"use server";
import { action } from "@/lib/action";
import { writeAudit } from "@/lib/audit";
import { setThongtinFormSettings } from "@/lib/form-settings";
import { emit } from "@/lib/realtime";
import { formSettingsSchema } from "./schemas";

export const updateFormSettingsAction = action({
  schema: formSettingsSchema,
  permission: "form:manage",
  handler: async (input, { user }) => {
    await setThongtinFormSettings(input);
    await writeAudit({
      actorId: user.id,
      action: "form.settings_updated",
      targetType: "settings",
      targetId: "thongtin_forms",
      meta: { mode: input.mode },
    });
    await emit("form.updated", {});
    return { mode: input.mode };
  },
});
