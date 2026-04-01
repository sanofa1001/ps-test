import { useEffect, useRef } from "react";

import { notify } from "../lib/notify";
import { notifyApi } from "../services/api";

export function useAppNotifications() {
  // Use ref to ensure listeners are only added once, preventing duplicates
  const listenerSetRef = useRef(false);

  useEffect(() => {
    // Skip if listeners are already set up
    if (listenerSetRef.current) return;
    listenerSetRef.current = true;

    const onAppNotify = (
      _e: unknown,
      p: { type: string; title: string; body: string }
    ) => {
      const icon = p.type === "debt-created" ? "🧾" : "🥤";
      notify.message(`${p.title}: ${p.body}`, icon);
    };

    const onSessionEnded = (
      _: unknown,
      p: { PlayStationID: number; PlayStationName: string }
    ) => {
      notify.success(`انتهت جلسة الجهاز ${p.PlayStationName}`);
    };

    window.ipcRenderer.on("app-notification", onAppNotify);
    window.ipcRenderer.on("session-ended", onSessionEnded);

    const interval = setInterval(async () => {
      try {
        const alerts = await notifyApi.tick();
        for (const a of alerts) {
          if (a.type === "session-hour") {
            notify.message(`تذكير: الجلسة وصلت ساعة — ${a.PlayStationName}`, "⏱️");
          }
        }
      } catch {
        /* ignore */
      }
    }, 45_000);

    return () => {
      clearInterval(interval);
      // Use .off() for more reliable cleanup
      window.ipcRenderer.off("app-notification", onAppNotify);
      window.ipcRenderer.off("session-ended", onSessionEnded);
      // Reset ref to allow re-initialization if component remounts
      listenerSetRef.current = false;
    };
  }, []);
}
