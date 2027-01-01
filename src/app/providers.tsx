"use client";
import { useEffect, type ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      // Some in-app browsers refuse service workers; the web works the same without one.
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);
  return <>{children}</>;
}
