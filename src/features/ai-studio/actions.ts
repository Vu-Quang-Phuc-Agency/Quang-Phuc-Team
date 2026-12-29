"use server";
import { z } from "zod";
import { action } from "@/lib/action";
import { conversationIdSchema, generateImageSchema, generationIdSchema, sendChatSchema } from "./schemas";
import {
  deleteConversation,
  deleteGeneration,
  generateImageForUser,
  getAiStudioStatus,
  getConversationMessages,
  listMyConversations,
  listMyGenerations,
  sendChatMessage,
} from "./service";

export const getAiStudioStatusAction = action({
  schema: z.object({}),
  permission: "ai:use",
  handler: (_input, { user }) => getAiStudioStatus(user),
});

export const listAiConversationsAction = action({
  schema: z.object({}),
  permission: "ai:use",
  handler: (_input, { user }) => listMyConversations(user.id),
});

export const getAiMessagesAction = action({
  schema: conversationIdSchema,
  permission: "ai:use",
  handler: (input, { user }) => getConversationMessages(user.id, input.conversationId),
});

export const deleteAiConversationAction = action({
  schema: conversationIdSchema,
  permission: "ai:use",
  handler: (input, { user }) => deleteConversation(user.id, input.conversationId),
});

export const sendAiChatAction = action({
  schema: sendChatSchema,
  permission: "ai:use",
  handler: (input, { user }) => sendChatMessage(user, input),
});

export const generateAiImageAction = action({
  schema: generateImageSchema,
  permission: "ai:use",
  handler: (input, { user }) => generateImageForUser(user, input),
});

export const listAiGenerationsAction = action({
  schema: z.object({}),
  permission: "ai:use",
  handler: (_input, { user }) => listMyGenerations(user.id),
});

export const deleteAiGenerationAction = action({
  schema: generationIdSchema,
  permission: "ai:use",
  handler: (input, { user }) => deleteGeneration(user.id, input.id),
});
