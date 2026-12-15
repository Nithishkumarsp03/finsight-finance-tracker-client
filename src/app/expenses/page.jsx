'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Repeat,
  ChevronRight as ChevronRow,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { CategoryIconBox } from '@/components/CategoryBadge';
import api, { getApiError } from '@/services/api';
import {
  EXPENSE_CATEGORIES,
  formatDate,
  formatINR,
  toPaiseInput,
  toRupeesNumber,
} from '@/utils/format';

const BILL_PRESETS = [
  { label: 'Monthly', title: 'Monthly Rent', dueType: 'rent', category: 'Rent', repeatChoice: '1m' },
  { label: 'Every 2 mo', title: '', dueType: 'subscription', category: 'Utilities', repeatChoice: '2m' },
  { label: 'Quarterly', title: '', dueType: 'subscription', category: 'Other', repeatChoice: '3m' },
  { label: 'Yearly', title: '', dueType: 'subscription', category: 'Other', repeatChoice: '1y' },
];

function mapRepeatChoice(choice, customCount, customUnit) {
  if (choice === 'one_time') return { frequency: 'one_time', intervalCount: 1, intervalUnit: 'months' };
  if (choice === '1m') return { frequency: 'monthly', intervalCount: 1, intervalUnit: 'months' };
  if (choice === '2m') return { frequency: 'custom', intervalCount: 2, intervalUnit: 'months' };
  if (choice === '3m') return { frequency: 'quarterly', intervalCount: 3, intervalUnit: 'months' };
  if (choice === '6m') return { frequency: 'custom', intervalCount: 6, intervalUnit: 'months' };
  if (choice === '1y') return { frequency: 'yearly', intervalCount: 1, intervalUnit: 'years' };
  return {
    frequency: 'custom',
    intervalCount: Math.max(1, Number(customCount) || 1),
    intervalUnit: customUnit || 'months',
  };
}

function getMonthBounds(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 0, 23, 59, 59, 999);
  return {
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    label: start.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
  };
}

