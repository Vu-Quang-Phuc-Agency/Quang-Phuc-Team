"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { EVENT_TYPES } from "@/lib/realtime-events";

/**
 * Opens one SSE connection per tab and refreshes cached data when the server emits an event.
 * Events carry ids only; the client refetches what it needs.
 */
export function RealtimeBridge() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const source = new EventSource("/api/events");
    let opened = false;
    source.onopen = () => {
      // Events sent while the connection was down (sleeping phone, web restart) are lost: refresh what is on screen.
      if (opened) void queryClient.invalidateQueries();
      opened = true;
    };
    source.onmessage = (event) => {
      let type: string;
      try {
        type = (JSON.parse(event.data) as { type: string }).type;
      } catch {
        return;
      }
      if (!(EVENT_TYPES as readonly string[]).includes(type)) return;
      if (type.startsWith("member.")) {
        void queryClient.invalidateQueries({ queryKey: ["members"] });
        void queryClient.invalidateQueries({ queryKey: ["member"] });
      }
      if (type.startsWith("notification.")) {
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      }
      if (type.startsWith("trend.")) {
        void queryClient.invalidateQueries({ queryKey: ["trends"] });
        void queryClient.invalidateQueries({ queryKey: ["trend-queue"] });
      }
      if (type.startsWith("template.")) {
        void queryClient.invalidateQueries({ queryKey: ["templates"] });
      }
      if (type.startsWith("guide.")) {
        void queryClient.invalidateQueries({ queryKey: ["guides"] });
        void queryClient.invalidateQueries({ queryKey: ["guide"] });
        void queryClient.invalidateQueries({ queryKey: ["guides-admin"] });
      }
      if (type.startsWith("material.")) {
        void queryClient.invalidateQueries({ queryKey: ["materials"] });
        void queryClient.invalidateQueries({ queryKey: ["material"] });
        void queryClient.invalidateQueries({ queryKey: ["materials-admin"] });
      }
      if (type.startsWith("article.")) {
        void queryClient.invalidateQueries({ queryKey: ["articles"] });
        void queryClient.invalidateQueries({ queryKey: ["article"] });
        void queryClient.invalidateQueries({ queryKey: ["articles-admin"] });
      }
      if (type.startsWith("category.")) {
        void queryClient.invalidateQueries({ queryKey: ["categories"] });
      }
      if (type.startsWith("report.")) {
        void queryClient.invalidateQueries({ queryKey: ["reports-admin"] });
      }
      if (type.startsWith("application.")) {
        void queryClient.invalidateQueries({ queryKey: ["applications-admin"] });
        void queryClient.invalidateQueries({ queryKey: ["application"] });
        void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      }
      if (type.startsWith("feedback.")) {
        void queryClient.invalidateQueries({ queryKey: ["feedback-admin"] });
        void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      }
      if (
        type.startsWith("guide.") ||
        type.startsWith("material.") ||
        type.startsWith("article.") ||
        type.startsWith("report.")
      ) {
        void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      }
    };
    return () => source.close();
  }, [queryClient]);

  return null;
}
