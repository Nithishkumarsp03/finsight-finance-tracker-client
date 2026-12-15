'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  TrendingUp,
  CalendarClock,
  CheckCircle2,
  Check,
  Mail,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import WalletCard from '@/components/WalletCard';
import AddWalletModal from '@/components/AddWalletModal';
import WelcomeTourModal from '@/components/WelcomeTourModal';
import ExpenseCalendar from '@/components/ExpenseCalendar';
import { CategoryIconBox } from '@/components/CategoryBadge';
import { useAuth } from '@/context/AuthContext';
import api, { getApiError } from '@/services/api';
import { formatINR, formatDate, toRupeesNumber } from '@/utils/format';

// Vibrant, high-contrast fintech palette for the round category chart
const DONUT_COLORS = [
  '#38bdf8', // Sky
  '#a78bfa', // Violet
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#fb7185', // Coral Rose
  '#2dd4bf', // Teal
  '#f97316', // Orange
  '#e879f9', // Fuchsia
];

function formatAxisCompact(val) {
  if (!val) return '₹0';
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
  return `₹${val}`;
}

function daysUntilBadge(dueDate, status) {
  if (status === 'paid') return { text: 'Paid', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' };
  const diffDays = Math.ceil((new Date(dueDate).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  if (diffDays < 0) return { text: `${Math.abs(diffDays)}d overdue`, cls: 'bg-rose-500/20 text-rose-400 border-rose-500/35' };
  if (diffDays === 0) return { text: 'Due today', cls: 'bg-rose-500/20 text-rose-400 border-rose-500/35' };
  if (diffDays <= 5) return { text: `In ${diffDays}d`, cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };
  return { text: `In ${diffDays}d`, cls: 'bg-white/[0.06] text-zinc-300 border-white/[0.12]' };
}

function GlassFlowTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const income = payload.find((p) => p.dataKey === 'Income')?.value || 0;
  const expense = payload.find((p) => p.dataKey === 'Expense')?.value || 0;
  const net = income - expense;

  return (
    <div className="glass-modal px-4 py-3 text-xs space-y-1.5 min-w-[175px]">
      <p className="font-semibold text-white border-b border-white/[0.1] pb-1">{label}</p>
      <div className="flex items-center justify-between gap-4">
        <span className="text-zinc-400">Income</span>
        <span className="font-semibold text-emerald-400">
          +₹{Number(income).toLocaleString('en-IN')}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-zinc-400">Expense</span>
        <span className="font-semibold text-rose-400">
          -₹{Number(expense).toLocaleString('en-IN')}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 pt-1 border-t border-white/[0.08]">
        <span className="text-zinc-400">Net</span>
        <span className={`font-bold ${net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
          {net >= 0 ? '+' : '-'}₹{Math.abs(net).toLocaleString('en-IN')}
        </span>
      </div>
    </div>
  );
}

function GlassCategoryTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="glass-modal px-3.5 py-2.5 text-xs">
      <p className="font-semibold text-white">{item.category}</p>
      <p className="text-zinc-300 mt-0.5">
        {formatINR(item.amountPaise)} · <span className="text-white font-bold">{item.percentage}%</span>
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = new Date().toISOString().slice(0, 7);

  const [granularity, setGranularity] = useState('month'); // 'month' | 'day'
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [monthRange, setMonthRange] = useState(6);
  const [chartStyle, setChartStyle] = useState('area'); // 'area' | 'bar'

  const [overview, setOverview] = useState(null);
  const [cashFlow, setCashFlow] = useState([]);
  const [dailyBuckets, setDailyBuckets] = useState([]);
  const [breakdownData, setBreakdownData] = useState({ grandTotalPaise: 0, breakdown: [] });
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState('');
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [walletModalType, setWalletModalType] = useState('credit_card');
  const [tourOpen, setTourOpen] = useState(false);
  const [sampleAck, setSampleAck] = useState(false);

  useEffect(() => {
    if (!user) return;
    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    if (
      user.onboardingCompleted === false ||
      params?.get('welcome') === '1' ||
      params?.get('tour') === '1'
    ) {
      setTourOpen(true);
    }
  }, [user]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const periodParams =
        granularity === 'day'
          ? { granularity: 'day', date: selectedDate }
          : { granularity: 'month', month: selectedMonth };

      const calendarMonth =
        granularity === 'day' ? selectedDate.slice(0, 7) : selectedMonth;

      const [ovRes, cfRes, calRes, ebRes] = await Promise.all([
        api.get('/dashboard/overview', { params: periodParams }),
        api.get('/dashboard/cash-flow', {
          params:
            granularity === 'day'
              ? { granularity: 'day', date: selectedDate }
              : { granularity: 'month', months: monthRange, month: selectedMonth },
        }),
        api.get('/dashboard/cash-flow', {
          params: { granularity: 'day', month: calendarMonth },
        }),
        api.get('/dashboard/expense-breakdown', { params: periodParams }),
      ]);

      setOverview(ovRes.data.data);
      setCashFlow(
        (cfRes.data.data.cashFlow || []).map((c) => ({
          ...c,
          Income: toRupeesNumber(c.incomePaise),
          Expense: toRupeesNumber(c.expensePaise),
        }))
      );
      setDailyBuckets(calRes.data.data.cashFlow || []);
      const eb = ebRes.data.data || { grandTotalPaise: 0, breakdown: [] };
      setBreakdownData({
        grandTotalPaise: eb.grandTotalPaise || 0,
        breakdown: (eb.breakdown || []).map((b) => ({
          ...b,
          value: toRupeesNumber(b.amountPaise),
        })),
      });
    } catch (err) {
      setError(getApiError(err, 'Failed to load dashboard'));
    } finally {
      setLoading(false);
    }
  }, [granularity, selectedMonth, selectedDate, monthRange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLoadDemo = async () => {
    setSeeding(true);
    try {
      await api.post('/demo/seed');
      setSampleAck(true);
      await loadData();
    } catch (err) {
      setError(getApiError(err, 'Failed to load sample data'));
    } finally {
      setSeeding(false);
    }
  };

  const handlePayDueQuick = async (due) => {
    try {
      await api.post(`/dues/${due.id}/pay`, { accountId: due.accountId });
      await loadData();
    } catch (err) {
      setError(getApiError(err, 'Failed to pay due (check payment account)'));
    }
  };

  const yesterdayStr = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  const shiftSelectedMonth = (delta) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const shiftSelectedDate = (delta) => {
    const d = new Date(`${selectedDate}T00:00:00`);
    d.setDate(d.getDate() + delta);
    setSelectedDate(d.toISOString().slice(0, 10));
  };

  const formattedMonthChip = (() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  })();

  const formattedDayChip = new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const activeCalendarMonth = granularity === 'day' ? selectedDate.slice(0, 7) : selectedMonth;

  const isEmpty =
    overview &&
    overview.recentTransactions.length === 0 &&
    overview.investmentSummary.holdingsCount === 0;

  const assetTotal = Math.max(1, overview?.totalAssetsPaise || 0);
  const liabilityTotal = overview?.totalLiabilitiesPaise || 0;
  const debtRatio = Math.min(100, Math.round((liabilityTotal / (assetTotal + liabilityTotal)) * 100));

  return (
    <AppShell
      title="Overview"
      metaTitle={overview?.period?.label ? `Overview (${overview.period.label})` : 'Overview'}
      metaDescription={
        overview
          ? `Net Worth ${formatINR(overview.netWorthPaise)} · Spent ${formatINR(
              overview.monthlyExpensePaise
            )} in ${overview.period?.label}`
          : undefined
      }
      onQuickLogged={loadData}
      action={
        <div className="flex items-center gap-2">
          {isEmpty && (
            <button
              onClick={handleLoadDemo}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs btn-glass"
            >
              {seeding ? 'Loading...' : 'Sample Data'}
            </button>
          )}
          <Link
            href="/imports"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs btn-glass"
          >
            <Mail className="w-3.5 h-3.5" />
            Sync
          </Link>
        </div>
      }
    >
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm">
          {error}
        </div>
      )}

      {sampleAck && (
        <div className="mb-5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>
              Sample data (March 2026 – February 2027) is loaded. Explore your accounts, plans,
              and savings trends.
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/settings?reset=1"
              className="inline-flex items-center gap-1 text-white font-medium hover:underline underline-offset-4"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset All Data
            </Link>
            <button
              type="button"
              onClick={() => setSampleAck(false)}
              className="text-zinc-400 hover:text-white"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Period & Calendar Filter */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            <button
              onClick={() => setGranularity('month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                granularity === 'month' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Month
            </button>
            <button
              onClick={() => setGranularity('day')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                granularity === 'day' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Day
            </button>
          </div>

          <button
            onClick={() => setShowCalendar((prev) => !prev)}
            aria-pressed={showCalendar}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
              showCalendar
                ? 'bg-white text-black border-white'
                : 'bg-white/[0.03] text-zinc-400 border-white/[0.08] hover:text-white'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>Calendar</span>
            {showCalendar && (
              <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-emerald-500 text-black">
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {granularity === 'month' ? (
            <>
              <div className="inline-flex items-center p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                <button
                  onClick={() => shiftSelectedMonth(-1)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-xs font-medium text-white min-w-[78px] text-center">
                  {formattedMonthChip}
                </span>
                <button
                  onClick={() => shiftSelectedMonth(1)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {selectedMonth !== currentMonthStr && (
                <button
                  onClick={() => setSelectedMonth(currentMonthStr)}
                  className="px-2.5 py-1.5 text-xs btn-glass"
                >
                  Today
                </button>
              )}
              <div className="inline-flex p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                {[6, 12].map((m) => (
                  <button
                    key={m}
                    onClick={() => setMonthRange(m)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                      monthRange === m ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {m}M
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="inline-flex items-center p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                <button
                  onClick={() => shiftSelectedDate(-1)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
                  aria-label="Previous day"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-xs font-medium text-white min-w-[92px] text-center">
                  {formattedDayChip}
                </span>
                <button
                  onClick={() => shiftSelectedDate(1)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
                  aria-label="Next day"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                onClick={() => setSelectedDate(todayStr)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border ${
                  selectedDate === todayStr
                    ? 'bg-white text-black border-white'
                    : 'btn-glass text-zinc-300'
                }`}
              >
                Today
              </button>
              <button
                onClick={() => setSelectedDate(yesterdayStr)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border ${
                  selectedDate === yesterdayStr
                    ? 'bg-white text-black border-white'
                    : 'btn-glass text-zinc-300'
                }`}
              >
                Yesterday
              </button>
            </>
          )}
        </div>
      </div>

      {/* Expense Calendar directly below filter */}
      {showCalendar && !loading && (
        <div className="mb-5">
          <ExpenseCalendar
            monthStr={activeCalendarMonth}
            dailyBuckets={dailyBuckets}
            selectedDate={granularity === 'day' ? selectedDate : ''}
            onSelectDate={(dateKey) => {
              if (granularity === 'day' && selectedDate === dateKey) {
                setGranularity('month');
                setSelectedMonth(dateKey.slice(0, 7));
              } else {
                setSelectedDate(dateKey);
                setGranularity('day');
              }
            }}
            onChangeMonth={(nextMonth) => {
              setGranularity('month');
              setSelectedMonth(nextMonth);
            }}
          />
        </div>
      )}

      {loading ? (
        <div className="h-44 glass-card animate-pulse" />
      ) : (
        overview && (
          <div className="space-y-6">
            {isEmpty && (
              <div className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    No entries in {overview.period?.label || 'this period'}
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Add your first transaction or load sample accounts to explore.
                  </p>
                </div>
                <button
                  onClick={handleLoadDemo}
                  disabled={seeding}
                  className="px-3.5 py-2 text-xs btn-primary"
                >
                  {seeding ? 'Loading...' : 'Load Sample Data'}
                </button>
              </div>
            )}

            {/* Clean Balance & Period Summary */}
            <section className="glass-card p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-zinc-400">Net Worth</p>
                  <p
                    className={`text-3xl sm:text-4xl font-bold tracking-tight mt-1 ${
                      overview.netWorthPaise >= 0 ? 'text-white' : 'text-rose-400'
                    }`}
                  >
                    {formatINR(overview.netWorthPaise)}
                  </p>
                </div>

                <div className="w-full sm:w-64 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-emerald-400">
                      Assets {formatINR(overview.totalAssetsPaise)}
                    </span>
                    <span className="text-rose-400">
                      Debt {formatINR(overview.totalLiabilitiesPaise)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-emerald-500/25 overflow-hidden flex">
                    <div
                      className="h-full bg-emerald-400"
                      style={{ width: `${100 - debtRatio}%` }}
                    />
                    <div
                      className="h-full bg-rose-500"
                      style={{ width: `${debtRatio}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 pt-5 mt-5 border-t border-white/[0.07]">
                <div>
                  <p className="text-xs text-zinc-400">Income ({overview.period?.label})</p>
                  <p className="text-lg sm:text-xl font-semibold text-emerald-400 mt-1">
                    +{formatINR(overview.monthlyIncomePaise)}
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Saved {overview.monthlySavingsPaise >= 0 ? '+' : ''}
                    {formatINR(overview.monthlySavingsPaise)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-zinc-400">Spent ({overview.period?.label})</p>
                  <p className="text-lg sm:text-xl font-semibold text-rose-400 mt-1">
                    -{formatINR(overview.monthlyExpensePaise)}
                  </p>
                  {overview.savingsComparison?.hasBaseline ? (
                    <p
                      className={`text-[11px] font-medium mt-0.5 ${
                        overview.savingsComparison.direction === 'saved'
                          ? 'text-emerald-400'
                          : overview.savingsComparison.direction === 'increased'
                          ? 'text-rose-400'
                          : 'text-zinc-400'
                      }`}
                    >
                      {overview.savingsComparison.direction === 'saved'
                        ? `${overview.savingsComparison.savedPercent}% (${formatINR(
                            overview.savingsComparison.savedAmountPaise
                          )}) Saved From ${overview.savingsComparison.previousLabel}`
                        : overview.savingsComparison.direction === 'increased'
                        ? `${overview.savingsComparison.savedPercent}% (${formatINR(
                            Math.abs(overview.savingsComparison.savedAmountPaise)
                          )}) More Than ${overview.savingsComparison.previousLabel}`
                        : `Same as ${overview.savingsComparison.previousLabel}`}
                    </p>
                  ) : (
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Cash {formatINR(overview.accountsSummary.cashBalancePaise)} · Bank{' '}
                      {formatINR(overview.accountsSummary.bankBalancePaise)}
                    </p>
                  )}
                </div>

                <Link href="/investments" className="group block">
                  <p className="text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors">
                    Investments
                  </p>
                  <p className="text-lg sm:text-xl font-semibold text-white mt-1">
                    {formatINR(overview.investmentSummary.currentValuePaise)}
                  </p>
                  <p
                    className={`text-[11px] font-medium mt-0.5 ${
                      overview.investmentSummary.unrealizedPnlPaise >= 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {overview.investmentSummary.unrealizedPnlPaise >= 0 ? '+' : ''}
                    {formatINR(overview.investmentSummary.unrealizedPnlPaise)} (
                    {overview.investmentSummary.totalReturnPercent}%)
                  </p>
                </Link>

                <Link href="/accounts" className="group block">
                  <p className="text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors">
                    Cards &amp; Loans
                  </p>
                  <p
                    className={`text-lg sm:text-xl font-semibold mt-1 ${
                      overview.accountsSummary.creditCardDebtPaise +
                        overview.accountsSummary.loanDuePaise >
                      0
                        ? 'text-rose-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {formatINR(
                      overview.accountsSummary.creditCardDebtPaise +
                        overview.accountsSummary.loanDuePaise
                    )}
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    {overview.accountsCount} Accounts
                  </p>
                </Link>
              </div>

              {/* Monthly Savings Goal & Category Savings Highlights */}
              {(overview.savingsGoalPaise > 0 ||
                overview.savingsComparison?.savedCategories?.length > 0 ||
                overview.savingsComparison?.increasedCategories?.length > 0) && (
                <div className="pt-4 mt-5 border-t border-white/[0.07] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="w-full lg:max-w-xs space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <Link
                        href="/settings"
                        className="text-zinc-400 hover:text-white transition-colors"
                      >
                        Monthly Savings Goal ({overview.goalProgressPercent}%)
                      </Link>
                      <span className="text-zinc-200 font-medium tabular-nums">
                        {formatINR(Math.max(0, overview.monthlySavingsPaise))} /{' '}
                        {formatINR(overview.savingsGoalPaise)}
                      </span>
                    </div>
                    <div className="h-1 rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-all"
                        style={{ width: `${Math.min(100, overview.goalProgressPercent || 0)}%` }}
                      />
                    </div>
                    {overview.safeDailyAllowancePaise > 0 && (
                      <p className="text-[11px] text-zinc-500">
                        Safe Daily Spend to Hit Goal:{' '}
                        <span className="text-zinc-300 font-medium tabular-nums">
                          {formatINR(overview.safeDailyAllowancePaise)}/day
                        </span>
                      </p>
                    )}
                  </div>

                  {(overview.savingsComparison?.savedCategories?.length > 0 ||
                    overview.savingsComparison?.increasedCategories?.length > 0) && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {overview.savingsComparison.savedCategories.map((c) => (
                        <span
                          key={c.category}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 tabular-nums"
                        >
                          {c.category}: {c.percent}% ({formatINR(c.savedPaise)}) Saved
                        </span>
                      ))}
                      {overview.savingsComparison.increasedCategories.map((c) => (
                        <span
                          key={c.category}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 tabular-nums"
                        >
                          {c.category}: +{c.percent}% ({formatINR(Math.abs(c.savedPaise))})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Accounts & Cards (Swipeable on mobile, Grid on desktop) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">Accounts &amp; Cards</h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setWalletModalType('credit_card');
                      setWalletModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs btn-glass"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Account
                  </button>
                  <Link
                    href="/accounts"
                    className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-0.5"
                  >
                    All <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {overview.accounts?.length > 0 && (
                <div className="flex lg:grid lg:grid-cols-3 gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1 -mx-4 px-4 lg:mx-0 lg:px-0">
                  {overview.accounts.slice(0, 6).map((acc) => (
                    <div key={acc.id} className="min-w-[275px] sm:min-w-[300px] lg:min-w-0 snap-start">
                      <WalletCard account={acc} compact />
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 p-5 glass-card">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h2 className="text-sm font-semibold text-white">
                    {granularity === 'day'
                      ? `Daily Cash Flow (${overview.period?.label})`
                      : `Cash Flow (${monthRange}M)`}
                  </h2>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="flex items-center gap-1.5 text-emerald-400">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" /> Income
                      </span>
                      <span className="flex items-center gap-1.5 text-rose-400">
                        <span className="w-2 h-2 rounded-full bg-rose-400" /> Expense
                      </span>
                    </div>
                    <div className="inline-flex p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.08]">
                      <button
                        onClick={() => setChartStyle('area')}
                        className={`px-2 py-1 rounded-md text-[10px] font-medium ${
                          chartStyle === 'area' ? 'bg-white text-black' : 'text-zinc-400'
                        }`}
                      >
                        Line
                      </button>
                      <button
                        onClick={() => setChartStyle('bar')}
                        className={`px-2 py-1 rounded-md text-[10px] font-medium ${
                          chartStyle === 'bar' ? 'bg-white text-black' : 'text-zinc-400'
                        }`}
                      >
                        Bars
                      </button>
                    </div>
                  </div>
                </div>

                <div className="h-60 sm:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    {chartStyle === 'area' ? (
                      <AreaChart data={cashFlow} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#10b981" stopOpacity={0.38} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                          </linearGradient>
                          <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.38} />
                            <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          vertical={false}
                          stroke="rgba(255,255,255,0.06)"
                          strokeDasharray="2 6"
                        />
                        <XAxis
                          dataKey="label"
                          stroke="#71717a"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          minTickGap={18}
                        />
                        <YAxis
                          stroke="#71717a"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={formatAxisCompact}
                        />
                        <Tooltip
                          content={<GlassFlowTooltip />}
                          cursor={{ stroke: 'rgba(255,255,255,0.2)', strokeWidth: 1 }}
                        />
                        <Area
                          type="monotone"
                          dataKey="Income"
                          stroke="#10b981"
                          strokeWidth={2.5}
                          fill="url(#incomeGrad)"
                          activeDot={{ r: 5, fill: '#10b981', stroke: '#000', strokeWidth: 2 }}
                        />
                        <Area
                          type="monotone"
                          dataKey="Expense"
                          stroke="#f43f5e"
                          strokeWidth={2.5}
                          fill="url(#expenseGrad)"
                          activeDot={{ r: 5, fill: '#f43f5e', stroke: '#000', strokeWidth: 2 }}
                        />
                      </AreaChart>
                    ) : (
                      <BarChart data={cashFlow} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="incomeBarGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#10b981" stopOpacity={0.95} />
                            <stop offset="100%" stopColor="#10b981" stopOpacity={0.3} />
                          </linearGradient>
                          <linearGradient id="expenseBarGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.95} />
                            <stop offset="100%" stopColor="#f43f5e" stopOpacity={0.3} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          vertical={false}
                          stroke="rgba(255,255,255,0.06)"
                          strokeDasharray="2 6"
                        />
                        <XAxis
                          dataKey="label"
                          stroke="#71717a"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          minTickGap={18}
                        />
                        <YAxis
                          stroke="#71717a"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={formatAxisCompact}
                        />
                        <Tooltip
                          content={<GlassFlowTooltip />}
                          cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                        />
                        <Bar dataKey="Income" fill="url(#incomeBarGrad)" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Expense" fill="url(#expenseBarGrad)" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Colorful Round Category Donut Ring */}
              <div className="p-5 glass-card flex flex-col">
                <div className="mb-2">
                  <h2 className="text-sm font-semibold text-white">
                    By Category ({overview.period?.label})
                  </h2>
                </div>

                {breakdownData.breakdown.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-sm text-zinc-500 py-14">
                    No expenses in {overview.period?.label}
                  </div>
                ) : (
                  <>
                    <div className="relative h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={breakdownData.breakdown}
                            dataKey="value"
                            nameKey="category"
                            innerRadius={60}
                            outerRadius={84}
                            paddingAngle={4}
                            cornerRadius={7}
                            stroke="none"
                          >
                            {breakdownData.breakdown.map((entry, idx) => (
                              <Cell
                                key={entry.category}
                                fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip content={<GlassCategoryTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-[11px] text-zinc-400">
                          Total Spend
                        </span>
                        <span className="text-base font-bold text-white mt-0.5">
                          {formatINR(breakdownData.grandTotalPaise)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2.5 mt-2">
                      {breakdownData.breakdown.slice(0, 5).map((item, idx) => {
                        const color = DONUT_COLORS[idx % DONUT_COLORS.length];
                        return (
                          <div key={item.category} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="flex items-center gap-2 text-zinc-200 truncate">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0"
                                  style={{ backgroundColor: color }}
                                />
                                {item.category}
                              </span>
                              <span className="text-zinc-300 font-medium">
                                {formatINR(item.amountPaise)}{' '}
                                <span className="text-zinc-500">({item.percentage}%)</span>
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{ width: `${item.percentage}%`, backgroundColor: color }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Upcoming Bills & Recent Transactions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="p-5 glass-card">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-zinc-400" />
                    Upcoming Bills
                  </h2>
                  <Link href="/expenses" className="text-xs text-zinc-400 hover:text-white">
                    All
                  </Link>
                </div>
                {overview.upcomingDues.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-8 text-center">No upcoming bills.</p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {overview.upcomingDues.map((due) => {
                      const badge = daysUntilBadge(due.dueDate, due.status);
                      return (
                        <div
                          key={due.id}
                          className="py-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <CategoryIconBox category={due.category} size="sm" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-white truncate">{due.title}</p>
                              <p className="text-xs text-zinc-500 truncate">
                                {due.category} · {formatDate(due.dueDate)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <div className="text-right">
                              <p className="text-sm font-semibold text-white">
                                {formatINR(due.amountPaise)}
                              </p>
                              <span
                                className={`inline-block text-[10px] font-medium px-2 py-0.5 rounded-full border ${badge.cls}`}
                              >
                                {badge.text}
                              </span>
                            </div>
                            {due.accountId && (
                              <button
                                onClick={() => handlePayDueQuick(due)}
                                title="Mark paid"
                                className="p-2 rounded-xl bg-white/[0.06] hover:bg-emerald-500/20 hover:text-emerald-400 text-zinc-300 transition-colors"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="p-5 glass-card">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-white">Recent Transactions</h2>
                  <Link href="/expenses" className="text-xs text-zinc-400 hover:text-white">
                    See All
                  </Link>
                </div>
                {overview.recentTransactions.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-8 text-center">
                    No activity in {overview.period?.label}.
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {overview.recentTransactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <CategoryIconBox category={tx.category} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                              {tx.merchant || tx.category}
                            </p>
                            <p className="text-xs text-zinc-500 truncate">
                              {tx.category} · {tx.accountName} · {formatDate(tx.occurredAt)}
                            </p>
                          </div>
                        </div>
                        <p
                          className={`text-sm font-semibold shrink-0 ${
                            tx.type === 'income'
                              ? 'text-emerald-400'
                              : tx.type === 'expense'
                              ? 'text-rose-400'
                              : 'text-zinc-200'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                          {formatINR(tx.amountPaise)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}

      <AddWalletModal
        open={walletModalOpen}
        initialType={walletModalType}
        bankAccounts={(overview?.accounts || []).filter((a) => a.type === 'bank')}
        onClose={() => setWalletModalOpen(false)}
        onCreated={loadData}
      />

      <WelcomeTourModal
        open={tourOpen}
        user={user}
        onClose={() => {
          setTourOpen(false);
          if (typeof window !== 'undefined' && window.location.search) {
            window.history.replaceState({}, '', '/dashboard');
          }
        }}
        onCompleted={async ({ sampleLoaded }) => {
          if (sampleLoaded) setSampleAck(true);
          await Promise.all([refreshUser(), loadData()]);
        }}
      />
    </AppShell>
  );
}
