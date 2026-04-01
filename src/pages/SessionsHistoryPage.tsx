import { Fragment, useCallback, useEffect, useMemo, useState } from "react";

import Button from "../components/Button";
import Header from "../components/Header";
import { PageBody, PageShell } from "../components/layout/PageShell";
import PageTitle from "../components/layout/PageTitle";
import { notify } from "../lib/notify";
import { sessionsApi } from "../services/api";
import type { SessionHistoryRow } from "../types";

type SortKey = "start" | "device" | "cost" | "duration";

function formatLocalDateTime(raw: string | null | undefined) {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString(undefined, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/** عرض مدة الجلسة كـ ساعات:دقائق */
function formatTimeFromMinutes(minutes: number | undefined | null) {
  if (minutes == null || Number.isNaN(Number(minutes))) return "—";
  const total = Math.max(0, Math.round(Number(minutes)));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function SessionsHistoryPage() {
  const [rows, setRows] = useState<SessionHistoryRow[]>([]);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("start");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const load = useCallback(async () => {
    try {
      const history = await sessionsApi.history();
      setRows(history);
    } catch (error) {
      console.error("[SessionsHistoryPage] Failed to load sessions:", error);
      notify.error("تعذر تحميل الجلسات");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredSorted = useMemo(() => {
    let list = [...rows];
    if (dateFrom) {
      list = list.filter((r) => r.StartTime >= dateFrom);
    }
    if (dateTo) {
      list = list.filter((r) => (r.EndTime ?? r.StartTime) <= `${dateTo} 23:59:59`);
    }
    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "start") {
        cmp = a.StartTime.localeCompare(b.StartTime);
      } else if (sortKey === "device") {
        cmp = (a.PlayStationName ?? "").localeCompare(b.PlayStationName ?? "", "ar");
      } else if (sortKey === "cost") {
        cmp = (a.SessionCost ?? 0) - (b.SessionCost ?? 0);
      } else {
        cmp = (a.DurationMinutes ?? 0) - (b.DurationMinutes ?? 0);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [rows, dateFrom, dateTo, sortKey, sortDir]);

  const toggleRow = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <PageShell>
      <Header className="shrink-0 rounded-lg">
        <PageTitle
          title="سجل الجلسات"
          subtitle="تُحفظ الجلسات تلقائياً عند إنهاء الجلسة على الجهاز"
        />
      </Header>

      <PageBody>
        <div className="flex h-full min-h-0 flex-col gap-3 overflow-hidden p-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              className="rounded-lg border border-neutral-700/80 bg-neutral-800 px-2 py-1.5 text-sm text-white"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <input
              type="date"
              className="rounded-lg border border-neutral-700/80 bg-neutral-800 px-2 py-1.5 text-sm text-white"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
            <select
              className="app-select w-auto min-w-[160px]"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
            >
              <option value="start">ترتيب حسب البداية</option>
              <option value="device">ترتيب حسب الجهاز</option>
              <option value="cost">ترتيب حسب التكلفة</option>
              <option value="duration">ترتيب حسب المدة</option>
            </select>
            <Button
              type="button"
              className="!w-auto !max-w-none !rounded-lg !px-3 !py-2 !text-sm bg-neutral-800"
              onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
            >
              {sortDir === "asc" ? "تصاعدي" : "تنازلي"}
            </Button>
          </div>

          <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-neutral-800">
            <table className="table w-full border-collapse text-right text-sm text-white">
              <thead className="sticky top-0 z-[1] bg-neutral-900/95">
                <tr className="text-neutral-400">
                  <th className="w-8 px-2 py-2" />
                  <th className="px-3 py-2">الجهاز</th>
                  <th className="px-3 py-2">النوع</th>
                  <th className="px-3 py-2">اللاعبون</th>
                  <th className="px-3 py-2">البداية</th>
                  <th className="px-3 py-2">النهاية</th>
                  <th className="px-3 py-2">الوقت</th>
                  <th className="px-3 py-2">التكلفة</th>
                </tr>
              </thead>
              <tbody>
                {filteredSorted.map((session) => {
                  const isOpen = expanded.has(session.SessionID);
                  return (
                    <Fragment key={session.SessionID}>
                      <tr
                        className="cursor-pointer border-t border-neutral-800 hover:bg-neutral-800/40"
                        onClick={() => toggleRow(session.SessionID)}
                      >
                        <td className="px-2 py-2 text-center text-neutral-500">
                          {isOpen ? "▼" : "▶"}
                        </td>
                        <td className="px-3 py-2">
                          {session.PlayStationName ?? session.PlayStationID}
                        </td>
                        <td className="px-3 py-2">{session.PlayStationType ?? "—"}</td>
                        <td className="px-3 py-2">{session.PlayersNumber}</td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                          {formatLocalDateTime(session.StartTime)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                          {formatLocalDateTime(session.EndTime)}
                        </td>
                        <td className="px-3 py-2 font-mono text-neutral-200">
                          {formatTimeFromMinutes(session.DurationMinutes)}
                        </td>
                        <td className="px-3 py-2 tabular-nums">
                          {session.SessionCost != null
                            ? Number(session.SessionCost).toFixed(2)
                            : "—"}
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-black/20">
                          <td colSpan={8} className="px-4 py-3 text-xs text-neutral-400">
                            <div className="grid gap-4 sm:grid-cols-2">
                              <div>
                                <p>
                                  <span className="text-neutral-600">SessionID:</span>{" "}
                                  {session.SessionID}
                                </p>
                                <p>
                                  <span className="text-neutral-600">PlayStationID:</span>{" "}
                                  {session.PlayStationID}
                                </p>
                                <p className="sm:col-span-2">
                                  <span className="text-neutral-600">الفترة:</span>{" "}
                                  {formatLocalDateTime(session.StartTime)} →{" "}
                                  {formatLocalDateTime(session.EndTime)}
                                </p>
                              </div>
                              {session.orders && session.orders.length > 0 && (
                                <div className="bg-neutral-900/40 rounded px-2 py-2">
                                  <p className="text-neutral-500 mb-2 font-semibold text-xs">المنتجات المباعة:</p>
                                  <div className="space-y-1">
                                    {session.orders.map((order: any, idx: number) => (
                                      <div key={idx} className="flex justify-between gap-2">
                                        <span>{order.productName}</span>
                                        <span className="text-neutral-500">
                                          {order.qty} × {order.unitPrice.toFixed(2)} = {order.lineTotal.toFixed(2)}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {filteredSorted.length === 0 && (
              <p className="py-12 text-center text-neutral-500">لا توجد جلسات مطابقة</p>
            )}
          </div>
        </div>
      </PageBody>
    </PageShell>
  );
}

export default SessionsHistoryPage;
