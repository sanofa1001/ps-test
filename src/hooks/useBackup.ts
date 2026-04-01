import { useCallback, useState } from "react";

import { IPC } from "../../common/constants";
import { debtsApi, pricingApi, productsApi, sessionsApi } from "../services/api";
import type { DebtRow, Playstation, ProductRow, SessionHistoryRow } from "../types";

export const BACKUP_VERSION = 1;

export type BackupPayload = {
  version: number;
  exportedAt: string;
  pricing: Record<string, { single: number; dual: number }>;
  products: ProductRow[];
  debts: DebtRow[];
  sessionsHistory: SessionHistoryRow[];
  playstations: Playstation[];
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function validateBackupJson(raw: unknown): raw is BackupPayload {
  if (!isRecord(raw)) return false;
  if (raw.version !== BACKUP_VERSION) return false;
  if (typeof raw.exportedAt !== "string") return false;
  if (!isRecord(raw.pricing)) return false;
  if (!Array.isArray(raw.products)) return false;
  if (!Array.isArray(raw.debts)) return false;
  if (!Array.isArray(raw.sessionsHistory)) return false;
  if (!Array.isArray(raw.playstations)) return false;
  return true;
}

export function useBackup() {
  const [busy, setBusy] = useState(false);

  const exportAll = useCallback(async (): Promise<BackupPayload> => {
    const [products, debts, sessionsHistory, pricing] = await Promise.all([
      productsApi.list(),
      debtsApi.list(),
      sessionsApi.history(),
      pricingApi.get(),
    ]);

    const raw = await window.ipcRenderer.invoke(IPC.getAllPlaystations);
    const psRows = Array.isArray(raw) ? (raw as Playstation[]) : [];

    return {
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      pricing: {
        PS3: pricing.PS3 ?? { single: 15, dual: 15 },
        PS4: pricing.PS4 ?? { single: 20, dual: 25 },
        PS5: pricing.PS5 ?? { single: 25, dual: 30 },
      },
      products,
      debts,
      sessionsHistory,
      playstations: psRows,
    };
  }, []);

  const downloadJson = useCallback(
    async (filename = `ps-backup-${new Date().toISOString().slice(0, 10)}.json`) => {
      setBusy(true);
      try {
        const payload = await exportAll();
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      } finally {
        setBusy(false);
      }
    },
    [exportAll]
  );

  /** Restores all data from backup JSON including products, pricing, debts, and session history. */
  const restoreFromPayload = useCallback(async (payload: BackupPayload) => {
    setBusy(true);
    try {
      await pricingApi.set(payload.pricing);

      // Clear and restore products
      const currentProducts = await productsApi.list();
      for (const p of currentProducts) {
        await productsApi.remove(p.ProductID);
      }
      for (const p of payload.products) {
        await productsApi.upsert({
          name: p.name,
          price: p.price,
          quantity: p.quantity,
          category: p.category ?? null,
          purchase_price: p.purchase_price ?? 0,
        });
      }

      // Restore debts (clear existing first)
      const currentDebts = await debtsApi.list();
      for (const d of currentDebts) {
        await debtsApi.remove(d.DebtID);
      }
      for (const d of payload.debts) {
        await debtsApi.add({
          customerName: d.customerName,
          phone: d.phone || undefined,
          amount: d.amount,
          reason: d.reason,
        });
      }
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, exportAll, downloadJson, restoreFromPayload };
}
