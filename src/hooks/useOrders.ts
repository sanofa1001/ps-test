import { useCallback, useEffect, useMemo, useState } from "react";

import type { ProductRow } from "../types";

export type OrderLine = {
  productId: number;
  name: string;
  price: number;
  qty: number;
};

type OrdersStore = Record<string, OrderLine[]>;

const STORAGE_KEY = "ps-dashboard-orders:v2";

function readStore(): OrdersStore {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};

    const parsed = JSON.parse(raw) as OrdersStore;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeStore(store: OrdersStore) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore local storage write failures in renderer.
  }
}

function normalizeKey(deviceId: number | null) {
  return deviceId == null ? "unknown" : String(deviceId);
}

export function useOrders(deviceId: number | null) {
  const deviceKey = normalizeKey(deviceId);
  const [store, setStore] = useState<OrdersStore>(() => readStore());

  useEffect(() => {
    writeStore(store);
  }, [store]);

  const orders = useMemo(() => store[deviceKey] ?? [], [deviceKey, store]);

  const setOrders = useCallback(
    (next: OrderLine[] | ((current: OrderLine[]) => OrderLine[])) => {
      setStore((currentStore) => {
        const currentOrders = currentStore[deviceKey] ?? [];
        const nextOrders =
          typeof next === "function" ? next(currentOrders) : next;

        if (nextOrders.length === 0) {
          if (!(deviceKey in currentStore)) return currentStore;

          const rest = { ...currentStore };
          delete rest[deviceKey];
          return rest;
        }

        return {
          ...currentStore,
          [deviceKey]: nextOrders,
        };
      });
    },
    [deviceKey]
  );

  const addOrder = useCallback(
    (product: ProductRow) => {
      if (product.quantity <= 0) {
        return false;
      }

      let added = true;
      setOrders((currentOrders) => {
        const index = currentOrders.findIndex(
          (line) => line.productId === product.ProductID
        );

        if (index >= 0) {
          const existingLine = currentOrders[index];
          if (existingLine.qty >= product.quantity) {
            added = false;
            return currentOrders;
          }

          const next = [...currentOrders];
          next[index] = { ...existingLine, qty: existingLine.qty + 1 };
          return next;
        }

        return [
          ...currentOrders,
          {
            productId: product.ProductID,
            name: product.name,
            price: product.price,
            qty: 1,
          },
        ];
      });

      return added;
    },
    [setOrders]
  );

  const incrementOrder = useCallback(
    (product: ProductRow) => {
      if (product.quantity <= 0) {
        return false;
      }

      let increased = true;
      setOrders((currentOrders) => {
        const index = currentOrders.findIndex(
          (line) => line.productId === product.ProductID
        );
        if (index < 0) {
          increased = false;
          return currentOrders;
        }

        const currentLine = currentOrders[index];
        if (currentLine.qty >= product.quantity) {
          increased = false;
          return currentOrders;
        }

        const next = [...currentOrders];
        next[index] = { ...currentLine, qty: currentLine.qty + 1 };
        return next;
      });

      return increased;
    },
    [setOrders]
  );

  const decrementOrder = useCallback(
    (productId: number) => {
      setOrders((currentOrders) => {
        const currentLine = currentOrders.find(
          (line) => line.productId === productId
        );
        if (!currentLine) return currentOrders;

        if (currentLine.qty <= 1) {
          return currentOrders.filter((line) => line.productId !== productId);
        }

        return currentOrders.map((line) =>
          line.productId === productId
            ? { ...line, qty: line.qty - 1 }
            : line
        );
      });
    },
    [setOrders]
  );

  const removeOrder = useCallback(
    (productId: number) => {
      setOrders((currentOrders) =>
        currentOrders.filter((line) => line.productId !== productId)
      );
    },
    [setOrders]
  );

  const clearOrders = useCallback(() => {
    setOrders([]);
  }, [setOrders]);

  const ordersTotal = useMemo(
    () =>
      orders.reduce((sum, line) => sum + line.price * line.qty, 0),
    [orders]
  );

  return {
    orders,
    ordersTotal,
    addOrder,
    incrementOrder,
    decrementOrder,
    removeOrder,
    clearOrders,
  };
}
