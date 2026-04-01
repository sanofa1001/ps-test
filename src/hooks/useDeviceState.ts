import { useCallback, useEffect, useMemo, useState } from "react";

export type DeviceMode = 1 | 4;
export type PaymentStatus = "paid" | "unpaid";

type ActiveSessionState = {
  StartTime: string;
  PlayersNumber: number;
} | null;

type DeviceStateRecord = Record<
  string,
  {
    playersMode: DeviceMode;
    paymentStatus: PaymentStatus;
  }
>;

const STORAGE_KEY = "ps-dashboard-device-state:v3";



function readStore(): DeviceStateRecord {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};

    const parsed = JSON.parse(raw) as DeviceStateRecord;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeStore(store: DeviceStateRecord) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* ignore */
  }
}

function normalizeKey(deviceId: number | null) {
  return deviceId == null ? "unknown" : String(deviceId);
}

function createDefaultState() {
  return {
    playersMode: 1 as DeviceMode,
    paymentStatus: "paid" as PaymentStatus,
  };
}

function statesEqual(
  left: ReturnType<typeof createDefaultState>,
  right: ReturnType<typeof createDefaultState>
) {
  return (
    left.playersMode === right.playersMode &&
    left.paymentStatus === right.paymentStatus
  );
}

function normalizeMode(n: number): DeviceMode {
  return n >= 4 ? 4 : 1;
}

export function useDeviceState(
  deviceId: number | null,
  activeSession: ActiveSessionState,
  sessionCost: number,
  ordersTotal: number
) {
  const deviceKey = normalizeKey(deviceId);
  const [store, setStore] = useState<DeviceStateRecord>(() => readStore());

  useEffect(() => {
    writeStore(store);
  }, [store]);

  const state = useMemo(
    () => store[deviceKey] ?? createDefaultState(),
    [deviceKey, store]
  );

  const updateState = useCallback(
    (
      next:
        | ReturnType<typeof createDefaultState>
        | ((
            current: ReturnType<typeof createDefaultState>
          ) => ReturnType<typeof createDefaultState>)
    ) => {
      setStore((currentStore) => {
        const currentState = currentStore[deviceKey] ?? createDefaultState();
        const nextState =
          typeof next === "function" ? next(currentState) : next;

        if (statesEqual(currentState, nextState)) {
          return currentStore;
        }

        return {
          ...currentStore,
          [deviceKey]: nextState,
        };
      });
    },
    [deviceKey]
  );

  useEffect(() => {
    if (!activeSession) {
      if (sessionCost + ordersTotal > 0 && state.paymentStatus !== "unpaid") {
        updateState((current) => ({
          ...current,
          paymentStatus: "unpaid",
        }));
      }
      return;
    }

    const nextMode = normalizeMode(activeSession.PlayersNumber);
    updateState((current) => ({
      ...current,
      playersMode: nextMode,
      paymentStatus: "unpaid",
    }));
  }, [activeSession, ordersTotal, sessionCost, state.paymentStatus, updateState]);



  const totalPrice = useMemo(
    () => sessionCost + ordersTotal,
    [ordersTotal, sessionCost]
  );

  const setPlayersMode = useCallback(
    (playersMode: DeviceMode) => {
      updateState((current) => ({
        ...current,
        playersMode,
      }));
    },
    [updateState]
  );

  const markPendingPayment = useCallback(() => {
    updateState((current) => ({
      ...current,
      paymentStatus: "unpaid",
    }));
  }, [updateState]);

  const markPaid = useCallback(() => {
    updateState((current) => ({
      ...current,
      paymentStatus: "paid",
    }));
  }, [updateState]);

  const resetAfterPayment = useCallback(() => {
    updateState({
      ...createDefaultState(),
      paymentStatus: "paid",
    });
  }, [updateState]);

  return {
    playersMode: state.playersMode,
    paymentStatus: state.paymentStatus,
    totalPrice,
    setPlayersMode,
    markPendingPayment,
    markPaid,
    resetAfterPayment,
  };
}