function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatDayHeading(dateKey) {
  const today = new Date().toISOString().slice(0, 10);
  const yestDate = new Date();
  yestDate.setDate(yestDate.getDate() - 1);
  const yesterday = yestDate.toISOString().slice(0, 10);

  if (dateKey === today) return 'Today';
  if (dateKey === yesterday) return 'Yesterday';
  return new Date(`${dateKey}T12:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export default function ExpensesPage() {
  const currentMonthStr = new Date().toISOString().slice(0, 7);

  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [mobileSection, setMobileSection] = useState('transactions'); // 'transactions' | 'bills' | 'limits'

  const [transactions, setTransactions] = useState([]);
  const [txSummary, setTxSummary] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [plans, setPlans] = useState([]);
  const [dues, setDues] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingInline, setSavingInline] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterAccountId, setFilterAccountId] = useState('');

  // Minimal 1-line quick composer
  const [showComposer, setShowComposer] = useState(false);
  const [inlineForm, setInlineForm] = useState({
    accountId: '',
    type: 'expense',
    category: 'Food & Dining',
    amount: '',
    merchant: '',
    planId: '',
    occurredAt: new Date().toISOString().slice(0, 10),
  });

  // Transaction inspect / edit modal
  const [activeTx, setActiveTx] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteTx, setConfirmDeleteTx] = useState(false);

  // Bills & Spending Limits modals
  const [showDueModal, setShowDueModal] = useState(false);
  const [showBudgetModal, setShowBudgetModal] = useState(false);

  const [dueForm, setDueForm] = useState({
    title: '',
    dueType: 'rent',
    category: 'Rent',
    amount: '',
    dueDate: new Date().toISOString().slice(0, 10),
    repeatChoice: '1m',
    customCount: '2',
    customUnit: 'months',
    autoLog: true,
    accountId: '',
    linkedLoanOrCardId: '',
  });

  const [budgetForm, setBudgetForm] = useState({
    category: 'Food & Dining',
    month: currentMonthStr,
    limit: '',
  });

  const monthBounds = useMemo(() => getMonthBounds(selectedMonth), [selectedMonth]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [txRes, sumRes, accRes, dueRes, budRes, planRes] = await Promise.all([
        api.get('/transactions', {
          params: {
            startDate: monthBounds.startDate,
            endDate: monthBounds.endDate,
            search: search || undefined,
            type: filterType || undefined,
            category: filterCategory || undefined,
            accountId: filterAccountId || undefined,
            limit: 100,
          },
        }),
        api.get('/transactions/summary', {
          params: {
            startDate: monthBounds.startDate,
            endDate: monthBounds.endDate,
          },
        }),
        api.get('/accounts'),
        api.get('/dues'),
        api.get('/budgets', { params: { month: selectedMonth } }),
        api.get('/plans'),
      ]);

      const accList = accRes.data.data.accounts || [];
      setAccounts(accList);
      setPlans(planRes.data.data.plans || []);
      setTransactions(txRes.data.data.transactions || []);
      setTxSummary(sumRes.data.data || null);
      setDues(dueRes.data.data.dues || []);
      setBudgets(budRes.data.data.budgets || []);

      if (accList.length > 0 && !inlineForm.accountId) {
        setInlineForm((prev) => ({ ...prev, accountId: accList[0].id }));
        setDueForm((prev) => ({ ...prev, accountId: accList[0].id }));
      }
    } catch (err) {
      setError(getApiError(err, 'Failed to load expenses'));
    } finally {
      setLoading(false);
    }
  }, [
    monthBounds.startDate,
    monthBounds.endDate,
    selectedMonth,
    search,
    filterType,
    filterCategory,
    filterAccountId,
    inlineForm.accountId,
  ]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Group transactions by date
  const groupedTransactions = useMemo(() => {
    const map = new Map();
    for (const tx of transactions) {
      const key = String(tx.occurredAt || '').slice(0, 10) || 'unknown';
      if (!map.has(key)) {
        map.set(key, { dateKey: key, items: [], spentPaise: 0 });
      }
      const bucket = map.get(key);
      bucket.items.push(tx);
      if (tx.type === 'expense') bucket.spentPaise += tx.amountPaise;
    }
    return Array.from(map.values());
  }, [transactions]);

  const handleInlineSubmit = async (e) => {
    e.preventDefault();
    if (!inlineForm.amount || Number(inlineForm.amount) <= 0) return;
    setError('');
    setNotice('');
    setSavingInline(true);
    try {
      await api.post('/transactions', {
        accountId: inlineForm.accountId,
        type: inlineForm.type,
        category: inlineForm.category,
        amountPaise: toPaiseInput(inlineForm.amount),
        merchant: inlineForm.merchant,
        planId: inlineForm.planId || null,
        occurredAt: inlineForm.occurredAt,
      });
      setInlineForm((prev) => ({ ...prev, amount: '', merchant: '' }));
      setNotice('Entry added');
      loadAll();
    } catch (err) {
      setError(getApiError(err, 'Could not add entry'));
    } finally {
      setSavingInline(false);
    }
  };

  const openTxDetail = (tx) => {
    setActiveTx(tx);
    setConfirmDeleteTx(false);
    setEditForm({
      type: tx.type === 'transfer' ? 'expense' : tx.type,
      amount: String(toRupeesNumber(tx.amountPaise)),
      merchant: tx.merchant || '',
      category: tx.category || 'Other',
      accountId: tx.account?.id || accounts[0]?.id || '',
      planId: tx.planId || '',
      occurredAt: String(tx.occurredAt || '').slice(0, 10),
      description: tx.description || '',
    });
  };

  const handleSaveEditTx = async (e) => {
    e.preventDefault();
    if (!activeTx || !editForm) return;
    setError('');
    setSavingEdit(true);
    try {
      await api.patch(`/transactions/${activeTx.id}`, {
        type: activeTx.type === 'transfer' ? 'transfer' : editForm.type,
        amountPaise: toPaiseInput(editForm.amount),
        merchant: editForm.merchant,
        category: editForm.category,
        accountId: editForm.accountId,
        planId: editForm.planId || null,
        occurredAt: editForm.occurredAt,
        description: editForm.description,
      });
      setActiveTx(null);
      setEditForm(null);
      setNotice('Entry updated');
      loadAll();
    } catch (err) {
      setError(getApiError(err, 'Failed to update entry'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteTx = async () => {
    if (!activeTx) return;
    try {
      await api.delete(`/transactions/${activeTx.id}`);
      setActiveTx(null);
      setEditForm(null);
      setConfirmDeleteTx(false);
      setNotice('Entry deleted');
      loadAll();
    } catch (err) {
      setError(getApiError(err, 'Failed to delete entry'));
    }
  };

  const handleCreateDue = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const interval = mapRepeatChoice(
      dueForm.repeatChoice,
      dueForm.customCount,
      dueForm.customUnit
    );
    const needsLinked =
      dueForm.dueType === 'loan_emi' || dueForm.dueType === 'credit_card_bill';
    try {
      await api.post('/dues', {
        title: dueForm.title,
        dueType: dueForm.dueType,
        category: dueForm.category,
        amountPaise: toPaiseInput(dueForm.amount),
        dueDate: dueForm.dueDate,
        frequency: interval.frequency,
        intervalCount: interval.intervalCount,
        intervalUnit: interval.intervalUnit,
        autoLog: Boolean(dueForm.autoLog),
        accountId: dueForm.accountId || null,
        linkedLoanOrCardId: needsLinked ? dueForm.linkedLoanOrCardId || null : null,
      });
      setShowDueModal(false);
      setDueForm((prev) => ({ ...prev, title: '', amount: '' }));
      setNotice('Scheduled bill added');
      loadAll();
    } catch (err) {
      setError(getApiError(err, 'Failed to save scheduled bill'));
    }
  };

  const handleToggleDueAutoLog = async (due) => {
    try {
      await api.patch(`/dues/${due.id}`, { autoLog: !due.autoLog });
      loadAll();
    } catch (err) {
      setError(getApiError(err, 'Failed to update auto-record'));
    }
  };

  const handleDeleteDue = async (dueId) => {
    try {
      await api.delete(`/dues/${dueId}`);
      loadAll();
    } catch (err) {
      setError(getApiError(err, 'Failed to remove bill'));
    }
  };

  const handlePayDue = async (due) => {
    const payAccountId = due.accountId || accounts[0]?.id;
    if (!payAccountId) {
      setError('Add an account first to record payment.');
      return;
    }
    try {
      await api.post(`/dues/${due.id}/pay`, { accountId: payAccountId });
      setNotice(`Paid ${due.title}`);
      loadAll();
    } catch (err) {
      setError(getApiError(err, 'Failed to record payment'));
    }
  };

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.put('/budgets', {
        category: budgetForm.category,
        month: budgetForm.month,
        limitPaise: toPaiseInput(budgetForm.limit),
      });
      setShowBudgetModal(false);
      setBudgetForm((prev) => ({ ...prev, limit: '' }));
      setNotice('Spending limit saved');
      loadAll();
    } catch (err) {
      setError(getApiError(err, 'Failed to save limit'));
    }
  };

  const incomePaise = txSummary?.incomePaise || 0;
  const expensePaise = txSummary?.expensePaise || 0;
  const savedPaise = incomePaise - expensePaise;
  const showLinkedSelector =
    dueForm.dueType === 'loan_emi' || dueForm.dueType === 'credit_card_bill';

  const BillsSection = (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold text-zinc-300">
          Recurring Bills ({dues.length})
        </h2>
        <button
          onClick={() => setShowDueModal(true)}
          className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white font-medium"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Bill
        </button>
      </div>

      {dues.length === 0 ? (
        <div className="py-8 text-center border border-dashed border-white/[0.08] rounded-xl">
          <p className="text-xs text-zinc-500">No recurring bills yet.</p>
          <button
            onClick={() => setShowDueModal(true)}
            className="mt-2 text-xs text-white underline underline-offset-4"
          >
            Schedule rent, EMI or utility
          </button>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
          {dues.map((due) => (
            <div key={due.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-white truncate">{due.title}</p>
                  {due.autoLog && (
                    <span className="text-[10px] font-medium text-emerald-400">Auto</span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 truncate mt-0.5">
                  {due.intervalLabel || due.frequency} · Due {formatDate(due.dueDate)}
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="text-right">
                  <p className="text-sm font-medium text-white tabular-nums">
                    {formatINR(due.amountPaise)}
                  </p>
                  {due.frequency !== 'one_time' && (
                    <button
                      onClick={() => handleToggleDueAutoLog(due)}
                      className="text-[10px] text-zinc-500 hover:text-zinc-300"
                    >
                      {due.autoLog ? 'Auto On' : 'Auto Off'}
                    </button>
                  )}
                </div>
                {due.status !== 'paid' && (
                  <button
                    onClick={() => handlePayDue(due)}
                    className="px-2.5 py-1.5 rounded-lg bg-white text-black hover:bg-zinc-200 text-xs font-medium"
                  >
                    Pay
                  </button>
                )}
                <button
                  onClick={() => handleDeleteDue(due.id)}
                  className="p-1.5 rounded-lg text-zinc-600 hover:text-rose-400"
                  aria-label="Remove bill"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  const LimitsSection = (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold text-zinc-300">
          Monthly Limits ({budgets.length})
        </h2>
        <button
          onClick={() => {
            setBudgetForm((p) => ({ ...p, month: selectedMonth }));
            setShowBudgetModal(true);
          }}
          className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white font-medium"
        >
          <Plus className="w-3.5 h-3.5" />
          Set Limit
        </button>
      </div>

      {budgets.length === 0 ? (
        <div className="py-8 text-center border border-dashed border-white/[0.08] rounded-xl">
          <p className="text-xs text-zinc-500">No spending limits for {monthBounds.label}.</p>
          <button
            onClick={() => {
              setBudgetForm((p) => ({ ...p, month: selectedMonth }));
              setShowBudgetModal(true);
            }}
            className="mt-2 text-xs text-white underline underline-offset-4"
          >
            Add a category cap
          </button>
        </div>
      ) : (
        <div className="space-y-4 pt-1">
          {budgets.map((b) => (
            <div key={b.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-200 font-medium">{b.category}</span>
                <span
                  className={`tabular-nums ${
                    b.isExceeded
                      ? 'text-rose-400'
                      : b.utilizationPercent >= 80
                      ? 'text-amber-300'
                      : 'text-zinc-400'
                  }`}
                >
                  {formatINR(b.spentPaise)} / {formatINR(b.limitPaise)}
                </span>
              </div>
          <div className="h-1 rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    b.isExceeded
                      ? 'bg-rose-500'
                      : b.utilizationPercent >= 80
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                  }`}
                  style={{ width: `${Math.min(100, b.utilizationPercent)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {txSummary?.savingsComparison?.hasBaseline &&
        (txSummary.savingsComparison.savedCategories?.length > 0 ||
          txSummary.savingsComparison.increasedCategories?.length > 0) && (
          <div className="pt-4 mt-4 border-t border-white/[0.07] space-y-2.5">
            <p className="text-xs font-semibold text-zinc-300">
              Compared to {txSummary.savingsComparison.previousLabel}
            </p>
            <div className="space-y-1.5 text-xs tabular-nums">
              {txSummary.savingsComparison.savedCategories.map((c) => (
                <div key={c.category} className="flex items-center justify-between">
                  <span className="text-zinc-300">{c.category}</span>
                  <span className="text-emerald-400 font-medium">
                    {c.percent}% ({formatINR(c.savedPaise)}) Saved
                  </span>
                </div>
              ))}
              {txSummary.savingsComparison.increasedCategories.map((c) => (
                <div key={c.category} className="flex items-center justify-between">
                  <span className="text-zinc-300">{c.category}</span>
                  <span className="text-rose-400 font-medium">
                    +{c.percent}% ({formatINR(Math.abs(c.savedPaise))}) Higher
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
    </section>
  );

  return (
    <AppShell
      title="Expenses"
      metaTitle={`Expenses (${monthBounds.label})`}
      metaDescription={`${formatINR(expensePaise)} spent across ${transactions.length} entries in ${
        monthBounds.label
      }`}
      hideHeaderQuickLog
      onQuickLogged={loadAll}
      action={
        <button
          type="button"
          onClick={() => setShowComposer((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs btn-primary"
        >
          <Plus className="w-3.5 h-3.5" />
          {showComposer ? 'Close' : 'Add Expense'}
        </button>
      }
    >
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-center justify-between gap-2">
          <span>{error}</span>
          <button onClick={() => setError('')} className="text-rose-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {notice && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {notice}
          </span>
          <button onClick={() => setNotice('')} className="text-emerald-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Calm Typographic Header + Month Navigation */}
      <div className="pb-5 mb-6 border-b border-white/[0.07] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-zinc-500">Spent in {monthBounds.label}</p>
          <p className="text-3xl sm:text-4xl font-semibold tracking-tight text-white tabular-nums mt-1">
            {formatINR(expensePaise)}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2 text-xs text-zinc-400 tabular-nums">
            <span>
              Income <span className="text-emerald-400 font-medium">+{formatINR(incomePaise)}</span>
            </span>
            <span>
              Net{' '}
              <span
                className={`font-medium ${
                  savedPaise >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {savedPaise >= 0 ? '+' : ''}
                {formatINR(savedPaise)}
              </span>
            </span>
            {txSummary?.savingsComparison?.hasBaseline && (
              <span
                className={`font-medium ${
                  txSummary.savingsComparison.direction === 'saved'
                    ? 'text-emerald-400'
                    : txSummary.savingsComparison.direction === 'increased'
                    ? 'text-rose-400'
                    : 'text-zinc-400'
                }`}
              >
                {txSummary.savingsComparison.direction === 'saved'
                  ? `${txSummary.savingsComparison.savedPercent}% (${formatINR(
                      txSummary.savingsComparison.savedAmountPaise
                    )}) Saved From Last Month`
                  : txSummary.savingsComparison.direction === 'increased'
                  ? `${txSummary.savingsComparison.savedPercent}% (${formatINR(
                      Math.abs(txSummary.savingsComparison.savedAmountPaise)
                    )}) More Than Last Month`
                  : 'Same Spend as Last Month'}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-end">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            <button
              onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-medium text-white min-w-[78px] text-center">
              {monthBounds.label}
            </span>
            <button
              onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {selectedMonth !== currentMonthStr && (
            <button
              onClick={() => setSelectedMonth(currentMonthStr)}
              className="px-2.5 py-1.5 text-xs btn-glass"
            >
              This month
            </button>
          )}
        </div>
      </div>

      {/* Expandable Monochrome Inline Entry Bar */}
      {showComposer && (
        <form
          onSubmit={handleInlineSubmit}
          className="mb-6 pb-6 border-b border-white/[0.07] space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setInlineForm((p) => ({ ...p, type: 'expense' }))}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  inlineForm.type === 'expense'
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => setInlineForm((p) => ({ ...p, type: 'income' }))}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  inlineForm.type === 'income'
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Income
              </button>
            </div>
            <input
              type="date"
              value={inlineForm.occurredAt}
              onChange={(e) => setInlineForm({ ...inlineForm, occurredAt: e.target.value })}
              className="glass-input py-1.5 px-2.5 text-xs min-h-[36px]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
            <input
              type="number"
              step="0.01"
              required
              autoFocus
              value={inlineForm.amount}
              onChange={(e) => setInlineForm({ ...inlineForm, amount: e.target.value })}
              placeholder="0.00"
              className="col-span-2 sm:col-span-3 glass-input font-semibold tabular-nums"
            />
            <input
              value={inlineForm.merchant}
              onChange={(e) => setInlineForm({ ...inlineForm, merchant: e.target.value })}
              placeholder="Merchant or note"
              className="col-span-2 sm:col-span-3 glass-input"
            />
            <select
              value={inlineForm.category}
              onChange={(e) => setInlineForm({ ...inlineForm, category: e.target.value })}
              className="col-span-1 sm:col-span-2 glass-input"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              required
              value={inlineForm.accountId}
              onChange={(e) => setInlineForm({ ...inlineForm, accountId: e.target.value })}
              className="col-span-1 sm:col-span-2 glass-input"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={savingInline}
              className="col-span-2 sm:col-span-2 min-h-[42px] text-xs btn-primary"
            >
              {savingInline ? 'Saving...' : 'Save'}
            </button>
            {plans.length > 0 && (
              <select
                value={inlineForm.planId}
                onChange={(e) => setInlineForm({ ...inlineForm, planId: e.target.value })}
                className="col-span-2 sm:col-span-12 glass-input text-xs"
                aria-label="Assign to plan"
              >
                <option value="">Plan: None (Regular Spend)</option>
                {plans
                  .filter((p) => p.status !== 'completed')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      Plan: {p.title}
                    </option>
                  ))}
              </select>
            )}
          </div>
        </form>
      )}

      {/* Mobile Section Switcher */}
      <div className="lg:hidden mb-5 inline-flex p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08] w-full">
        {[
          { id: 'transactions', label: `Activity (${transactions.length})` },
          { id: 'bills', label: `Bills (${dues.length})` },
          { id: 'limits', label: `Limits (${budgets.length})` },
        ].map((tabItem) => (
          <button
            key={tabItem.id}
            onClick={() => setMobileSection(tabItem.id)}
            className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${
              mobileSection === tabItem.id
                ? 'bg-white text-black'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {/* Main Content Layout: Left = Day-Grouped Ledger | Right = Recurring Bills & Monthly Limits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
        {/* LEFT 8 COLS: Activity */}
        <div
          className={`lg:col-span-8 space-y-5 ${
            mobileSection !== 'transactions' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Quiet Search & Filter Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-3" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search merchant or note"
                className="w-full glass-input pl-8 py-2 text-xs min-h-[38px]"
              />
            </div>

            <div className="inline-flex p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
              {[
                { id: '', label: 'All' },
                { id: 'expense', label: 'Out' },
                { id: 'income', label: 'In' },
              ].map((opt) => (
                <button
                  key={opt.id || 'all'}
                  onClick={() => setFilterType(opt.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    filterType === opt.id
                      ? 'bg-white text-black'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="glass-input py-1.5 px-2.5 text-xs min-h-[38px]"
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={filterAccountId}
              onChange={(e) => setFilterAccountId(e.target.value)}
              className="glass-input py-1.5 px-2.5 text-xs min-h-[38px] hidden sm:block"
              aria-label="Filter by account"
            >
              <option value="">All accounts</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          {/* Day-Grouped Ledger */}
          {loading ? (
            <div className="space-y-3 py-4">
              <div className="h-12 bg-white/[0.03] rounded-xl animate-pulse" />
              <div className="h-12 bg-white/[0.03] rounded-xl animate-pulse" />
              <div className="h-12 bg-white/[0.03] rounded-xl animate-pulse" />
            </div>
          ) : groupedTransactions.length === 0 ? (
            <div className="py-16 text-center border-t border-white/[0.07]">
              <p className="text-sm text-zinc-400">No entries in {monthBounds.label}</p>
              <button
                type="button"
                onClick={() => setShowComposer(true)}
                className="mt-3 px-3.5 py-2 text-xs btn-glass"
              >
                Add first entry
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {groupedTransactions.map((group) => (
                <div key={group.dateKey}>
                  <div className="flex items-center justify-between pb-2 border-b border-white/[0.07]">
                    <span className="text-xs font-medium text-zinc-400">
                      {formatDayHeading(group.dateKey)}
                    </span>
                    {group.spentPaise > 0 && (
                      <span className="text-xs text-zinc-500 tabular-nums">
                        {formatINR(group.spentPaise)} spent
                      </span>
                    )}
                  </div>

                  <div className="divide-y divide-white/[0.05]">
                    {group.items.map((tx) => (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => openTxDetail(tx)}
                        className="w-full text-left py-3 px-2 -mx-2 rounded-xl hover:bg-white/[0.03] transition-colors flex items-center justify-between gap-3 group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <CategoryIconBox category={tx.category} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                              {tx.merchant || tx.category}
                            </p>
                            <p className="text-xs text-zinc-500 truncate">
                              {tx.category} · {tx.account?.name || '—'}
                              {tx.plan?.title ? ` · Plan: ${tx.plan.title}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-sm font-medium tabular-nums ${
                              tx.type === 'income'
                                ? 'text-emerald-400'
                                : tx.type === 'expense'
                                ? 'text-white'
                                : 'text-zinc-400'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                            {formatINR(tx.amountPaise)}
                          </span>
                          <ChevronRow className="w-3.5 h-3.5 text-zinc-600 group-hover:text-zinc-400 transition-colors" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT 4 COLS: Bills & Limits on Desktop */}
        <aside className="hidden lg:block lg:col-span-4 space-y-8">
          {BillsSection}
          {LimitsSection}
        </aside>

        {/* Mobile Tab Views for Bills / Limits */}
        {mobileSection === 'bills' && <div className="lg:hidden">{BillsSection}</div>}
        {mobileSection === 'limits' && <div className="lg:hidden">{LimitsSection}</div>}
      </div>

      {/* Inspect / Edit Transaction Modal */}
      {activeTx && editForm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
          <div className="w-full sm:max-w-md glass-modal rounded-t-2xl sm:rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-white">Edit Entry</h2>
              <button
                onClick={() => {
                  setActiveTx(null);
                  setEditForm(null);
                }}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditTx} className="space-y-3.5">
              {activeTx.type !== 'transfer' && (
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                  {['expense', 'income'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setEditForm({ ...editForm, type: t })}
                      className={`py-2 rounded-lg text-xs font-medium capitalize transition-colors ${
                        editForm.type === t ? 'bg-white text-black' : 'text-zinc-400'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editForm.amount}
                    onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                    className="w-full glass-input font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={editForm.occurredAt}
                    onChange={(e) => setEditForm({ ...editForm, occurredAt: e.target.value })}
                    className="w-full glass-input"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Merchant</label>
                <input
                  value={editForm.merchant}
                  onChange={(e) => setEditForm({ ...editForm, merchant: e.target.value })}
                  placeholder="Where did you spend?"
                  className="w-full glass-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Category</label>
                  <select
                    value={editForm.category}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full glass-input"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Account</label>
                  <select
                    value={editForm.accountId}
                    onChange={(e) => setEditForm({ ...editForm, accountId: e.target.value })}
                    className="w-full glass-input"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {plans.length > 0 && (
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Plan</label>
                  <select
                    value={editForm.planId}
                    onChange={(e) => setEditForm({ ...editForm, planId: e.target.value })}
                    className="w-full glass-input"
                  >
                    <option value="">None</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Note</label>
                <input
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  placeholder="Optional note"
                  className="w-full glass-input"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                {!confirmDeleteTx ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteTx(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleDeleteTx}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs bg-rose-500 text-white rounded-xl font-medium"
                  >
                    Confirm delete
                  </button>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTx(null);
                      setEditForm(null);
                    }}
                    className="px-3.5 py-2 text-xs btn-glass"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-primary"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {savingEdit ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule Bill Modal */}
      {showDueModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto">
          <div className="w-full sm:max-w-lg glass-modal rounded-t-2xl sm:rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-white">Schedule Recurring Bill</h2>
              <button
                onClick={() => setShowDueModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateDue} className="space-y-3.5">
              <div className="flex flex-wrap gap-1.5">
                {BILL_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() =>
                      setDueForm((prev) => ({
                        ...prev,
                        title: prev.title || p.title,
                        dueType: p.dueType,
                        category: p.category,
                        repeatChoice: p.repeatChoice,
                      }))
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                      dueForm.repeatChoice === p.repeatChoice
                        ? 'bg-white text-black border-white'
                        : 'bg-white/[0.04] border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    <Repeat className="w-3 h-3" />
                    {p.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Bill name</label>
                <input
                  required
                  value={dueForm.title}
                  onChange={(e) => setDueForm({ ...dueForm, title: e.target.value })}
                  placeholder="House Rent, Broadband, Insurance, Loan EMI"
                  className="w-full glass-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Type</label>
                  <select
                    value={dueForm.dueType}
                    onChange={(e) => setDueForm({ ...dueForm, dueType: e.target.value })}
                    className="w-full glass-input"
                  >
                    <option value="rent">Rent</option>
                    <option value="subscription">Membership / Subscription</option>
                    <option value="utility">Utility</option>
                    <option value="loan_emi">Loan EMI</option>
                    <option value="credit_card_bill">Credit Card Bill</option>
                    <option value="transport_pass">Transport Pass</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Category</label>
                  <select
                    value={dueForm.category}
                    onChange={(e) => setDueForm({ ...dueForm, category: e.target.value })}
                    className="w-full glass-input"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={dueForm.amount}
                    onChange={(e) => setDueForm({ ...dueForm, amount: e.target.value })}
                    placeholder="0.00"
                    className="w-full glass-input font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Next due date</label>
                  <input
                    type="date"
                    required
                    value={dueForm.dueDate}
                    onChange={(e) => setDueForm({ ...dueForm, dueDate: e.target.value })}
                    className="w-full glass-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Repeat interval</label>
                  <select
                    value={dueForm.repeatChoice}
                    onChange={(e) => setDueForm({ ...dueForm, repeatChoice: e.target.value })}
                    className="w-full glass-input"
                  >
                    <option value="1m">Every Month</option>
                    <option value="2m">Every 2 Months</option>
                    <option value="3m">Every 3 Months</option>
                    <option value="6m">Every 6 Months</option>
                    <option value="1y">Every Year</option>
                    <option value="custom">Custom...</option>
                    <option value="one_time">One-Time</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Pay from</label>
                  <select
                    value={dueForm.accountId}
                    onChange={(e) => setDueForm({ ...dueForm, accountId: e.target.value })}
                    className="w-full glass-input"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {dueForm.repeatChoice === 'custom' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Every</label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={dueForm.customCount}
                      onChange={(e) => setDueForm({ ...dueForm, customCount: e.target.value })}
                      className="w-full glass-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Unit</label>
                    <select
                      value={dueForm.customUnit}
                      onChange={(e) => setDueForm({ ...dueForm, customUnit: e.target.value })}
                      className="w-full glass-input"
                    >
                      <option value="days">Days</option>
                      <option value="weeks">Weeks</option>
                      <option value="months">Months</option>
                      <option value="years">Years</option>
                    </select>
                  </div>
                </div>
              )}

              {showLinkedSelector && (
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    Linked loan / card (optional)
                  </label>
                  <select
                    value={dueForm.linkedLoanOrCardId}
                    onChange={(e) =>
                      setDueForm({ ...dueForm, linkedLoanOrCardId: e.target.value })
                    }
                    className="w-full glass-input"
                  >
                    <option value="">None</option>
                    {accounts
                      .filter((a) => a.type === 'loan' || a.type === 'credit_card')
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {dueForm.repeatChoice !== 'one_time' && (
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={dueForm.autoLog}
                    onChange={(e) => setDueForm({ ...dueForm, autoLog: e.target.checked })}
                    className="rounded border-white/20 bg-white/10"
                  />
                  <span>Record automatically on due date</span>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDueModal(false)}
                  className="px-4 py-2 text-xs btn-glass"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs btn-primary">
                  Save bill
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Spending Limit Modal */}
      {showBudgetModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
          <div className="w-full sm:max-w-sm glass-modal rounded-t-2xl sm:rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-white">Monthly Spending Limit</h2>
              <button
                onClick={() => setShowBudgetModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBudget} className="space-y-3.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Category</label>
                <select
                  value={budgetForm.category}
                  onChange={(e) => setBudgetForm({ ...budgetForm, category: e.target.value })}
                  className="w-full glass-input"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Month</label>
                <input
                  type="month"
                  required
                  value={budgetForm.month}
                  onChange={(e) => setBudgetForm({ ...budgetForm, month: e.target.value })}
                  className="w-full glass-input"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Limit amount</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={budgetForm.limit}
                  onChange={(e) => setBudgetForm({ ...budgetForm, limit: e.target.value })}
                  placeholder="0.00"
                  className="w-full glass-input font-semibold tabular-nums"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBudgetModal(false)}
                  className="px-4 py-2 text-xs btn-glass"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs btn-primary">
                  Save limit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
