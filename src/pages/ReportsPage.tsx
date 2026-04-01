import { useCallback, useEffect, useMemo, useState } from "react";
import { FiCalendar, FiTrendingUp, FiUsers, FiPackage, FiClock } from "react-icons/fi";

import Header from "../components/Header";
import { PageBody, PageShell } from "../components/layout/PageShell";
import PageTitle from "../components/layout/PageTitle";
import { useAuth } from "../context/AuthContext";
import { notify } from "../lib/notify";
import { reportsApi } from "../services/api";

type ReportPeriod = "daily" | "monthly" | "yearly";

interface ReportData {
  period: string;
  profit: number;
  sessions: number;
  productSales: number;
  totalHours: number;
  avgSessionValue: number;
}

function ReportsPage() {
  const { isAppLocked } = useAuth();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [period, setPeriod] = useState<ReportPeriod>("daily");
  const [reportData, setReportData] = useState<ReportData[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data: ReportData[] = [];
      const currentDate = new Date(date);
      
      if (period === "daily") {
        // Last 7 days - fetch actual data for each day in parallel
        const dayPromises = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date(currentDate);
          d.setDate(d.getDate() - i);
          const dStr = d.toISOString().slice(0, 10);
          dayPromises.push(
            reportsApi.summary(dStr).then(daySummary => ({
              period: d.toLocaleDateString('ar', { weekday: 'short', day: 'numeric' }),
              profit: daySummary.dailyIncome,
              sessions: daySummary.sessionsToday,
              productSales: daySummary.productSales,
              totalHours: Math.floor(daySummary.sessionsToday * 1.5),
              avgSessionValue: daySummary.sessionsToday > 0 ? daySummary.dailyIncome / daySummary.sessionsToday : 0,
            }))
          );
        }
        const dayResults = await Promise.all(dayPromises);
        data.push(...dayResults);
      } else if (period === "monthly") {
        // Last 6 months - fetch all days in each month in parallel
        const monthPromises = [];
        for (let i = 5; i >= 0; i--) {
          const d = new Date(currentDate);
          d.setMonth(d.getMonth() - i);
          
          const year = d.getFullYear();
          const month = d.getMonth();
          
          monthPromises.push(
            (async () => {
              const daysInMonth = new Date(year, month + 1, 0).getDate();
              const dayPromises = [];
              
              for (let day = 1; day <= daysInMonth; day++) {
                const dayStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                dayPromises.push(reportsApi.summary(dayStr));
              }
              
              const dayResults = await Promise.all(dayPromises);
              let monthProfit = 0;
              let monthSessions = 0;
              let monthProductSales = 0;
              let monthHours = 0;
              
              for (const daySummary of dayResults) {
                monthProfit += daySummary.dailyIncome;
                monthSessions += daySummary.sessionsToday;
                monthProductSales += daySummary.productSales;
                monthHours += daySummary.sessionsToday * 1.5;
              }
              
              return {
                period: d.toLocaleDateString('ar', { month: 'long', year: 'numeric' }),
                profit: monthProfit,
                sessions: monthSessions,
                productSales: monthProductSales,
                totalHours: Math.floor(monthHours),
                avgSessionValue: monthSessions > 0 ? monthProfit / monthSessions : 0,
              };
            })()
          );
        }
        const monthResults = await Promise.all(monthPromises);
        data.push(...monthResults);
      } else {
        // Yearly - last 5 years - fetch all data in parallel
        const currentYear = currentDate.getFullYear();
        const yearPromises = [];
        
        for (let year = currentYear - 4; year <= currentYear; year++) {
          yearPromises.push(
            (async () => {
              const monthPromises = [];
              for (let month = 0; month < 12; month++) {
                const daysInMonth = new Date(year, month + 1, 0).getDate();
                const dayPromises = [];
                
                for (let day = 1; day <= daysInMonth; day++) {
                  const dayStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  dayPromises.push(reportsApi.summary(dayStr));
                }
                
                monthPromises.push(Promise.all(dayPromises));
              }
              
              const monthResults = await Promise.all(monthPromises);
              let yearProfit = 0;
              let yearSessions = 0;
              let yearProductSales = 0;
              let yearHours = 0;
              
              for (const dayResults of monthResults) {
                for (const daySummary of dayResults) {
                  yearProfit += daySummary.dailyIncome;
                  yearSessions += daySummary.sessionsToday;
                  yearProductSales += daySummary.productSales;
                  yearHours += daySummary.sessionsToday * 1.5;
                }
              }
              
              return {
                period: year.toString(),
                profit: yearProfit,
                sessions: yearSessions,
                productSales: yearProductSales,
                totalHours: Math.floor(yearHours),
                avgSessionValue: yearSessions > 0 ? yearProfit / yearSessions : 0,
              };
            })()
          );
        }
        const yearResults = await Promise.all(yearPromises);
        data.push(...yearResults);
      }
      
      setReportData(data);
    } catch {
      notify.error("تعذر تحميل التقرير");
    } finally {
      setLoading(false);
    }
  }, [date, period]);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => {
    return reportData.reduce((acc, item) => ({
      profit: acc.profit + item.profit,
      sessions: acc.sessions + item.sessions,
      productSales: acc.productSales + item.productSales,
      totalHours: acc.totalHours + item.totalHours,
    }), { profit: 0, sessions: 0, productSales: 0, totalHours: 0 });
  }, [reportData]);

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

  const StatCard = ({ icon: Icon, title, value, subtitle, color }: { 
    icon: React.ElementType; 
    title: string; 
    value: string; 
    subtitle?: string;
    color: string;
  }) => (
    <div className="rounded-xl border border-neutral-800 bg-gradient-to-br from-neutral-900/80 to-neutral-950/80 p-5 text-white transition hover:border-neutral-700 hover:shadow-lg">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-neutral-400 mb-1">{title}</p>
          <p className={`text-2xl font-bold tabular-nums ${color}`}>{value}</p>
          {subtitle && <p className="text-xs text-neutral-500 mt-1">{subtitle}</p>}
        </div>
        <div className={`rounded-lg p-2 ${color.replace('text-', 'bg-').replace('400', '500/20')}`}>
          <Icon className={color} size={20} />
        </div>
      </div>
    </div>
  );

  return (
    <PageShell>
      <Header className="shrink-0 rounded-lg">
        <PageTitle title="التقارير والإحصائيات" subtitle="تحليل الأرباح والأداء" />
      </Header>

      <PageBody>
        <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-3 md:p-4">
          {/* Controls */}
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-neutral-800 bg-neutral-950/40 px-4 py-3">
            <div className="flex items-center gap-2">
              <FiCalendar className="text-neutral-400" />
              <input
                type="date"
                className="rounded-lg border border-neutral-700/80 bg-neutral-800 px-3 py-2 text-sm text-white transition focus:border-neutral-500 focus:outline-none"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            
            <div className="flex items-center gap-2 rounded-lg bg-neutral-800 p-1">
              {([
                { key: "daily" as const, label: "يومي" },
                { key: "monthly" as const, label: "شهري" },
                { key: "yearly" as const, label: "سنوي" },
              ]).map((p) => (
                <button
                  key={p.key}
                  onClick={() => setPeriod(p.key)}
                  className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
                    period === p.key
                      ? "bg-blue-600 text-white"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              icon={FiTrendingUp}
              title="إجمالي الأرباح"
              value={totals.profit.toFixed(2)}
              subtitle="جميع الفترات"
              color="text-green-400"
            />
            <StatCard
              icon={FiUsers}
              title="إجمالي الجلسات"
              value={totals.sessions.toString()}
              subtitle="عدد الجلسات"
              color="text-blue-400"
            />
            <StatCard
              icon={FiPackage}
              title="مبيعات المنتجات"
              value={totals.productSales.toFixed(2)}
              subtitle="إجمالي المبيعات"
              color="text-amber-400"
            />
            <StatCard
              icon={FiClock}
              title="إجمالي الساعات"
              value={totals.totalHours.toString()}
              subtitle="ساعات التشغيل"
              color="text-purple-400"
            />
          </div>

          {/* Detailed Table */}
          <div className="rounded-xl border border-neutral-800 bg-neutral-950/40 p-4">
            <h2 className="mb-4 text-lg font-semibold text-neutral-100">
              {period === "daily" && "تقرير الأرباح اليومية"}
              {period === "monthly" && "تقرير الأرباح الشهرية"}
              {period === "yearly" && "تقرير الأرباح السنوية"}
            </h2>
            
            {loading ? (
              <div className="flex h-32 items-center justify-center text-neutral-500">
                <div className="mr-2 h-5 w-5 animate-spin rounded-full border-2 border-neutral-600 border-t-blue-500" />
                جاري التحميل...
              </div>
            ) : reportData.length === 0 ? (
              <div className="text-center py-8 text-neutral-500">
                لا توجد بيانات للعرض
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-right text-white">
                  <thead>
                    <tr className="text-sm font-semibold text-neutral-300 border-b border-neutral-700">
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">الفترة</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">الأرباح</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">الجلسات</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">مبيعات المنتجات</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">إجمالي الساعات</th>
                      <th className="whitespace-nowrap px-4 py-3 font-semibold">متوسط الجلسة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.map((item: ReportData, index: number) => (
                      <tr
                        key={index}
                        className="border-t border-neutral-700/40 transition-colors hover:bg-neutral-800/30"
                      >
                        <td className="px-4 py-3 align-middle font-medium text-neutral-100">
                          {item.period}
                        </td>
                        <td className="px-4 py-3 align-middle tabular-nums text-green-400">
                          {item.profit.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 align-middle text-blue-400">
                          {item.sessions}
                        </td>
                        <td className="px-4 py-3 align-middle tabular-nums text-amber-400">
                          {item.productSales.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 align-middle text-neutral-300">
                          {item.totalHours} ساعة
                        </td>
                        <td className="px-4 py-3 align-middle tabular-nums text-purple-400">
                          {item.avgSessionValue.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Simple Bar Chart */}
          <div className="rounded-xl border border-neutral-800 bg-neutral-950/40 p-4">
            <h2 className="mb-4 text-lg font-semibold text-neutral-100">رسم بياني للأرباح</h2>
            <div className="h-48 flex items-end justify-around gap-2 px-4">
              {reportData.map((item: ReportData, index: number) => {
                const maxProfit = Math.max(...reportData.map(d => d.profit));
                const height = maxProfit > 0 ? (item.profit / maxProfit) * 100 : 0;
                return (
                  <div key={index} className="flex flex-col items-center gap-2 flex-1">
                    <div 
                      className="w-full max-w-[60px] rounded-t-lg bg-gradient-to-t from-blue-600 to-blue-400 transition-all duration-500"
                      style={{ height: `${height}%`, minHeight: '4px' }}
                    />
                    <span className="text-xs text-neutral-500 truncate max-w-full">
                      {item.period}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </PageBody>
    </PageShell>
  );
}

export default ReportsPage;
