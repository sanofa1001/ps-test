import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { LOW_STOCK_THRESHOLD } from "../../common/constants";
import { notify } from "../lib/notify";
import { productsApi } from "../services/api";

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: number;
  priority: 'low' | 'normal' | 'high' | 'critical';
};

type NotificationsContextValue = {
  items: AppNotification[];
  markRead: (id: string) => void;
  markAllRead: () => void;
  remove: (id: string) => void;
  unreadCount: number;
  refreshLowStock: () => Promise<void>;
  criticalStockItems: AppNotification[];
};

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const alertedRef = useRef<Set<number>>(new Set());
  const criticalAlertedRef = useRef<Set<number>>(new Set());

  const refreshLowStock = useCallback(async () => {
    try {
      const products = await productsApi.list();

      for (const p of products) {
        if (p.quantity > LOW_STOCK_THRESHOLD || p.quantity <= 0) {
          alertedRef.current.delete(p.ProductID);
        }
        if (p.quantity > 0) {
          criticalAlertedRef.current.delete(p.ProductID);
        }
      }

      setItems((current) => {
        const readMap = new Map(
          current
            .filter((n) => n.id.startsWith("low-stock-"))
            .map((n) => [n.id, { read: n.read, createdAt: n.createdAt, priority: n.priority }])
        );

        const manual = current.filter((n) => !n.id.startsWith("low-stock-"));
        const lowRows: AppNotification[] = [];

        for (const p of products) {
          // Critical: Stock = 0
          if (p.quantity === 0) {
            const id = `critical-stock-${p.ProductID}`;
            if (!criticalAlertedRef.current.has(p.ProductID)) {
              criticalAlertedRef.current.add(p.ProductID);
              // notify.error() already plays notification sound - don't duplicate
              notify.error(`🚨 المنتج ${p.name} نفد من المخزون!`);
            }
            lowRows.push({
              id,
              title: "🚨 نفاد المخزون",
              body: `${p.name} — الكمية: 0`,
              read: false,
              createdAt: Date.now(),
              priority: 'critical',
            });
            continue;
          }

          // Warning: Stock <= 5
          if (p.quantity <= LOW_STOCK_THRESHOLD) {
            const id = `low-stock-${p.ProductID}`;
            const prev = readMap.get(id);

            if (!alertedRef.current.has(p.ProductID)) {
              alertedRef.current.add(p.ProductID);
              // notify.warning() already plays notification sound - don't duplicate
              notify.warning(
                `المنتج ${p.name} قرب يخلص (الكمية: ${p.quantity})`
              );
            }

            lowRows.push({
              id,
              title: "مخزون منخفض",
              body: `${p.name} — الكمية: ${p.quantity}`,
              read: prev?.read ?? false,
              createdAt: prev?.createdAt ?? Date.now(),
              priority: 'high',
            });
          }
        }

        return [...manual, ...lowRows];
      });
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void refreshLowStock();
    const id = window.setInterval(() => void refreshLowStock(), 60_000); // Increased from 30s to 60s
    return () => window.clearInterval(id);
  }, [refreshLowStock]);

  const markRead = useCallback((id: string) => {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllRead = useCallback(() => {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((n) => n.id !== id));
    const pid = Number(id.replace("low-stock-", "").replace("critical-stock-", ""));
    if (!Number.isNaN(pid)) {
      alertedRef.current.delete(pid);
      criticalAlertedRef.current.delete(pid);
    }
  }, []);

  const unreadCount = useMemo(
    () => items.filter((n) => !n.read).length,
    [items]
  );

  const criticalStockItems = useMemo(
    () => items.filter((n) => n.priority === 'critical'),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      markRead,
      markAllRead,
      remove,
      unreadCount,
      refreshLowStock,
      criticalStockItems,
    }),
    [items, markRead, markAllRead, remove, unreadCount, refreshLowStock, criticalStockItems]
  );

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotificationsCenter() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) {
    throw new Error("useNotificationsCenter outside NotificationsProvider");
  }
  return ctx;
}
