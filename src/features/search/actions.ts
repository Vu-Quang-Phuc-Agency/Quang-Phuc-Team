"use server";
import { action } from "@/lib/action";
import { searchSchema } from "./schemas";
import { searchContent } from "./service";

export const searchAction = action({
  schema: searchSchema,
  handler: (input) => searchContent(input.q),
});
