'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Check,
  X,
  Trash2,
  ArrowLeft,
  Link2,
  Unlink,
  Pencil,
  CheckCircle2,
  Upload,
  Eye,
  Download,
  FileText,
  Image as ImageIcon,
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

const PURPOSES = [
  { id: 'general', label: 'General' },
  { id: 'travel', label: 'Travel' },
  { id: 'occasion', label: 'Occasion' },
  { id: 'home', label: 'Home' },
  { id: 'medical', label: 'Medical' },
  { id: 'education', label: 'Education' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'project', label: 'Project' },
];

const PURPOSE_LABELS = Object.fromEntries(PURPOSES.map((p) => [p.id, p.label]));

const STATUS_OPTIONS = [
  { id: 'active', label: 'Active' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
];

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

export default function PlansPage() {
  const [plans, setPlans] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [detail, setDetail] = useState(null);
  const [innerTab, setInnerTab] = useState('budget'); // 'budget' | 'entries' | 'attach'
  const [mobileView, setMobileView] = useState('list'); // 'list' | 'detail'

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [seedingPlans, setSeedingPlans] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Create / Edit Plan modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [planForm, setPlanForm] = useState({
    title: '',
    purpose: 'general',
    status: 'active',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    totalBudget: '',
    cashReserve: '',
    notes: '',
    allocations: [{ label: 'Primary Budget', category: 'Other', planned: '' }],
  });

  // Inline Allocation Add Form
  const [newAlloc, setNewAlloc] = useState({
    label: '',
    category: 'Other',
    planned: '',
  });

  // Quick Plan Entry Form
  const [entryForm, setEntryForm] = useState({
    type: 'expense',
    amount: '',
    merchant: '',
    category: 'Other',
    planItemLabel: '',
    accountId: '',
    occurredAt: new Date().toISOString().slice(0, 10),
  });
  const [savingEntry, setSavingEntry] = useState(false);
  const [confirmDeletePlan, setConfirmDeletePlan] = useState(false);

  // Bill Upload & Viewer State (Backblaze B2)
  const [billFile, setBillFile] = useState(null);
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billTxId, setBillTxId] = useState('');
  const [billNotes, setBillNotes] = useState('');
  const [uploadingBill, setUploadingBill] = useState(false);
  const [viewerBill, setViewerBill] = useState(null);
  const [loadingBillId, setLoadingBillId] = useState('');

  const loadListAndAccounts = useCallback(async () => {
    setLoadingList(true);
    try {
      const [planRes, accRes] = await Promise.all([api.get('/plans'), api.get('/accounts')]);
      const planList = planRes.data.data.plans || [];
      const accList = accRes.data.data.accounts || [];
      setPlans(planList);
      setAccounts(accList);

      if (accList.length > 0 && !entryForm.accountId) {
        const preferred = accList.find((a) => a.type === 'cash') || accList[0];
        setEntryForm((p) => ({ ...p, accountId: preferred.id }));
      }

      if (planList.length > 0 && !selectedPlanId) {
        setSelectedPlanId(planList[0].id);
      } else if (selectedPlanId && !planList.some((p) => p.id === selectedPlanId)) {
        setSelectedPlanId(planList[0]?.id || '');
      }
    } catch (err) {
      setError(getApiError(err, 'Failed to load plans'));
    } finally {
      setLoadingList(false);
    }
  }, [entryForm.accountId, selectedPlanId]);

  const loadDetail = useCallback(async (planId) => {
    if (!planId) {
      setDetail(null);
      return;
    }
    setLoadingDetail(true);
    try {
      const res = await api.get(`/plans/${planId}`);
      setDetail(res.data.data);
    } catch (err) {
      setError(getApiError(err, 'Failed to load plan details'));
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    loadListAndAccounts();
  }, [loadListAndAccounts]);

  useEffect(() => {
    loadDetail(selectedPlanId);
  }, [selectedPlanId, loadDetail]);

  const filteredPlans = useMemo(() => {
    if (statusFilter === 'all') return plans;
    return plans.filter((p) => p.status === statusFilter);
  }, [plans, statusFilter]);

  const groupedTransactions = useMemo(() => {
    const txs = detail?.transactions || [];
    const map = new Map();
    for (const tx of txs) {
      const key = String(tx.occurredAt || '').slice(0, 10) || 'unknown';
      if (!map.has(key)) map.set(key, { dateKey: key, items: [], spentPaise: 0 });
      const bucket = map.get(key);
      bucket.items.push(tx);
      if (tx.type === 'expense') bucket.spentPaise += tx.amountPaise;
    }
    return Array.from(map.values());
  }, [detail]);

  const openCreateModal = () => {
    setEditingPlanId(null);
    setPlanForm({
      title: '',
      purpose: 'general',
      status: 'active',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '',
      totalBudget: '',
      cashReserve: '',
      notes: '',
      allocations: [{ label: 'Tickets / Travel', category: 'Travel', planned: '' }],
    });
    setPlanModalOpen(true);
  };

  const openEditModal = (plan) => {
    setEditingPlanId(plan.id);
    setPlanForm({
      title: plan.title,
      purpose: plan.purpose || 'general',
      status: plan.status || 'active',
      startDate: plan.startDate ? String(plan.startDate).slice(0, 10) : '',
      endDate: plan.endDate ? String(plan.endDate).slice(0, 10) : '',
      totalBudget: String(toRupeesNumber(plan.totalBudgetPaise)),
      cashReserve: plan.cashReservePaise ? String(toRupeesNumber(plan.cashReservePaise)) : '',
      notes: plan.notes || '',
      allocations: (plan.allocations || []).map((a) => ({
        label: a.label,
        category: a.category || 'Other',
        planned: String(toRupeesNumber(a.plannedPaise)),
      })),
    });
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const cleanAllocations = planForm.allocations
      .filter((a) => a.label.trim())
      .map((a) => ({
        label: a.label.trim(),
        category: a.category || 'Other',
        plannedPaise: toPaiseInput(a.planned || '0'),
      }));

    const payload = {
      title: planForm.title.trim(),
      purpose: planForm.purpose,
      status: planForm.status,
      startDate: planForm.startDate || undefined,
      endDate: planForm.endDate || null,
      totalBudgetPaise: toPaiseInput(planForm.totalBudget || '0'),
      cashReservePaise: toPaiseInput(planForm.cashReserve || '0'),
      allocations: cleanAllocations,
      notes: planForm.notes.trim(),
    };

    try {
      if (editingPlanId) {
        await api.patch(`/plans/${editingPlanId}`, payload);
        setNotice('Plan Updated');
      } else {
        const res = await api.post('/plans', payload);
        const createdId = res.data.data.plan.id;
        setSelectedPlanId(createdId);
        setMobileView('detail');
        setNotice('Plan Created');
      }
      setPlanModalOpen(false);
      await loadListAndAccounts();
      if (editingPlanId) await loadDetail(editingPlanId);
    } catch (err) {
      setError(getApiError(err, 'Failed to save plan'));
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!detail?.plan) return;
    try {
      await api.patch(`/plans/${detail.plan.id}`, { status: newStatus });
      await Promise.all([loadListAndAccounts(), loadDetail(detail.plan.id)]);
    } catch (err) {
      setError(getApiError(err, 'Failed to update status'));
    }
  };

  const handleDeletePlan = async () => {
    if (!detail?.plan) return;
    try {
      await api.delete(`/plans/${detail.plan.id}`);
      setConfirmDeletePlan(false);
      setSelectedPlanId('');
      setDetail(null);
      setMobileView('list');
      setNotice('Plan Removed');
      await loadListAndAccounts();
    } catch (err) {
      setError(getApiError(err, 'Failed to remove plan'));
    }
  };

  const handleAddAllocation = async (e) => {
    e.preventDefault();
    if (!detail?.plan || !newAlloc.label.trim()) return;
    setError('');
    const existing = (detail.plan.allocations || []).map((a) => ({
      label: a.label,
      category: a.category,
      plannedPaise: a.plannedPaise,
    }));
    try {
      await api.patch(`/plans/${detail.plan.id}`, {
        allocations: [
          ...existing,
          {
            label: newAlloc.label.trim(),
            category: newAlloc.category,
            plannedPaise: toPaiseInput(newAlloc.planned || '0'),
          },
        ],
      });
      setNewAlloc({ label: '', category: 'Other', planned: '' });
      await Promise.all([loadListAndAccounts(), loadDetail(detail.plan.id)]);
    } catch (err) {
      setError(getApiError(err, 'Failed to add budget item'));
    }
  };

  const handleRemoveAllocation = async (idx) => {
    if (!detail?.plan) return;
    const next = detail.plan.allocations
      .filter((_, i) => i !== idx)
      .map((a) => ({ label: a.label, category: a.category, plannedPaise: a.plannedPaise }));
    try {
      await api.patch(`/plans/${detail.plan.id}`, { allocations: next });
      await Promise.all([loadListAndAccounts(), loadDetail(detail.plan.id)]);
    } catch (err) {
      setError(getApiError(err, 'Failed to remove budget item'));
    }
  };

  const handleCreatePlanEntry = async (e) => {
    e.preventDefault();
    if (!detail?.plan || !entryForm.amount || Number(entryForm.amount) <= 0) return;
    setSavingEntry(true);
    setError('');
    setNotice('');
    try {
      await api.post('/transactions', {
        accountId: entryForm.accountId,
        type: entryForm.type,
        category: entryForm.category,
        amountPaise: toPaiseInput(entryForm.amount),
        merchant: entryForm.merchant,
        occurredAt: entryForm.occurredAt,
        planId: detail.plan.id,
        planItemLabel: entryForm.planItemLabel,
      });
      setEntryForm((p) => ({ ...p, amount: '', merchant: '' }));
      setNotice('Entry Added to Plan');
      await Promise.all([loadListAndAccounts(), loadDetail(detail.plan.id)]);
    } catch (err) {
      setError(getApiError(err, 'Failed to log entry'));
    } finally {
      setSavingEntry(false);
    }
  };

  const handleAttachTx = async (txId) => {
    if (!detail?.plan) return;
    try {
      await api.post(`/plans/${detail.plan.id}/attach`, { transactionIds: [txId] });
      setNotice('Bill Attached');
      await Promise.all([loadListAndAccounts(), loadDetail(detail.plan.id)]);
    } catch (err) {
      setError(getApiError(err, 'Failed to attach bill'));
    }
  };

  const handleDetachTx = async (txId) => {
    if (!detail?.plan) return;
    try {
      await api.delete(`/plans/${detail.plan.id}/transactions/${txId}`);
      await Promise.all([loadListAndAccounts(), loadDetail(detail.plan.id)]);
    } catch (err) {
      setError(getApiError(err, 'Failed to unlink entry'));
    }
  };

  const handleBillFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError('Bill file must be 10 MB or smaller.');
      return;
    }
    setBillFile(file);
    if (!billTitle.trim()) {
      setBillTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
  };

  const handleUploadBill = async (e) => {
    e.preventDefault();
    if (!detail?.plan || !billFile) return;
    setError('');
    setNotice('');
    setUploadingBill(true);
    try {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(billFile);
      });

      await api.post(`/plans/${detail.plan.id}/bills`, {
        title: billTitle.trim() || billFile.name,
        fileName: billFile.name,
        mimeType: billFile.type || 'application/octet-stream',
        fileBase64: base64,
        amountPaise: billAmount ? toPaiseInput(billAmount) : 0,
        transactionId: billTxId || null,
        notes: billNotes.trim(),
      });

      setBillFile(null);
      setBillTitle('');
      setBillAmount('');
      setBillTxId('');
      setBillNotes('');
      setNotice('Bill Uploaded and Attached');
      await Promise.all([loadListAndAccounts(), loadDetail(detail.plan.id)]);
    } catch (err) {
      setError(getApiError(err, 'Failed to upload bill'));
    } finally {
      setUploadingBill(false);
    }
  };

  const handleViewBill = async (bill) => {
    if (!detail?.plan) return;
    setError('');
    setLoadingBillId(bill.id);
    try {
      const res = await api.get(`/plans/${detail.plan.id}/bills/${bill.id}/view`, {
        responseType: 'blob',
      });
      const objectUrl = window.URL.createObjectURL(res.data);
      setViewerBill({ bill, objectUrl });
    } catch (err) {
      setError(getApiError(err, 'Could not load attached bill'));
    } finally {
      setLoadingBillId('');
    }
  };

  const closeViewer = () => {
    if (viewerBill?.objectUrl) {
      window.URL.revokeObjectURL(viewerBill.objectUrl);
    }
    setViewerBill(null);
  };

  const handleDeleteBill = async (billId) => {
    if (!detail?.plan) return;
    setError('');
    try {
      await api.delete(`/plans/${detail.plan.id}/bills/${billId}`);
      setNotice('Bill Removed');
      await Promise.all([loadListAndAccounts(), loadDetail(detail.plan.id)]);
    } catch (err) {
      setError(getApiError(err, 'Failed to delete bill'));
    }
  };

  const handleSeedSamplePlans = async () => {
    setSeedingPlans(true);
    setError('');
    setNotice('');
    try {
      await api.post('/demo/seed');
      setNotice('Sample Plans Loaded');
      await loadListAndAccounts();
    } catch (err) {
      setError(getApiError(err, 'Failed to load sample plans'));
    } finally {
      setSeedingPlans(false);
    }
  };

  const plan = detail?.plan || null;

  return (
    <AppShell
      title="Plans"
      metaTitle={plan ? `${plan.title} · Plans` : 'Plans'}
      metaDescription={
        plan
          ? `${plan.title}: ${formatINR(plan.netSpentPaise)} net spent of ${formatINR(
              plan.totalBudgetPaise
            )} budget`
          : `${plans.length} budget plans for travel, occasions, home, and goals`
      }
      onQuickLogged={() => {
        loadListAndAccounts();
        if (selectedPlanId) loadDetail(selectedPlanId);
      }}
      action={
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs btn-primary"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Plan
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        {/* LEFT 4 COLS: Plans Directory */}
        <aside
          className={`lg:col-span-4 space-y-4 ${
            mobileView === 'detail' ? 'hidden lg:block' : ''
          }`}
        >
          <div className="inline-flex p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08] w-full">
            {[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'completed', label: 'Done' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setStatusFilter(item.id)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  statusFilter === item.id ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {loadingList ? (
            <div className="space-y-3">
              <div className="h-20 bg-white/[0.03] rounded-xl animate-pulse" />
              <div className="h-20 bg-white/[0.03] rounded-xl animate-pulse" />
            </div>
          ) : filteredPlans.length === 0 ? (
            <div className="py-12 px-4 text-center border border-dashed border-white/[0.08] rounded-2xl">
              <p className="text-sm text-zinc-400">No Plans Found</p>
              <p className="text-xs text-zinc-500 mt-1">
                Create a budget plan for travel, home work, occasions, or any goal.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {plans.length === 0 && (
                  <button
                    onClick={handleSeedSamplePlans}
                    disabled={seedingPlans}
                    className="px-3.5 py-2 text-xs btn-glass"
                  >
                    {seedingPlans ? 'Loading...' : 'Load Sample Plans'}
                  </button>
                )}
                <button onClick={openCreateModal} className="px-4 py-2 text-xs btn-primary">
                  Create First Plan
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
              {filteredPlans.map((item) => {
                const selected = item.id === selectedPlanId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlanId(item.id);
                      setMobileView('detail');
                      setConfirmDeletePlan(false);
                    }}
                    className={`w-full text-left py-3.5 px-3 rounded-xl transition-colors space-y-2 ${
                      selected ? 'bg-white/[0.07]' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">{item.title}</p>
                        <p className="text-xs text-zinc-500 truncate mt-0.5">
                          {PURPOSE_LABELS[item.purpose] || 'General'} · {formatDate(item.startDate)}
                          {item.endDate ? ` – ${formatDate(item.endDate)}` : ''}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-medium capitalize shrink-0 ${
                          item.status === 'active'
                            ? 'text-emerald-400'
                            : item.status === 'upcoming'
                            ? 'text-sky-400'
                            : 'text-zinc-500'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-zinc-300">{formatINR(item.netSpentPaise)}</span>
                        <span className="text-zinc-500">
                          of {formatINR(item.totalBudgetPaise)}
                        </span>
                      </div>
                      <div className="h-1 rounded-full bg-white/[0.07] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            item.isOverBudget
                              ? 'bg-rose-500'
                              : item.utilizationPercent >= 80
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                          }`}
                          style={{ width: `${Math.min(100, item.utilizationPercent)}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* RIGHT 8 COLS: Selected Plan Workspace */}
        <section
          className={`lg:col-span-8 space-y-6 ${
            mobileView === 'list' && filteredPlans.length > 0 ? 'hidden lg:block' : ''
          }`}
        >
          {!selectedPlanId || (!loadingDetail && !plan) ? (
            <div className="py-16 text-center glass-card">
              <p className="text-sm text-zinc-400">Select or create a plan to allocate budgets and track spends.</p>
            </div>
          ) : loadingDetail || !plan ? (
            <div className="h-60 glass-card animate-pulse" />
          ) : (
            <>
              {/* Mobile Back Button */}
              <button
                type="button"
                onClick={() => setMobileView('list')}
                className="lg:hidden inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                All Plans
              </button>

              {/* Plan Header + Summary Numbers */}
              <div className="pb-5 border-b border-white/[0.07] space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl sm:text-2xl font-semibold text-white">
                        {plan.title}
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full text-xs bg-white/[0.06] text-zinc-300 border border-white/[0.08]">
                        {PURPOSE_LABELS[plan.purpose] || 'General'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      {formatDate(plan.startDate)}
                      {plan.endDate ? ` – ${formatDate(plan.endDate)}` : ' · Ongoing'}
                      {plan.notes ? ` · ${plan.notes}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={plan.status}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      className="glass-input py-1.5 px-2.5 text-xs min-h-[36px]"
                      aria-label="Plan status"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => openEditModal(plan)}
                      className="p-2 rounded-xl btn-glass"
                      title="Edit Plan"
                      aria-label="Edit Plan"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {!confirmDeletePlan ? (
                      <button
                        onClick={() => setConfirmDeletePlan(true)}
                        className="p-2 rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
                        title="Delete Plan"
                        aria-label="Delete Plan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        onClick={handleDeletePlan}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-medium"
                      >
                        Confirm
                      </button>
                    )}
                  </div>
                </div>

                {/* Open Budget Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs text-zinc-500">Net Spent</p>
                    <p
                      className={`text-lg sm:text-xl font-semibold tabular-nums mt-0.5 ${
                        plan.isOverBudget ? 'text-rose-400' : 'text-white'
                      }`}
                    >
                      {formatINR(plan.netSpentPaise)}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      of {formatINR(plan.totalBudgetPaise)} ({plan.utilizationPercent}%)
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-zinc-500">Remaining</p>
                    <p
                      className={`text-lg sm:text-xl font-semibold tabular-nums mt-0.5 ${
                        plan.remainingBudgetPaise < 0 ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {formatINR(plan.remainingBudgetPaise)}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {plan.unallocatedBufferPaise >= 0
                        ? `${formatINR(plan.unallocatedBufferPaise)} Unallocated`
                        : `${formatINR(Math.abs(plan.unallocatedBufferPaise))} Over-Allocated`}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-zinc-500">Cash Spent</p>
                    <p className="text-lg sm:text-xl font-semibold text-white tabular-nums mt-0.5">
                      {formatINR(plan.cashSpentPaise)}
                    </p>
                    {plan.cashReservePaise > 0 && (
                      <p className="text-[11px] text-zinc-500">
                        Reserve {formatINR(plan.cashReservePaise)}
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs text-zinc-500">Card &amp; Bank</p>
                    <p className="text-lg sm:text-xl font-semibold text-white tabular-nums mt-0.5">
                      {formatINR(plan.cardBankSpentPaise)}
                    </p>
                    {plan.refundOrIncomePaise > 0 && (
                      <p className="text-[11px] text-emerald-400">
                        Refunds +{formatINR(plan.refundOrIncomePaise)}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Plan Sub-Tabs */}
              <div className="inline-flex p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                {[
                  { id: 'budget', label: `Budget Planner (${plan.allocations.length})` },
                  { id: 'entries', label: `Entries (${detail.transactions.length})` },
                  {
                    id: 'attach',
                    label: `Attach Bills (${(detail.bills || []).length})`,
                  },
                ].map((tabItem) => (
                  <button
                    key={tabItem.id}
                    onClick={() => setInnerTab(tabItem.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      innerTab === tabItem.id
                        ? 'bg-white text-black'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {tabItem.label}
                  </button>
                ))}
              </div>

              {/* TAB 1: Line-Item Budget Planner */}
              {innerTab === 'budget' && (
                <div className="space-y-5">
                  <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
                    {plan.allocations.length === 0 ? (
                      <p className="py-8 text-center text-xs text-zinc-500">
                        No planned items yet. Add categories or items below to allocate your budget.
                      </p>
                    ) : (
                      plan.allocations.map((alloc, idx) => (
                        <div key={alloc.id || alloc.label} className="py-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-medium text-white">{alloc.label}</p>
                              <p className="text-xs text-zinc-500">{alloc.category}</p>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="text-right tabular-nums">
                                <p className="text-sm font-medium text-white">
                                  {formatINR(alloc.actualPaise)}{' '}
                                  <span className="text-xs text-zinc-500">
                                    / {formatINR(alloc.plannedPaise)}
                                  </span>
                                </p>
                                <p
                                  className={`text-[11px] ${
                                    alloc.isOver ? 'text-rose-400' : 'text-emerald-400'
                                  }`}
                                >
                                  {alloc.remainingPaise >= 0
                                    ? `${formatINR(alloc.remainingPaise)} Left`
                                    : `${formatINR(Math.abs(alloc.remainingPaise))} Over`}
                                </p>
                              </div>
                              <button
                                onClick={() => handleRemoveAllocation(idx)}
                                className="p-1.5 text-zinc-600 hover:text-rose-400"
                                title="Remove Item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="h-1 rounded-full bg-white/[0.07] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                alloc.isOver
                                  ? 'bg-rose-500'
                                  : alloc.utilizationPercent >= 80
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-400'
                              }`}
                              style={{ width: `${Math.min(100, alloc.utilizationPercent)}%` }}
                            />
                          </div>
                        </div>
                      ))
                    )}

                    {plan.unplannedSpentPaise > 0 && (
                      <div className="py-3 flex items-center justify-between text-xs">
                        <span className="text-zinc-400">Unplanned / Miscellaneous Spends</span>
                        <span className="text-amber-300 font-medium tabular-nums">
                          {formatINR(plan.unplannedSpentPaise)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Quick Add Allocation Row */}
                  <form onSubmit={handleAddAllocation} className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
                    <input
                      required
                      value={newAlloc.label}
                      onChange={(e) => setNewAlloc({ ...newAlloc, label: e.target.value })}
                      placeholder="New Item (e.g. Stay, Food)"
                      className="col-span-2 sm:col-span-5 glass-input"
                    />
                    <select
                      value={newAlloc.category}
                      onChange={(e) => setNewAlloc({ ...newAlloc, category: e.target.value })}
                      className="col-span-1 sm:col-span-3 glass-input"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={newAlloc.planned}
                      onChange={(e) => setNewAlloc({ ...newAlloc, planned: e.target.value })}
                      placeholder="Planned Budget"
                      className="col-span-1 sm:col-span-2 glass-input tabular-nums"
                    />
                    <button type="submit" className="col-span-2 sm:col-span-2 min-h-[42px] text-xs btn-glass">
                      Add Item
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 2: Plan Transactions + Quick Logger */}
              {innerTab === 'entries' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleCreatePlanEntry}
                    className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex p-0.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                        {[
                          { id: 'expense', label: 'Expense' },
                          { id: 'income', label: 'Refund / Shared' },
                        ].map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setEntryForm((p) => ({ ...p, type: t.id }))}
                            className={`px-3 py-1 rounded-lg text-xs font-medium ${
                              entryForm.type === t.id ? 'bg-white text-black' : 'text-zinc-400'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                      <input
                        type="date"
                        value={entryForm.occurredAt}
                        onChange={(e) => setEntryForm({ ...entryForm, occurredAt: e.target.value })}
                        className="glass-input py-1 px-2.5 text-xs min-h-[34px]"
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={entryForm.amount}
                        onChange={(e) => setEntryForm({ ...entryForm, amount: e.target.value })}
                        placeholder="Amount"
                        className="col-span-2 sm:col-span-2 glass-input font-semibold tabular-nums"
                      />
                      <input
                        value={entryForm.merchant}
                        onChange={(e) => setEntryForm({ ...entryForm, merchant: e.target.value })}
                        placeholder="Paid To / Note"
                        className="col-span-2 sm:col-span-3 glass-input"
                      />
                      <select
                        value={entryForm.category}
                        onChange={(e) => setEntryForm({ ...entryForm, category: e.target.value })}
                        className="col-span-1 sm:col-span-2 glass-input"
                      >
                        {EXPENSE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <select
                        value={entryForm.planItemLabel}
                        onChange={(e) =>
                          setEntryForm({ ...entryForm, planItemLabel: e.target.value })
                        }
                        className="col-span-1 sm:col-span-2 glass-input"
                      >
                        <option value="">Budget Item</option>
                        {plan.allocations.map((a) => (
                          <option key={a.label} value={a.label}>
                            {a.label}
                          </option>
                        ))}
                      </select>
                      <select
                        required
                        value={entryForm.accountId}
                        onChange={(e) => setEntryForm({ ...entryForm, accountId: e.target.value })}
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
                        disabled={savingEntry}
                        className="col-span-1 sm:col-span-1 min-h-[42px] text-xs btn-primary"
                      >
                        {savingEntry ? '...' : 'Save'}
                      </button>
                    </div>
                  </form>

                  {groupedTransactions.length === 0 ? (
                    <p className="py-10 text-center text-xs text-zinc-500">
                      No bills or cash spends linked to this plan yet.
                    </p>
                  ) : (
                    <div className="space-y-5">
                      {groupedTransactions.map((group) => (
                        <div key={group.dateKey}>
                          <div className="flex items-center justify-between pb-2 border-b border-white/[0.07]">
                            <span className="text-xs font-medium text-zinc-400">
                              {formatDayHeading(group.dateKey)}
                            </span>
                            {group.spentPaise > 0 && (
                              <span className="text-xs text-zinc-500 tabular-nums">
                                {formatINR(group.spentPaise)} Spent
                              </span>
                            )}
                          </div>
                          <div className="divide-y divide-white/[0.05]">
                            {group.items.map((tx) => (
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
                                      {tx.planItemLabel || tx.category} ·{' '}
                                      {tx.account?.name || '—'}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={`text-sm font-medium tabular-nums ${
                                      tx.type === 'income' ? 'text-emerald-400' : 'text-white'
                                    }`}
                                  >
                                    {tx.type === 'income' ? '+' : '-'}
                                    {formatINR(tx.amountPaise)}
                                  </span>
                                  <button
                                    onClick={() => handleDetachTx(tx.id)}
                                    className="p-1.5 text-zinc-600 hover:text-rose-400"
                                    title="Remove from Plan"
                                  >
                                    <Unlink className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Upload Bills & Attach Existing Transactions */}
              {innerTab === 'attach' && (
                <div className="space-y-6">
                  {/* Upload Receipt / Bill File to Backblaze B2 */}
                  <form
                    onSubmit={handleUploadBill}
                    className="p-4 sm:p-5 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white">
                        Upload Receipt or Bill
                      </h3>
                      <span className="text-[11px] text-zinc-500">
                        Images or PDF up to 10 MB
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <label className="sm:col-span-5 glass-input flex items-center gap-2 cursor-pointer text-xs text-zinc-300 truncate">
                        <Upload className="w-4 h-4 text-zinc-400 shrink-0" />
                        <span className="truncate">
                          {billFile ? billFile.name : 'Choose Image or PDF...'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
                          onChange={handleBillFileSelect}
                          className="hidden"
                        />
                      </label>
                      <input
                        value={billTitle}
                        onChange={(e) => setBillTitle(e.target.value)}
                        placeholder="Bill Title (e.g. Hotel Invoice)"
                        className="sm:col-span-4 glass-input text-xs"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={billAmount}
                        onChange={(e) => setBillAmount(e.target.value)}
                        placeholder="Amount (Optional)"
                        className="sm:col-span-3 glass-input text-xs tabular-nums"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <select
                        value={billTxId}
                        onChange={(e) => setBillTxId(e.target.value)}
                        className="sm:col-span-5 glass-input text-xs"
                      >
                        <option value="">Link to Plan Entry (Optional)</option>
                        {detail.transactions.map((t) => (
                          <option key={t.id} value={t.id}>
                            {(t.merchant || t.category)} · {formatINR(t.amountPaise)}
                          </option>
                        ))}
                      </select>
                      <input
                        value={billNotes}
                        onChange={(e) => setBillNotes(e.target.value)}
                        placeholder="Notes (Optional)"
                        className="sm:col-span-4 glass-input text-xs"
                      />
                      <button
                        type="submit"
                        disabled={!billFile || uploadingBill}
                        className="sm:col-span-3 min-h-[42px] text-xs btn-primary inline-flex items-center justify-center gap-1.5"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {uploadingBill ? 'Uploading...' : 'Attach File'}
                      </button>
                    </div>
                  </form>

                  {/* Uploaded Bills List */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-zinc-400">
                      Attached Bills &amp; Receipts ({(detail.bills || []).length})
                    </h3>
                    {!detail.bills || detail.bills.length === 0 ? (
                      <div className="py-8 text-center border border-dashed border-white/[0.08] rounded-xl text-xs text-zinc-500">
                        No bill files uploaded yet. Upload a photo or PDF above to view it anytime.
                      </div>
                    ) : (
                      <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
                        {detail.bills.map((b) => {
                          const isPdf = b.mimeType === 'application/pdf';
                          const sizeText =
                            b.sizeBytes >= 1024 * 1024
                              ? `${(b.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
                              : `${Math.max(1, Math.round(b.sizeBytes / 1024))} KB`;
                          return (
                            <div
                              key={b.id}
                              className="py-3 flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center shrink-0">
                                  {isPdf ? (
                                    <FileText className="w-4 h-4 text-rose-400" />
                                  ) : (
                                    <ImageIcon className="w-4 h-4 text-sky-400" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-white truncate">
                                    {b.title}
                                  </p>
                                  <p className="text-xs text-zinc-500 truncate">
                                    {b.fileName} · {sizeText} · {formatDate(b.uploadedAt)}
                                    {b.notes ? ` · ${b.notes}` : ''}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {b.amountPaise > 0 && (
                                  <span className="text-xs font-medium text-zinc-200 tabular-nums mr-1">
                                    {formatINR(b.amountPaise)}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleViewBill(b)}
                                  disabled={loadingBillId === b.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs btn-glass"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  {loadingBillId === b.id ? 'Opening...' : 'View'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBill(b.id)}
                                  className="p-1.5 text-zinc-600 hover:text-rose-400"
                                  title="Delete Bill"
                                  aria-label="Delete Bill"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Link Existing Ledger Transactions */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-zinc-400">
                      Link Untagged Ledger Transactions ({detail.suggestedTransactions.length})
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Recent card, bank, or synced spends between {formatDate(plan.startDate)}
                      {plan.endDate ? ` and ${formatDate(plan.endDate)}` : ' and today'}.
                    </p>

                    {detail.suggestedTransactions.length === 0 ? (
                      <div className="py-6 text-center border border-dashed border-white/[0.08] rounded-xl text-xs text-zinc-500">
                        No untagged transactions found in this date range.
                      </div>
                    ) : (
                      <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
                        {detail.suggestedTransactions.map((tx) => (
                          <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <CategoryIconBox category={tx.category} size="sm" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-white truncate">
                                  {tx.merchant || tx.category}
                                </p>
                                <p className="text-xs text-zinc-500 truncate">
                                  {tx.category} · {tx.account?.name || '—'} · {formatDate(tx.occurredAt)}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-sm font-medium text-white tabular-nums">
                                {formatINR(tx.amountPaise)}
                              </span>
                              <button
                                onClick={() => handleAttachTx(tx.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs btn-glass"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                                Attach
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Create / Edit Plan Modal */}
      {planModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto">
          <div className="w-full sm:max-w-lg glass-modal rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 my-0 sm:my-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-white">
                {editingPlanId ? 'Edit Plan' : 'New Spending Plan'}
              </h2>
              <button
                onClick={() => setPlanModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="space-y-3.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Plan Name</label>
                <input
                  required
                  value={planForm.title}
                  onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })}
                  placeholder="Goa Vacation, Kitchen Remodel, Family Function"
                  className="w-full glass-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Purpose</label>
                  <select
                    value={planForm.purpose}
                    onChange={(e) => setPlanForm({ ...planForm, purpose: e.target.value })}
                    className="w-full glass-input"
                  >
                    {PURPOSES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Status</label>
                  <select
                    value={planForm.status}
                    onChange={(e) => setPlanForm({ ...planForm, status: e.target.value })}
                    className="w-full glass-input"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={planForm.startDate}
                    onChange={(e) => setPlanForm({ ...planForm, startDate: e.target.value })}
                    className="w-full glass-input"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">End Date (Optional)</label>
                  <input
                    type="date"
                    value={planForm.endDate}
                    onChange={(e) => setPlanForm({ ...planForm, endDate: e.target.value })}
                    className="w-full glass-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Total Budget</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={planForm.totalBudget}
                    onChange={(e) => setPlanForm({ ...planForm, totalBudget: e.target.value })}
                    placeholder="50000"
                    className="w-full glass-input font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    Cash Reserve (Optional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={planForm.cashReserve}
                    onChange={(e) => setPlanForm({ ...planForm, cashReserve: e.target.value })}
                    placeholder="5000"
                    className="w-full glass-input tabular-nums"
                  />
                </div>
              </div>

              {/* Planned Allocations inside Modal */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-zinc-400">Planned Breakdown (Optional)</label>
                  <button
                    type="button"
                    onClick={() =>
                      setPlanForm((p) => ({
                        ...p,
                        allocations: [
                          ...p.allocations,
                          { label: '', category: 'Other', planned: '' },
                        ],
                      }))
                    }
                    className="text-xs text-zinc-300 hover:text-white"
                  >
                    + Add Line
                  </button>
                </div>

                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {planForm.allocations.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <input
                        value={row.label}
                        onChange={(e) => {
                          const next = [...planForm.allocations];
                          next[idx].label = e.target.value;
                          setPlanForm({ ...planForm, allocations: next });
                        }}
                        placeholder="Item Name"
                        className="col-span-5 glass-input py-1.5 text-xs"
                      />
                      <select
                        value={row.category}
                        onChange={(e) => {
                          const next = [...planForm.allocations];
                          next[idx].category = e.target.value;
                          setPlanForm({ ...planForm, allocations: next });
                        }}
                        className="col-span-4 glass-input py-1.5 text-xs"
                      >
                        {EXPENSE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        value={row.planned}
                        onChange={(e) => {
                          const next = [...planForm.allocations];
                          next[idx].planned = e.target.value;
                          setPlanForm({ ...planForm, allocations: next });
                        }}
                        placeholder="Amount"
                        className="col-span-3 glass-input py-1.5 text-xs tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Notes</label>
                <input
                  value={planForm.notes}
                  onChange={(e) => setPlanForm({ ...planForm, notes: e.target.value })}
                  placeholder="Optional details"
                  className="w-full glass-input"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="px-4 py-2 text-xs btn-glass"
                >
                  Cancel
                </button>
                <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-primary">
                  <Check className="w-3.5 h-3.5" />
                  {editingPlanId ? 'Save Changes' : 'Create Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bill / Receipt Viewer Modal */}
      {viewerBill && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl glass-modal p-4 sm:p-5 space-y-3 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-white truncate">
                  {viewerBill.bill.title}
                </h2>
                <p className="text-xs text-zinc-400 truncate">
                  {viewerBill.bill.fileName}
                  {viewerBill.bill.amountPaise > 0
                    ? ` · ${formatINR(viewerBill.bill.amountPaise)}`
                    : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={viewerBill.objectUrl}
                  download={viewerBill.bill.fileName}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs btn-glass"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={closeViewer}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
                  aria-label="Close viewer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-[320px] max-h-[72vh] overflow-auto rounded-xl bg-black/60 border border-white/[0.08] flex items-center justify-center p-2">
              {viewerBill.bill.mimeType === 'application/pdf' ? (
                <iframe
                  src={viewerBill.objectUrl}
                  title={viewerBill.bill.title}
                  className="w-full h-[68vh] rounded-lg"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={viewerBill.objectUrl}
                  alt={viewerBill.bill.title}
                  className="max-w-full max-h-[68vh] object-contain rounded-lg"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
