"use server";
import { action } from "@/lib/action";
import { emptySchema, idSchema, submitForMemberSchema, submitTemplatesSchema, userIdSchema } from "./schemas";
import {
  confirmChannel,
  getMyTemplates,
  getRanking,
  listChannelsForAdmin,
  listMembersForTemplates,
  listMemberTemplates,
  refreshMyTemplates,
  refreshTeamTemplates,
  removeChannel,
  removeMyTemplate,
  removeTemplateAsAdmin,
  submitTemplates,
  submitTemplatesForMember,
} from "./service";

export const getMyTemplatesAction = action({
  schema: emptySchema,
  permission: "template:submit",
  handler: (_input, { user }) => getMyTemplates(user.id),
});

export const submitTemplatesAction = action({
  schema: submitTemplatesSchema,
  permission: "template:submit",
  handler: (input, { user }) => submitTemplates(user, input.links),
});

export const removeMyTemplateAction = action({
  schema: idSchema,
  permission: "template:submit",
  handler: (input, { user }) => removeMyTemplate(user, input.id),
});

export const refreshMyTemplatesAction = action({
  schema: emptySchema,
  permission: "template:submit",
  handler: (_input, { user }) => refreshMyTemplates(user.id),
});

export const getRankingAction = action({
  schema: emptySchema,
  permission: "template:submit",
  handler: () => getRanking(),
});

export const listChannelsAction = action({
  schema: emptySchema,
  permission: "template:manage",
  handler: () => listChannelsForAdmin(),
});

export const listMemberTemplatesAction = action({
  schema: userIdSchema,
  permission: "template:manage",
  handler: (input) => listMemberTemplates(input.userId),
});

export const confirmChannelAction = action({
  schema: userIdSchema,
  permission: "template:manage",
  handler: (input, { user }) => confirmChannel(user, input.userId),
});

export const removeChannelAction = action({
  schema: userIdSchema,
  permission: "template:manage",
  handler: (input, { user }) => removeChannel(user, input.userId),
});

export const removeTemplateAction = action({
  schema: idSchema,
  permission: "template:manage",
  handler: (input, { user }) => removeTemplateAsAdmin(user, input.id),
});

export const refreshTeamTemplatesAction = action({
  schema: emptySchema,
  permission: "template:manage",
  handler: () => refreshTeamTemplates(),
});

export const listMembersForTemplatesAction = action({
  schema: emptySchema,
  permission: "template:manage",
  handler: () => listMembersForTemplates(),
});

export const submitTemplatesForMemberAction = action({
  schema: submitForMemberSchema,
  permission: "template:manage",
  handler: (input, { user }) => submitTemplatesForMember(user, input.userId, input.links),
});
