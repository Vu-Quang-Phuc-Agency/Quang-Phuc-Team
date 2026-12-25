"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui/toaster";
import type { Result } from "@/lib/errors";
import type { RefreshResult } from "../schemas";

type Progress = { done: number; total: number };

/** Calls the batch action until everything due is refreshed. Runs only while the page stays open. */
export function useRefreshTemplates(
  refresh: (input: Record<string, never>) => Promise<Result<RefreshResult>>,
  upToDateMessage: string,
) {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<Progress | null>(null);
  const stopped = useRef(false);

  useEffect(() => {
    stopped.current = false;
    return () => {
      stopped.current = true;
    };
  }, []);

  async function run() {
    stopped.current = false;
    let done = 0;
    let failed = 0;
    let total = 0;
    setProgress({ done: 0, total: 0 });
    try {
      while (!stopped.current) {
        const result = await refresh({});
        if (!result.ok) {
          toast.error(result.error.message);
          return;
        }
        const batch = result.data;
        if (total === 0) total = batch.processed + batch.remaining;
        done += batch.processed;
        failed += batch.failed;
        setProgress({ done: Math.min(done, total), total });
        if (batch.processed > 0 && batch.failed === batch.processed) {
          toast.error("CapCut chưa phản hồi. Số cũ vẫn được giữ, hãy thử lại sau.");
          return;
        }
        if (batch.processed === 0 || batch.remaining === 0 || done >= total) break;
      }
      if (total === 0) toast.info(upToDateMessage);
      else if (stopped.current) toast.info(`Đã dừng sau ${done}/${total} mẫu. Lần sau sẽ làm tiếp phần còn lại.`);
      else if (failed > 0) toast.info(`Đã cập nhật ${done - failed} mẫu, ${failed} mẫu chưa đọc được và giữ số cũ.`);
      else toast.success(`Đã cập nhật ${done} mẫu.`);
    } catch {
      toast.error("Mất kết nối khi đang cập nhật. Bấm lại để làm tiếp.");
    } finally {
      setProgress(null);
      await queryClient.invalidateQueries({ queryKey: ["templates"] });
    }
  }

  return {
    progress,
    run,
    stop: () => {
      stopped.current = true;
    },
  };
}
