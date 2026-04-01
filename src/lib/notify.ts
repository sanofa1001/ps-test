import toast from "react-hot-toast";

import { playNotificationSound } from "../hooks/useNotificationSound";

export const notify = {
  success: (msg: string) => {
    console.log("[Notify] Success:", msg);
    playNotificationSound("success");
    toast.success(msg);
  },
  error: (msg: string | unknown) => {
    const errorMsg = typeof msg === "string" ? msg : msg instanceof Error ? msg.message : String(msg);
    console.error("[Notify] Error:", errorMsg);
    playNotificationSound("error");
    toast.error(errorMsg);
  },
  warning: (msg: string) => {
    console.warn("[Notify] Warning:", msg);
    playNotificationSound("warning");
    toast(msg, { icon: "⚠️" });
  },
  message: (msg: string, icon?: string) => {
    console.log("[Notify] Message:", msg);
    playNotificationSound("warning");
    toast(msg, icon ? { icon } : undefined);
  },
} as const;

