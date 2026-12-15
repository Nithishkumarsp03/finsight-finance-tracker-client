'use client';

import { useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatINR } from '@/utils/format';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatCompact(paise) {
  const r = Number(paise || 0) / 100;
  if (r <= 0) return '';
  if (r >= 100000) return `₹${(r / 100000).toFixed(1)}L`;
  if (r >= 1000) return `₹${(r / 1000).toFixed(1)}k`;
  return `₹${Math.round(r)}`;
}

export default function ExpenseCalendar({
  monthStr, // 'YYYY-MM'
  dailyBuckets = [],
  selectedDate = '',
  onSelectDate,
  onChangeMonth,
}) {
  const [hoveredDay, setHoveredDay] = useState(null);

  const [year, month] = monthStr.split('-').map(Number);
  const firstDay = new Date(year, month - 1, 1);
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const todayStr = new Date().toISOString().slice(0, 10);

  const bucketByDate = {};
  let maxExpensePaise = 0;
  let monthTotalExpense = 0;
  let activeSpendDays = 0;

  for (const b of dailyBuckets) {
    if (!b.date) continue;
    bucketByDate[b.date] = b;
    if (b.expensePaise > maxExpensePaise) maxExpensePaise = b.expensePaise;
    if (b.expensePaise > 0) {
      monthTotalExpense += b.expensePaise;
      activeSpendDays += 1;
    }
  }

  const cells = [];
  for (let i = 0; i < startOffset; i += 1) {
    cells.push({ empty: true, key: `empty-${i}` });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const colIndex = (startOffset + day - 1) % 7;
    cells.push({
      empty: false,
      day,
      dateKey,
      colIndex,
      data: bucketByDate[dateKey] || {
        date: dateKey,
        incomePaise: 0,
        expensePaise: 0,
        txCount: 0,
        topCategories: [],
      },
    });
  }

  const monthTitle = firstDay.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta) => {
    const d = new Date(year, month - 1 + delta, 1);
    const next = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    onChangeMonth?.(next);
  };

  const getHeatStyle = (expensePaise) => {
    if (!expensePaise || maxExpensePaise <= 0) {
      return {
        cell: 'bg-white/[0.025] border-white/[0.07] hover:border-white/25',
        bar: '',
      };
    }
    const ratio = expensePaise / maxExpensePaise;
    if (ratio >= 0.7) {
      return {
        cell: 'bg-rose-500/[0.18] border-rose-500/40 hover:border-rose-400',
        bar: 'bg-rose-400',
      };
    }
    if (ratio >= 0.35) {
      return {
        cell: 'bg-amber-500/[0.14] border-amber-500/35 hover:border-amber-300',
        bar: 'bg-amber-400',
      };
    }
    return {
      cell: 'bg-white/[0.06] border-white/[0.16] hover:border-white/40',
      bar: 'bg-zinc-300',
    };
  };

  return (
    <div className="glass-card p-5 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/[0.08] border border-white/[0.14] flex items-center justify-center">
            <CalendarIcon className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Expense Calendar — {monthTitle}
            </h2>
            <p className="text-[11px] text-zinc-400">
              Hover any day for spend details · Click a day to filter ({activeSpendDays} active
              spend days · {formatINR(monthTotalExpense)} total)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 text-[10px] text-zinc-400">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-white/[0.06] border border-white/20" /> Low
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-amber-500/30 border border-amber-400/50" />{' '}
              Medium
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-rose-500/35 border border-rose-400/60" />{' '}
              High
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> Income
            </span>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-xs font-semibold text-white min-w-[92px] text-center">
              {firstDay.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
              aria-label="Next month"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 gap-2 mb-2">
        {WEEKDAYS.map((w) => (
          <div
            key={w}
            className="text-center text-[11px] font-medium text-zinc-500 py-1"
          >
            {w}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-2">
        {cells.map((cell) => {
          if (cell.empty) {
            return <div key={cell.key} className="h-16 sm:h-20 rounded-xl bg-transparent" />;
          }

          const { day, dateKey, colIndex, data } = cell;
          const isToday = dateKey === todayStr;
          const isSelected = dateKey === selectedDate;
          const heat = getHeatStyle(data.expensePaise);
          const isHovered = hoveredDay === dateKey;

          // Prevent edge clipping for hover card
          const tooltipPos =
            colIndex <= 1
              ? 'left-0'
              : colIndex >= 5
              ? 'right-0'
              : 'left-1/2 -translate-x-1/2';

          return (
            <div
              key={dateKey}
              onMouseEnter={() => setHoveredDay(dateKey)}
              onMouseLeave={() => setHoveredDay((prev) => (prev === dateKey ? null : prev))}
              className="relative"
            >
              <button
                type="button"
                onClick={() => onSelectDate?.(dateKey)}
                className={`w-full h-16 sm:h-20 p-2 rounded-xl border text-left flex flex-col justify-between transition-all ${
                  heat.cell
                } ${
                  isSelected
                    ? 'ring-2 ring-white border-white'
                    : isToday
                    ? 'ring-1 ring-white/40'
                    : ''
                } hover:scale-[1.02]`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`text-xs font-semibold ${
                      isToday
                        ? 'px-1.5 py-0.5 rounded-md bg-white text-black text-[10px]'
                        : 'text-zinc-200'
                    }`}
                  >
                    {day}
                  </span>
                  <div className="flex items-center gap-1">
                    {data.incomePaise > 0 && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                        title={`Income: ${formatINR(data.incomePaise)}`}
                      />
                    )}
                    {data.txCount > 0 && (
                      <span className="hidden sm:inline text-[9px] text-zinc-400">
                        {data.txCount}x
                      </span>
                    )}
                  </div>
                </div>

                <div className="w-full">
                  {data.expensePaise > 0 ? (
                    <>
                      <p className="text-[10px] sm:text-xs font-bold text-white truncate">
                        {formatCompact(data.expensePaise)}
                      </p>
                      <div className="h-1 rounded-full bg-black/30 mt-1 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${heat.bar}`}
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(18, Math.round((data.expensePaise / Math.max(1, maxExpensePaise)) * 100))
                            )}%`,
                          }}
                        />
                      </div>
                    </>
                  ) : data.incomePaise > 0 ? (
                    <p className="text-[10px] font-semibold text-emerald-400 truncate">
                      +{formatCompact(data.incomePaise)}
                    </p>
                  ) : (
                    <span className="text-[10px] text-zinc-600">—</span>
                  )}
                </div>
              </button>

              {/* Frosted Glass Hover Breakdown Card */}
              {isHovered && (
                <div
                  className={`pointer-events-none absolute bottom-full mb-2 z-40 w-56 glass-modal p-3.5 text-xs shadow-2xl ${tooltipPos}`}
                >
                  <div className="flex items-center justify-between border-b border-white/[0.1] pb-1.5 mb-2">
                    <span className="font-semibold text-white">
                      {new Date(`${dateKey}T00:00:00`).toLocaleDateString('en-IN', {
                        weekday: 'short',
                        day: '2-digit',
                        month: 'short',
                      })}
                    </span>
                    <span className="text-[10px] text-zinc-400">
                      {data.txCount} txn{data.txCount === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Spent</span>
                      <span className="font-bold text-rose-400">
                        -{formatINR(data.expensePaise)}
                      </span>
                    </div>
                    {data.incomePaise > 0 && (
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Income</span>
                        <span className="font-bold text-emerald-400">
                          +{formatINR(data.incomePaise)}
                        </span>
                      </div>
                    )}
                  </div>

                  {data.topCategories?.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-white/[0.08] space-y-1">
                      {data.topCategories.map((c) => (
                        <div key={c.category} className="flex justify-between text-[11px]">
                          <span className="text-zinc-300 truncate max-w-[115px]">
                            {c.category}
                          </span>
                          <span className="text-white font-medium">
                            {formatINR(c.amountPaise)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {data.txCount === 0 && (
                    <p className="text-[11px] text-zinc-500 mt-1.5">No transactions recorded.</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
