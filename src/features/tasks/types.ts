import type { TaskStatus } from "./schemas";

export type TaskItem = {
  id: string;
  title: string;
  brief: string;
  status: TaskStatus;
  assigneeId: string;
  assigneeName: string;
  assigneeImage: string | null;
  trendId: string | null;
  trendTitle: string | null;
  trendUrl: string | null;
  referenceUrl: string | null;
  dueAt: Date | null;
  submissionUrl: string | null;
  submissionNote: string;
  submittedAt: Date | null;
  reviewNote: string;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type TaskCounts = {
  todo: number;
  submitted: number;
  rejected: number;
  approved: number;
  cancelled: number;
  all: number;
};

export type TaskAssignee = {
  id: string;
  name: string;
  username: string | null;
  image: string | null;
  role: string;
};

export type TaskTrendOption = {
  id: string;
  title: string;
  type: "capcut_edit" | "sound";
  url: string;
};
