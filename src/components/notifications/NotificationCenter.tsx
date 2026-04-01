import { useCallback, useEffect, useRef, useState } from "react";
import { HiOutlineBell } from "react-icons/hi";

import { useNotificationsCenter } from "../../context/NotificationsContext";

export default function NotificationCenter() {
  const { items, markRead, markAllRead, remove, unreadCount } =
    useNotificationsCenter();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const onToggle = useCallback(() => setOpen((o) => !o), []);

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={onToggle}
        className="relative flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white transition hover:bg-black/70"
        aria-label="الإشعارات"
      >
        <HiOutlineBell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute end-0 top-[calc(100%+8px)] z-[100] w-[min(100vw-24px,360px)] rounded-xl border border-white/10 bg-neutral-900 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
            <span className="text-sm font-medium text-neutral-300">الإشعارات</span>
            <button
              type="button"
              className="text-xs text-blue-400 hover:underline"
              onClick={() => markAllRead()}
            >
              تعيين كمقروء
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto py-1">
            {items.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-neutral-500">
                لا توجد إشعارات
              </p>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`flex gap-2 border-b border-white/5 px-3 py-2 text-start last:border-b-0 ${
                    !n.read ? "bg-white/5" : ""
                  }`}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-right"
                    onClick={() => {
                      markRead(n.id);
                    }}
                  >
                    <p className="text-xs font-medium text-neutral-400">{n.title}</p>
                    <p className="mt-0.5 text-sm text-neutral-200">{n.body}</p>
                  </button>
                  <button
                    type="button"
                    className="shrink-0 self-start text-xs text-neutral-500 hover:text-red-400"
                    onClick={() => remove(n.id)}
                  >
                    ✕
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
