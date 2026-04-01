import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { IPC } from "../../common/constants";
import Button from "../components/Button";
import ProductSearch from "../components/device/ProductSearch";
import Header from "../components/Header";
import { PageBody, PageShell } from "../components/layout/PageShell";
import PageTitle from "../components/layout/PageTitle";
import OrdersList from "../components/orders/OrdersList";
import type { DeviceMode } from "../hooks/useDeviceState";
import { useDeviceState } from "../hooks/useDeviceState";
import { useDeviceTimer } from "../hooks/useDeviceTimer";
import { useOrders } from "../hooks/useOrders";
import { usePlaystations } from "../hooks/usePlaystations";
import { notify } from "../lib/notify";
import { productsApi, salesApi, sessionsApi } from "../services/api";
import type { DeviceStatus, ProductRow } from "../types";

function formatStatus(status: DeviceStatus) {
  if (status === "maintenance") return "صيانة";
  if (status === "busy") return "مشغول";
  return "متاح";
}

function formatMode(mode: DeviceMode) {
  return mode === 4 ? "رباعي" : "فردي";
}

function formatLocalSessionTime(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function paymentStatusText(status: "paid" | "unpaid") {
  return status === "paid" ? "مدفوع" : "غير مدفوع";
}

function paymentStatusClass(status: "paid" | "unpaid") {
  return status === "paid"
    ? "border-green-800/80 bg-green-900/40 text-green-400"
    : "border-amber-800/80 bg-amber-900/40 text-amber-400";
}

const sectionClass =
  "rounded-xl border border-neutral-800 bg-neutral-950/40 p-4 shadow-sm transition-shadow hover:shadow-[0_0_0_1px_rgba(255,255,255,0.04)]";

const tabBtn =
  "min-w-[120px] rounded-xl border px-6 py-2.5 text-sm font-semibold transition";

function DevicePage() {
  const navigate = useNavigate();
  const { playstationId } = useParams();
  const parsedId = Number(playstationId);
  const deviceId = Number.isNaN(parsedId) ? null : parsedId;

  const { playstations, getAllPlaystations, reserveSession, endSession } =
    usePlaystations();

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [customDuration, setCustomDuration] = useState<string>("");
  const [retroactiveMinutes, setRetroactiveMinutes] = useState<string>("");
  const [activeSession, setActiveSession] = useState<{
    SessionID: number;
    PlayStationID: number;
    StartTime: string;
    EndTime: string | null;
    PlayersNumber: number;
  } | null>(null);
  const [sessionCost, setSessionCost] = useState(0);
  const [isLimitedSession, setIsLimitedSession] = useState(false);
  const [isRetroactiveSession, setIsRetroactiveSession] = useState(false);
  const { orders, ordersTotal, addOrder, incrementOrder, decrementOrder, removeOrder, clearOrders } =
    useOrders(deviceId);

  const deviceState = useDeviceState(
    deviceId,
    activeSession,
    sessionCost,
    ordersTotal
  );

  const currentDevice = useMemo(
    () =>
      deviceId == null
        ? null
        : playstations.find((ps) => ps.PlayStationID === deviceId) ?? null,
    [deviceId, playstations]
  );

  const currentStatus = useMemo<DeviceStatus>(() => {
    if (!currentDevice) return "available";

    return (
      currentDevice.DeviceStatus ??
      (Number(currentDevice.IsAvailable) === 1 ? "available" : "busy")
    );
  }, [currentDevice]);

  const isMaintenance = currentStatus === "maintenance";
  const isSessionActive = Boolean(activeSession);

  const { label: activeTimerLabel } = useDeviceTimer(
    deviceId ?? -1,
    isSessionActive && !isMaintenance
  );

  const loadProducts = useCallback(async () => {
    try {
      const rows = await productsApi.list();
      setProducts(rows);
    } catch (error) {
      console.error("[DevicePage] Error loading products:", error);
      notify.error("تعذر تحميل المنتجات");
    }
  }, []);

  const refreshActiveSession = useCallback(async () => {
    if (deviceId == null) {
      setActiveSession(null);
      return;
    }

    try {
      const row = await sessionsApi.getActive(deviceId);
      if (row) {
        setActiveSession(row);
      } else {
        setActiveSession(null);
      }
    } catch (error) {
      console.error("[DevicePage] Error fetching active session:", error);
      setActiveSession(null);
    }
  }, [deviceId]);

  const refreshSessionCost = useCallback(async () => {
    if (deviceId == null) {
      setSessionCost(0);
      setIsLimitedSession(false);
      setIsRetroactiveSession(false);
      return;
    }

    // If limited session with EndTime, calculate total cost upfront
    if (activeSession?.EndTime) {
      const ps = currentDevice;
      if (ps) {
        const hourlyRate = ps.HourlyPrice || 0;
        const startTime = new Date(activeSession.StartTime).getTime();
        const endTime = new Date(activeSession.EndTime).getTime();
        const durationMinutes = (endTime - startTime) / 60000;
        const totalCost = (hourlyRate * (durationMinutes / 60));
        setSessionCost(totalCost);
        setIsLimitedSession(true);
        setIsRetroactiveSession(false);
        return;
      }
    }

    setIsLimitedSession(false);

    const res = await window.ipcRenderer.invoke(IPC.getSession, {
      PlayStationID: deviceId,
    });

    if (res.code === 1 && res.msg?.totalAmount) {
      setSessionCost(parseFloat(String(res.msg.totalAmount)) || 0);
    } else if (!activeSession) {
      setSessionCost(0);
    }
  }, [activeSession, deviceId, currentDevice]);

  useEffect(() => {
    void getAllPlaystations();
    void loadProducts();
  }, [getAllPlaystations, loadProducts]);

  useEffect(() => {
    void refreshActiveSession();
  }, [refreshActiveSession]);

  useEffect(() => {
    void refreshSessionCost();
    const timer = window.setInterval(() => {
      void refreshSessionCost();
    }, 1000);

    return () => window.clearInterval(timer);
  }, [refreshSessionCost]);

  const productsById = useMemo(() => {
    return new Map(products.map((product) => [product.ProductID, product]));
  }, [products]);

  const handleSelectProduct = useCallback(
    async (product: ProductRow) => {
      // Don't decrease stock here - only add to cart
      // Stock will be decreased when payment is processed
      const added = addOrder(product);
      if (!added) {
        notify.error("الكمية غير كافية في المخزون");
        return;
      }

      deviceState.markPendingPayment();
    },
    [addOrder, deviceState]
  );

  const handleIncrementOrder = useCallback(
    async (productId: number) => {
      const product = productsById.get(productId);
      if (!product) return;

      // Don't decrease stock here - only increment in cart
      const increased = incrementOrder(product);
      if (!increased) {
        notify.error("الكمية غير كافية في المخزون");
        return;
      }
    },
    [incrementOrder, productsById]
  );

  const handleDecrementOrder = useCallback(
    async (productId: number) => {
      const line = orders.find((o) => o.productId === productId);
      if (!line) return;

      if (line.qty <= 1) {
        removeOrder(productId);
      } else {
        decrementOrder(productId);
      }
      // Don't adjust stock here - stock is only adjusted on payment
    },
    [decrementOrder, orders, removeOrder]
  );

  const handleRemoveOrder = useCallback(
    async (productId: number) => {
      const line = orders.find((o) => o.productId === productId);
      if (!line) return;

      removeOrder(productId);
      // Don't adjust stock here - stock is only adjusted on payment
    },
    [orders, removeOrder]
  );

  const handleStartSession = async () => {
    if (deviceId == null) {
      notify.error("الجهاز غير صالح");
      return;
    }

    if (isSessionActive) {
      notify.message("الجلسة بدأت بالفعل على هذا الجهاز");
      return;
    }

    if (isMaintenance) {
      notify.error("الجهاز في الصيانة");
      return;
    }

    // Calculate adjusted start time if retroactive
    const retroMinutes = retroactiveMinutes ? parseInt(retroactiveMinutes) || 0 : 0;
    const adjustedStartTimeMs = Date.now() - (retroMinutes * 60000);
    const startIso = new Date(adjustedStartTimeMs).toISOString();

    // Calculate end time if custom duration is set
    const customMins = customDuration ? parseInt(customDuration) || 0 : 0;
    const endIso = customMins > 0
      ? new Date(adjustedStartTimeMs + (customMins * 60000)).toISOString()
      : undefined;

    const result = await reserveSession(deviceId, deviceState.playersMode, startIso, endIso);

    if (!result.ok) {
      notify.error(result.msg ?? "حدث خطأ");
      return;
    }

    // BUG FIX: Save the duration values BEFORE clearing them
    const wasCustom = customDuration && parseInt(customDuration) > 0;
    const savedCustomDuration = customDuration;
    const wasRetroactive = retroactiveMinutes && parseInt(retroactiveMinutes) > 0;
    const savedRetroactiveMinutes = retroactiveMinutes;

    // Clear input fields after successful start
    setCustomDuration("");
    setRetroactiveMinutes("");

    deviceState.markPendingPayment();

    // BUG FIX: Use the saved values for the notification message
    if (wasCustom) {
      notify.success(`تم بدء جلسة محددة بمدة ${savedCustomDuration} دقيقة`);
    } else if (wasRetroactive) {
      notify.success(`تم بدء جلسة بأثر رجعي (-${savedRetroactiveMinutes} دقيقة)`);
      setIsRetroactiveSession(true);
    } else {
      notify.success("تم بدء جلسة (وقت مفتوح)");
    }

    await Promise.all([
      refreshActiveSession(),
      refreshSessionCost(),
      getAllPlaystations(),
    ]);
  };

  const handleSwitchPlayerMode = async (newMode: 1 | 4) => {
    if (deviceId == null || !isSessionActive) {
      notify.error("لا توجد جلسة نشطة");
      return;
    }

    if (deviceState.playersMode === newMode) {
      return; // Already in this mode
    }

    // Save old cost before switch for comparison
    const oldCost = sessionCost;

    try {
      const result = await sessionsApi.switchMode(deviceId, newMode);
      deviceState.setPlayersMode(newMode);
      
      // Refresh to get new cost
      await Promise.all([
        refreshActiveSession(),
        refreshSessionCost(),
      ]);
      
      // Show detailed notification with cost info
      const newRate = result.newRate;
      const modeName = newMode === 1 ? 'فردي' : 'رباعي';
      const costDiff = sessionCost - oldCost;
      
      if (costDiff > 0) {
        notify.success(`تم التحويل لل${modeName} - السعر الجديد: ${newRate} جنيه/ساعة - زيادة: ${costDiff.toFixed(2)} جنيه`);
      } else if (costDiff < 0) {
        notify.success(`تم التحويل لل${modeName} - السعر الجديد: ${newRate} جنيه/ساعة - توفير: ${Math.abs(costDiff).toFixed(2)} جنيه`);
      } else {
        notify.success(`تم التحويل لل${modeName} - السعر الجديد: ${newRate} جنيه/ساعة`);
      }
    } catch (error) {
      console.error("[DevicePage] Error switching mode:", error);
      notify.error(error instanceof Error ? error.message : "خطأ في تبديل النمط");
    }
  };

  const handleEndSession = async () => {
    if (deviceId == null) return;

    if (!isSessionActive) {
      notify.error("لا توجد جلسة نشطة لإنهائها");
      return;
    }

    const confirmed = window.confirm(
      "هل أنت متأكد من إنهاء الجلسة؟ سيتم حساب التكلفة وحفظها في السجل."
    );
    if (!confirmed) return;

    const result = await endSession(deviceId);
    if (!result.ok) {
      notify.error(result.msg ?? "حدث خطأ");
      return;
    }

    // BUG FIX: Reset session type flags
    setIsRetroactiveSession(false);
    await Promise.all([
      refreshActiveSession(),
      refreshSessionCost(),
      getAllPlaystations(),
    ]);
  };

  const handlePayNow = async () => {
    if (deviceId == null) {
      notify.error("الجهاز غير صالح");
      return;
    }

    if (deviceState.totalPrice <= 0) {
      notify.error("لا توجد مبالغ مستحقة لهذا الجهاز");
      return;
    }

    const confirmed = window.confirm(
      "هل تريد تحصيل الجلسة والطلبات وإنهاء الجهاز؟"
    );
    if (!confirmed) return;

    const activeSessionId = activeSession?.SessionID ?? null;

    if (activeSession) {
      const endResult = await endSession(deviceId);
      if (!endResult.ok) {
        notify.error(endResult.msg ?? "تعذر إنهاء الجلسة قبل التحصيل");
        return;
      }
    }

    try {
      const invoiceResult = await salesApi.createInvoice({
        session_cost: sessionCost,
        lines: orders.map((line) => ({
          productId: line.productId,
          qty: line.qty,
        })),
        play_station_id: deviceId,
        session_id: activeSessionId,
        payment_type: "cash",
        skip_stock_deduction: true,
      });

      for (const row of invoiceResult.lowStock ?? []) {
        notify.warning(`المنتج ${row.name} قرب يخلص (الكمية: ${row.quantity})`);
      }

      clearOrders();
      setSessionCost(0);
      deviceState.markPaid();
      deviceState.resetAfterPayment();

      notify.success("تم تحصيل الجهاز بنجاح");
      await Promise.all([
        refreshActiveSession(),
        refreshSessionCost(),
        getAllPlaystations(),
        loadProducts(),
      ]);
    } catch (error) {
      console.error("[DevicePage] Error during payment:", error);
      notify.error(error instanceof Error ? error.message : "خطأ");
    }
  };

  const sessionStartFormatted = formatLocalSessionTime(activeSession?.StartTime);

  // Only allow player mode SWITCHING (during session) for open sessions
  // But always allow SELECTING mode before session starts
  const canSwitchDuringSession = !isLimitedSession && !isRetroactiveSession;

  return (
    <PageShell>
      <Header
        className="shrink-0 rounded-lg"
        onPreviousClick={() => navigate("/")}
        previousDisabled={false}
        nextDisabled
      >
        <PageTitle
          title={currentDevice?.PlayStationName ?? "إدارة الجهاز"}
          subtitle="إدارة الجلسة والطلبات والتحصيل من نفس الصفحة."
        />
      </Header>

      <PageBody className="flex flex-col overflow-hidden">
        <div className="h-full min-h-0 overflow-y-auto p-3 md:p-4">
          <div className="mx-auto grid w-full max-w-[1750px] gap-4 lg:grid-cols-12">
            <section className={`${sectionClass} lg:col-span-5`}>
              <h2 className="mb-4 border-b border-neutral-800 pb-2 text-lg font-semibold text-neutral-100">
                معلومات الجلسة
              </h2>
              <div className="space-y-2.5 text-sm text-neutral-300">
                <p>
                  الجهاز:{" "}
                  <span className="font-semibold text-white">
                    {currentDevice?.PlayStationName ?? "غير معروف"}
                  </span>
                </p>
                <p>الحالة: {formatStatus(currentStatus)}</p>
                <p>النوع: {currentDevice?.PlayStationType ?? "-"}</p>
                <p>
                  وقت البداية:{" "}
                  <span className="tabular-nums text-white">{sessionStartFormatted}</span>
                </p>
                <p>
                  المدة:{" "}
                  <span className="font-medium text-white tabular-nums">
                    {isSessionActive ? activeTimerLabel : "—"}
                  </span>
                </p>
                <p>
                  الوضع:{" "}
                  <span className="font-medium text-white">
                    {formatMode(deviceState.playersMode)}
                  </span>
                </p>
              </div>

              <div className="mt-6">
                <p className="mb-3 text-center text-sm text-neutral-400">نوع اللاعبين</p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {([1, 4] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        if (isSessionActive) {
                          void handleSwitchPlayerMode(m);
                        } else {
                          deviceState.setPlayersMode(m);
                        }
                      }}
                      className={`${tabBtn} ${
                        deviceState.playersMode === m
                          ? "border-blue-500 bg-blue-600/30 text-white shadow-inner"
                          : "border-neutral-700 bg-neutral-900/60 text-neutral-300 hover:border-neutral-500"
                      }`}
                      disabled={isMaintenance || (isSessionActive && !canSwitchDuringSession)}
                    >
                      {m === 1 ? "فردي" : "رباعي"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Session Options - 3 Buttons */}
              {!isSessionActive && (
                <div className="mt-6 space-y-3 border-t border-neutral-800 pt-4">
                  <p className="mb-3 text-center text-sm text-neutral-400">نوع الجلسة</p>
                  
                  {/* Open Session Button */}
                  <Button
                    className="w-full rounded-xl bg-green-600 px-4 py-3 font-semibold shadow-md transition hover:bg-green-500"
                    onClick={() => {
                      setCustomDuration("");
                      setRetroactiveMinutes("");
                      void handleStartSession();
                    }}
                    disabled={isMaintenance}
                  >
                    🎮 جلسة مفتوحة (حتى الإنهاء)
                  </Button>
                  
                  {/* Limited Time Session */}
                  <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck="false"
                        placeholder="المدة (دقيقة)"
                        value={customDuration}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "");
                          setCustomDuration(val);
                        }}
                        className="relative flex-1 rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-white placeholder-neutral-500 focus:border-blue-500 focus:outline-none"
                      />
                      <Button
                        className="rounded-xl bg-blue-600 px-4 py-2 font-semibold shadow-md transition hover:bg-blue-500 whitespace-nowrap"
                        onClick={() => {
                          if (!customDuration || parseInt(customDuration) <= 0) {
                            notify.error("أدخل المدة أولاً");
                            return;
                          }
                          setRetroactiveMinutes("");
                          void handleStartSession();
                        }}
                        disabled={isMaintenance || !customDuration || parseInt(customDuration) <= 0}
                      >
                        ⏱️ محددة
                      </Button>
                    </div>
                  </div>
                  
                  {/* Retroactive Session */}
                  <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck="false"
                        placeholder="مضى منها (دقيقة)"
                        value={retroactiveMinutes}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "");
                          setRetroactiveMinutes(val);
                        }}
                        className="relative flex-1 rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-white placeholder-neutral-500 focus:border-amber-500 focus:outline-none"
                      />
                      <Button
                        className="rounded-xl bg-amber-600 px-4 py-2 font-semibold shadow-md transition hover:bg-amber-500 whitespace-nowrap"
                        onClick={() => {
                          if (!retroactiveMinutes || parseInt(retroactiveMinutes) <= 0) {
                            notify.error("أدخل الوقت المضي أولاً");
                            return;
                          }
                          setCustomDuration("");
                          void handleStartSession();
                        }}
                        disabled={isMaintenance || !retroactiveMinutes || parseInt(retroactiveMinutes) <= 0}
                      >
                        ⏪ بأثر رجعي
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Button
                  className="min-w-[140px] rounded-xl bg-red-600 px-5 py-2.5 font-semibold shadow-md transition hover:bg-red-500"
                  onClick={() => {
                    void handleEndSession();
                  }}
                  disabled={!isSessionActive}
                >
                  إنهاء الجلسة
                </Button>
              </div>
            </section>

          <section className={`${sectionClass} flex min-h-0 flex-col lg:col-span-4`}>
            <h2 className="mb-3 shrink-0 border-b border-neutral-800 pb-2 text-lg font-semibold text-neutral-100">
              طلبات الجهاز
            </h2>
            <div className="min-h-0 shrink-0">
              <ProductSearch
                products={products}
                onSelectProduct={(p) => {
                  void handleSelectProduct(p);
                }}
              />
            </div>
            <div className="mt-4 flex min-h-0 flex-1 flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-neutral-400">السلة</h3>
                <span className="text-sm text-neutral-500">{orders.length} عنصر</span>
              </div>
              <OrdersList
                orders={orders}
                total={ordersTotal}
                onIncrement={(id) => {
                  void handleIncrementOrder(id);
                }}
                onDecrement={(id) => {
                  void handleDecrementOrder(id);
                }}
                onRemove={(id) => {
                  void handleRemoveOrder(id);
                }}
              />
            </div>
          </section>

          <section className={`${sectionClass} lg:col-span-3`}>
            <h2 className="mb-4 border-b border-neutral-800 pb-2 text-lg font-semibold text-neutral-100">
              ملخص الدفع
            </h2>
            <div className="rounded-xl border border-neutral-800 bg-black/25 p-4 text-sm text-neutral-300">
              <div className="flex items-center justify-between gap-3">
                <span>حالة الدفع</span>
                <span
                  className={`inline-flex rounded-md border px-2.5 py-1 text-xs font-medium ${paymentStatusClass(
                    deviceState.paymentStatus
                  )}`}
                >
                  {paymentStatusText(deviceState.paymentStatus)}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span>تكلفة الجلسة {isLimitedSession && <span className="text-xs text-amber-400">(محددة)</span>}</span>
                <span className="tabular-nums text-white">
                  {sessionCost.toFixed(2)}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <span>الطلبات</span>
                <span className="tabular-nums text-white">
                  {ordersTotal.toFixed(2)}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-neutral-800 pt-3 text-base font-semibold text-white">
                <span>الإجمالي</span>
                <span className="tabular-nums">{deviceState.totalPrice.toFixed(2)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                void handlePayNow();
              }}
              className="mt-5 w-full rounded-xl bg-green-600 px-4 py-3.5 text-base font-semibold text-white shadow-lg transition hover:bg-green-500"
            >
              💳 ادفع الآن
            </button>
          </section>
        </div>
      </div>
    </PageBody>
  </PageShell>
);
}

export default DevicePage;
