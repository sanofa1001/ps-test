import { useCallback, useEffect, useMemo, useState } from "react";

import Header from "../components/Header";
import { PageBody, PageShell } from "../components/layout/PageShell";
import PageTitle from "../components/layout/PageTitle";
import HighlightText from "../components/ui/HighlightText";
import { useAuth } from "../context/AuthContext";
import { notify } from "../lib/notify";
import { debtsApi } from "../services/api";
import type { DebtRow } from "../types";

type DebtFilter = "all" | "paid" | "unpaid";
type SortKey = "date" | "amount" | "name";

// Status Badge Component
function StatusBadge({ status }: { status: DebtRow["status"] }) {
  if (status === "paid") {
    return (
      <span className="inline-flex items-center rounded-md border border-green-800/80 bg-green-900/40 px-2.5 py-1 text-xs font-medium text-green-400">
        ✓ مدفوع
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-red-800/80 bg-red-900/40 px-2.5 py-1 text-xs font-medium text-red-400">
      • غير مدفوع
    </span>
  );
}

function DebtsPage() {
  const { isAppLocked } = useAuth();
  const [debts, setDebts] = useState<DebtRow[]>([]);
  const [filter, setFilter] = useState<DebtFilter>("all");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("session");
  const [isLoading, setIsLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      setIsLoading(true);
      const rows = await debtsApi.list();
      setDebts(rows);
    } catch {
      notify.error("تعذر تحميل الديون");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Filtered and sorted debts
  const filtered = useMemo(() => {
    let rows = debts;

    if (filter === "paid") rows = rows.filter((debt) => debt.status === "paid");
    if (filter === "unpaid") rows = rows.filter((debt) => debt.status === "unpaid");

    if (search.trim()) {
      const query = search.trim().toLowerCase();
      rows = rows.filter((debt) => debt.customerName.toLowerCase().includes(query));
    }

    const sorted = [...rows];
    sorted.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "date") {
        cmp = a.date.localeCompare(b.date);
      } else if (sortKey === "amount") {
        cmp = a.amount - b.amount;
      } else {
        cmp = a.customerName.localeCompare(b.customerName, "ar");
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [debts, filter, search, sortKey, sortDir]);

  // Calculate statistics
  const stats = useMemo(() => {
    const paidTotal = debts
      .filter((debt) => debt.status === "paid")
      .reduce((sum, debt) => sum + debt.amount, 0);
    const unpaidTotal = debts
      .filter((debt) => debt.status === "unpaid")
      .reduce((sum, debt) => sum + debt.amount, 0);
    return { paidTotal, unpaidTotal, totalCount: debts.length };
  }, [debts]);

  // Add new debt
  const addDebt = async () => {
    const trimmedName = name.trim();
    const parsedAmount = parseFloat(amount);

    if (!trimmedName || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      notify.error("أدخل اسمًا صالحًا ومبلغًا أكبر من صفر");
      return;
    }

    try {
      await debtsApi.add({
        customerName: trimmedName,
        amount: parsedAmount,
        reason,
      });
      notify.success("تمت إضافة الدين بنجاح");
      setName("");
      setAmount("");
      setReason("session");
      void load();
    } catch (error) {
      notify.error(error instanceof Error ? error.message : "خطأ");
    }
  };

  // Mark debt as paid
  const markPaid = async (id: number) => {
    try {
      await debtsApi.markPaid(id);
      notify.success("تم تسديد الدين");
      void load();
    } catch {
      notify.error("خطأ");
    }
  };

  // Remove debt
  const removeDebt = async (debt: DebtRow) => {
    if (!window.confirm(`هل تريد حذف دين «${debt.customerName}»؟`)) return;
    try {
      await debtsApi.remove(debt.DebtID);
      notify.success("تم حذف الدين");
      void load();
    } catch {
      notify.error("تعذر الحذف");
    }
  };

  const inputClass =
    "w-full rounded-lg border border-neutral-700/80 bg-neutral-800 px-3 py-2.5 text-sm text-white placeholder-neutral-500 focus:border-blue-500 focus:outline-none transition";

  if (isAppLocked) {
    return (
      <PageShell>
        <div className="flex h-full w-full items-center justify-center bg-black/80">
          <div className="text-center">
            <div className="mb-4 text-2xl text-white">🔒</div>
            <p className="text-neutral-400">انقر على أيقونة القفل في الأعلى لإلغاء القفل</p>
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      {/* Header */}
      <Header className="shrink-0 rounded-lg">
        <PageTitle
          title="إدارة الديون"
          subtitle={`المستحقات: ${stats.unpaidTotal.toFixed(2)} ر.س`}
        />
      </Header>

      <PageBody className="flex flex-col overflow-hidden">
        {/* Main Layout */}
        <div className="flex-1 flex min-h-0 gap-4 px-4 py-4 overflow-hidden" dir="rtl">
          {/* Left: Debts Table - Full height with scroll */}
          <section className="flex-1 flex flex-col min-h-0 rounded-lg border border-neutral-800 bg-gradient-to-b from-neutral-900/50 to-neutral-950/50 overflow-hidden shadow-lg">
            {/* Header */}
            <div className="shrink-0 bg-neutral-800/30 px-6 py-4 border-b border-neutral-800/50">
              <h2 className="text-lg font-bold text-white">قائمة الديون</h2>
              <p className="text-xs text-neutral-400 mt-1">
                {filtered.length} من {stats.totalCount} {stats.totalCount === 1 ? "دين" : "ديون"}
              </p>
            </div>

            {/* Search & Filters - Fixed */}
            <div className="shrink-0 bg-neutral-800/20 px-6 py-3 border-b border-neutral-800/50 space-y-3">
              {/* Search */}
              <input
                type="text"
                placeholder="🔍 بحث..."
                className={inputClass}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              {/* Filter Buttons */}
              <div className="flex gap-2 flex-wrap">
                {["all", "unpaid", "paid"].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f as DebtFilter)}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                      filter === f
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
                        : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                    }`}
                  >
                    {f === "all" ? "الكل" : f === "paid" ? "مدفوع" : "غير مدفوع"}
                  </button>
                ))}

                {/* Sort Controls */}
                <select
                  className="ml-auto rounded-lg bg-neutral-800 px-2.5 py-1.5 text-sm text-white border border-neutral-700/80 focus:border-blue-500 focus:outline-none transition"
                  value={sortKey}
                  onChange={(e) => setSortKey(e.target.value as SortKey)}
                >
                  <option value="date">🗓️</option>
                  <option value="amount">💰</option>
                  <option value="name">👤</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                  className="rounded-lg bg-neutral-800 px-2.5 py-1.5 text-sm text-neutral-300 border border-neutral-700/80 hover:bg-neutral-700 transition"
                  title={sortDir === "asc" ? "تصاعدي" : "تنازلي"}
                >
                  {sortDir === "asc" ? "⬆️" : "⬇️"}
                </button>
              </div>
            </div>

            {/* Table - Scrollable */}
            {filtered.length === 0 ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-4xl mb-2 opacity-50">📋</div>
                  <p className="text-neutral-400">
                    {debts.length === 0 ? "لا توجد ديون مسجلة" : "لا توجد نتائج للبحث"}
                  </p>
                </div>
              </div>
            ) : (
              <div
                className="flex-1 overflow-y-auto min-h-0"
                style={{
                  scrollbarWidth: "thin",
                  scrollbarColor: "#404040 #171717",
                }}
              >
                <table className="w-full border-collapse text-right text-white text-sm">
                  <thead className="sticky top-0 z-10 bg-neutral-800/90 backdrop-blur-sm">
                    <tr className="text-xs font-semibold text-neutral-300 border-b border-neutral-700/50">
                      <th className="px-4 py-3 font-semibold">الاسم</th>
                      <th className="px-4 py-3 font-semibold">المبلغ</th>
                      <th className="px-4 py-3 font-semibold">السبب</th>
                      <th className="px-4 py-3 font-semibold">التاريخ</th>
                      <th className="px-4 py-3 font-semibold">الحالة</th>
                      <th className="px-4 py-3 font-semibold w-32">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((debt) => (
                      <tr
                        key={debt.DebtID}
                        className="border-t border-neutral-700/30 transition-all hover:bg-neutral-800/40"
                      >
                        <td className="px-4 py-3.5 align-middle font-medium text-white">
                          <HighlightText text={debt.customerName} query={search} />
                        </td>
                        <td className="px-4 py-3.5 align-middle text-neutral-100 font-semibold tabular-nums">
                          {debt.amount.toFixed(2)}
                        </td>
                        <td className="px-4 py-3.5 align-middle text-neutral-400 text-sm capitalize">
                          {debt.reason}
                        </td>
                        <td className="px-4 py-3.5 align-middle text-neutral-500 text-sm whitespace-nowrap">
                          {debt.date}
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <StatusBadge status={debt.status} />
                        </td>
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex items-center justify-start gap-1.5">
                            {debt.status === "unpaid" && (
                              <button
                                type="button"
                                onClick={() => void markPaid(debt.DebtID)}
                                className="inline-flex items-center justify-center rounded-md bg-green-600 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-green-500 active:bg-green-700"
                                title="تسديد"
                              >
                                ✓
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void removeDebt(debt)}
                              className="inline-flex items-center justify-center rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-red-600 active:bg-red-800"
                              title="حذف"
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Right: Stats & Form - Flexible height */}
          <aside className="shrink-0 w-96 flex flex-col gap-3 max-h-full overflow-hidden">
            {/* Statistics Cards - Fixed */}
            <div className="grid grid-cols-2 gap-3 shrink-0">
              <div className="rounded-lg border border-red-900/50 bg-gradient-to-br from-red-950/60 to-neutral-950/80 px-4 py-4 text-center shadow-lg">
                <p className="text-xs font-medium text-neutral-400 uppercase">المستحقات</p>
                <p className="mt-2 text-2xl font-bold text-red-400 tabular-nums">
                  {stats.unpaidTotal.toFixed(2)}
                </p>
              </div>
              <div className="rounded-lg border border-green-900/50 bg-gradient-to-br from-green-950/60 to-neutral-950/80 px-4 py-4 text-center shadow-lg">
                <p className="text-xs font-medium text-neutral-400 uppercase">المسدد</p>
                <p className="mt-2 text-2xl font-bold text-green-400 tabular-nums">
                  {stats.paidTotal.toFixed(2)}
                </p>
              </div>
            </div>

            {/* Add Debt Form - Flexible with scroll */}
            <div className="flex-1 flex flex-col rounded-lg border border-neutral-800 bg-gradient-to-b from-neutral-900/50 to-neutral-950/50 p-5 space-y-4 shadow-lg min-h-0 overflow-y-auto" style={{ scrollbarWidth: 'thin', scrollbarColor: '#404040 #171717' }}>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                ➕ إضافة دين جديد
              </h3>

              {/* Form Fields */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-400 mb-1.5 uppercase">
                    اسم العميل
                  </label>
                  <input
                    type="text"
                    className={inputClass}
                    placeholder="أدخل الاسم..."
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-400 mb-1.5 uppercase">
                    المبلغ (ر.س)
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    className={inputClass}
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-400 mb-1.5 uppercase">
                    نوع الدين
                  </label>
                  <select
                    className="w-full rounded-lg bg-neutral-800 px-3 py-2.5 text-sm text-white border border-neutral-700/80 focus:border-blue-500 focus:outline-none transition"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  >
                    <option value="session">🎮 جلسة لعب</option>
                    <option value="products">🛍️ منتجات</option>
                    <option value="mixed">🔀 مختلط</option>
                  </select>
                </div>
              </div>

              {/* Action Buttons - Fixed at bottom */}
              <div className="flex flex-col gap-2 pt-3 border-t border-neutral-800 mt-auto">
                <button
                  type="button"
                  onClick={() => void addDebt()}
                  disabled={isLoading}
                  className="w-full rounded-lg bg-gradient-to-r from-green-600 to-green-500 px-4 py-2.5 font-bold text-white text-sm transition hover:shadow-lg hover:shadow-green-600/50 active:from-green-700 active:to-green-600 disabled:opacity-50"
                >
                  {isLoading ? "جاري..." : "➕ إضافة"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setName("");
                    setAmount("");
                    setReason("session");
                  }}
                  className="w-full rounded-lg bg-neutral-800 px-4 py-2 font-medium text-neutral-300 text-sm transition hover:bg-neutral-700"
                >
                  مسح
                </button>
              </div>
            </div>
          </aside>
        </div>
      </PageBody>
    </PageShell>
  );
}

export default DebtsPage;
