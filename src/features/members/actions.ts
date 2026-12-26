"use server";
import { action } from "@/lib/action";
import {
  addMemberChannelRecord,
  createMemberRecord,
  createMembersFromList,
  deleteMemberRecord,
  getMemberDetail,
  listMemberRows,
  removeMemberChannelRecord,
  resetMemberPasswordRecord,
  setMemberAvatarRecord,
  setMemberBannedRecord,
  setMemberRoleRecord,
  syncMemberChannelRecord,
  updateMemberRecord,
} from "./service";
import {
  addMemberChannelSchema,
  bulkCreateMembersSchema,
  createMemberSchema,
  listMembersSchema,
  memberIdSchema,
  removeMemberChannelSchema,
  setBannedSchema,
  setRoleSchema,
  setMemberAvatarSchema,
  syncMemberChannelSchema,
  updateMemberSchema,
} from "./schemas";

export const createMember = action({
  schema: createMemberSchema,
  permission: "member:manage",
  handler: (input, { user }) => createMemberRecord({ ...input, actorId: user.id }),
});

export const bulkCreateMembers = action({
  schema: bulkCreateMembersSchema,
  permission: "member:manage",
  handler: (input, { user }) => createMembersFromList({ rows: input.rows, actorId: user.id }),
});

export const listMembers = action({
  schema: listMembersSchema,
  permission: "member:manage",
  handler: (input) => listMemberRows(input),
});

export const getMember = action({
  schema: memberIdSchema,
  permission: "member:manage",
  handler: (input) => getMemberDetail(input.id),
});

export const updateMember = action({
  schema: updateMemberSchema,
  permission: "member:manage",
  handler: ({ id, ...patch }, { user }) => updateMemberRecord(user, { id, ...patch }),
});

export const setMemberBanned = action({
  schema: setBannedSchema,
  permission: "member:manage",
  handler: (input, { user }) => setMemberBannedRecord(user, input.id, input.banned),
});

export const resetMemberPassword = action({
  schema: memberIdSchema,
  permission: "member:manage",
  handler: (input, { user }) => resetMemberPasswordRecord(user, input.id),
});

export const deleteMember = action({
  schema: memberIdSchema,
  permission: "member:manage",
  handler: (input, { user }) => deleteMemberRecord(user, input.id),
});

export const addMemberChannel = action({
  schema: addMemberChannelSchema,
  permission: "member:manage",
  handler: (input, { user }) => addMemberChannelRecord(user, input),
});

export const syncMemberChannel = action({
  schema: syncMemberChannelSchema,
  permission: "member:manage",
  handler: (input, { user }) => syncMemberChannelRecord(user, input),
});

export const removeMemberChannel = action({
  schema: removeMemberChannelSchema,
  permission: "member:manage",
  handler: (input, { user }) => removeMemberChannelRecord(user, input),
});

export const setMemberAvatar = action({
  schema: setMemberAvatarSchema,
  permission: "member:manage",
  handler: (input, { user }) => setMemberAvatarRecord(user, input),
});

export const setMemberRole = action({
  schema: setRoleSchema,
  permission: "member:manage",
  handler: (input, { user }) => setMemberRoleRecord(user, input.id, input.role),
});
