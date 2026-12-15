'use client';

import { useEffect, useState } from 'react';
import {
  X,
  Zap,
  MessageSquareText,
  CheckCircle2,
  AlertCircle,
  Home,
  Car,
  Utensils,
  Landmark,
  Lightbulb,
  Banknote,
  TrendingUp,
  Wallet,
  IndianRupee,
  Tag,
  Store,
  Calendar,
  ArrowDownRight,
  ArrowUpRight,
  Sparkles,
  Check,
} from 'lucide-react';
import api, { getApiError } from '@/services/api';
import { EXPENSE_CATEGORIES, formatINR, toPaiseInput } from '@/utils/format';

const QUICK_PRESETS = [
  { label: 'Rent', category: 'Rent', type: 'expense', icon: Home },
  { label: 'Transport / Cab', category: 'Transport', type: 'expense', icon: Car },
  { label: 'Food', category: 'Food & Dining', type: 'expense', icon: Utensils },
  { label: 'Loan EMI', category: 'Loan EMI / Due', type: 'expense', icon: Landmark },
  { label: 'Utilities', category: 'Utilities', type: 'expense', icon: Lightbulb },
  { label: 'Cash Spend', category: 'Other', type: 'expense', preferCash: true, icon: Banknote },
  { label: 'Salary / Income', category: 'Salary', type: 'income', icon: TrendingUp },
];

export default function QuickLogModal({ open, onClose, onSaved }) {
  const [mode, setMode] = useState('manual'); // 'manual' | 'sms'
  const [accounts, setAccounts] = useState([]);
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState({
    accountId: '',
    type: 'expense',
    category: 'Food & Dining',
    amount: '',
    merchant: '',
    description: '',
    planId: '',
    occurredAt: new Date().toISOString().slice(0, 10),
  });
  const [smsText, setSmsText] = useState('');
  const [smsParsed, setSmsParsed] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setSuccess('');
    Promise.all([api.get('/accounts'), api.get('/plans')])
      .then(([accRes, planRes]) => {
        const list = accRes.data?.data?.accounts || [];
        setAccounts(list);
        if (list.length > 0 && !form.accountId) {
          setForm((prev) => ({ ...prev, accountId: list[0].id }));
        }
        const planList = (planRes.data?.data?.plans || []).filter((p) => p.status !== 'completed');
        setPlans(planList);
      })
      .catch(() => {});
  }, [open, form.accountId]);

  if (!open) return null;

  const applyPreset = (preset) => {
    const cashAcc = accounts.find((a) => a.type === 'cash');
    setForm((prev) => ({
      ...prev,
      type: preset.type,
      category: preset.category,
      accountId: preset.preferCash && cashAcc ? cashAcc.id : prev.accountId,
    }));
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.post('/transactions', {
        accountId: form.accountId,
        type: form.type,
        category: form.category,
        amountPaise: toPaiseInput(form.amount),
        merchant: form.merchant,
        description: form.description,
        planId: form.planId || null,
        occurredAt: form.occurredAt,
      });
      setForm((prev) => ({ ...prev, amount: '', merchant: '', description: '' }));
      setSuccess('Transaction logged!');
      onSaved?.();
      setTimeout(() => {
        setSuccess('');
        onClose();
      }, 650);
    } catch (err) {
      setError(getApiError(err, 'Could not log transaction'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleParseSms = async () => {
    setError('');
    try {
      const res = await api.post('/imports/parse-sms', {
        text: smsText,
        accountId: form.accountId,
        save: false,
      });
      setSmsParsed(res.data.data);
      if (res.data.data.suggestedAccountId) {
        setForm((prev) => ({ ...prev, accountId: res.data.data.suggestedAccountId }));
      }
    } catch (err) {
      setSmsParsed(null);
      setError(getApiError(err, 'Could not parse bank message'));
    }
  };

  const handleSaveSms = async () => {
    setError('');
    setSubmitting(true);
    try {
      await api.post('/imports/parse-sms', {
        text: smsText,
        accountId: form.accountId,
        save: true,
      });
      setSmsText('');
      setSmsParsed(null);
      setSuccess('Bank message logged automatically!');
      onSaved?.();
      setTimeout(() => {
        setSuccess('');
        onClose();
      }, 650);
    } catch (err) {
      setError(getApiError(err, 'Failed to save bank message'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg glass-modal p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white text-black flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Quick Log Payment</h2>
              <p className="text-xs text-zinc-400">
                Log cash, card, rent, transport, or paste a bank SMS
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08] mb-4">
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`py-2 rounded-lg text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 ${
              mode === 'manual' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            Manual / Cash / Card
          </button>
          <button
            type="button"
            onClick={() => setMode('sms')}
            className={`py-2 rounded-lg text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 ${
              mode === 'sms' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            Paste Bank SMS
          </button>
        </div>

        {error && (
          <div className="mb-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="mb-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {mode === 'manual' ? (
          <form onSubmit={handleManualSubmit} className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PRESETS.map((p) => {
                const Icon = p.icon;
                const isSelected = form.category === p.category && form.type === p.type;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium border transition-colors ${
                      isSelected
                        ? 'bg-white text-black border-white'
                        : 'bg-white/[0.04] text-zinc-300 border-white/[0.1] hover:border-white/30'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 mb-1">
                  {form.type === 'income' ? (
                    <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <ArrowDownRight className="w-3.5 h-3.5 text-rose-400" />
                  )}
                  Type
                </label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="w-full glass-input"
                >
                  <option value="expense">Expense (-)</option>
                  <option value="income">Income (+)</option>
                </select>
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 mb-1">
                  <Wallet className="w-3.5 h-3.5 text-zinc-400" />
                  Account / Cash / Card
                </label>
                <select
                  required
                  value={form.accountId}
                  onChange={(e) => setForm({ ...form, accountId: e.target.value })}
                  className="w-full glass-input"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.type.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 mb-1">
                  <IndianRupee className="w-3.5 h-3.5 text-zinc-400" />
                  Amount (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-3.5" />
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="0.00"
                    className="w-full glass-input pl-8 font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 mb-1">
                  <Tag className="w-3.5 h-3.5 text-zinc-400" />
                  Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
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
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 mb-1">
                  <Store className="w-3.5 h-3.5 text-zinc-400" />
                  Merchant / Payee
                </label>
                <div className="relative">
                  <Store className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-3.5" />
                  <input
                    value={form.merchant}
                    onChange={(e) => setForm({ ...form, merchant: e.target.value })}
                    placeholder="Uber, Landlord, Tea..."
                    className="w-full glass-input pl-8"
                  />
                </div>
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 mb-1">
                  <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                  Date
                </label>
                <input
                  type="date"
                  value={form.occurredAt}
                  onChange={(e) => setForm({ ...form, occurredAt: e.target.value })}
                  className="w-full glass-input"
                />
              </div>
            </div>

            {plans.length > 0 && (
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Assign to Plan (Optional)
                </label>
                <select
                  value={form.planId}
                  onChange={(e) => setForm({ ...form, planId: e.target.value })}
                  className="w-full glass-input"
                >
                  <option value="">None (Regular Ledger)</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-glass"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs btn-primary"
              >
                <Check className="w-3.5 h-3.5" />
                {submitting ? 'Saving...' : 'Save Entry'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-3.5">
            <textarea
              rows={4}
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              placeholder="e.g. Rs. 2,499.00 debited from A/c XX1234 on 14-12-2026 at AMAZON."
              className="w-full glass-input"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1">
                <Wallet className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-3.5" />
                <select
                  value={form.accountId}
                  onChange={(e) => setForm({ ...form, accountId: e.target.value })}
                  className="w-full glass-input pl-8"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.type.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleParseSms}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs btn-glass shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Extract Details
              </button>
            </div>

            {smsParsed?.parsed && (
              <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/[0.12] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Detected</span>
                  <span
                    className={`font-semibold capitalize ${
                      smsParsed.parsed.type === 'income' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {smsParsed.parsed.type} · {formatINR(smsParsed.parsed.amountPaise)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Merchant / Category</span>
                  <span className="text-white">
                    {smsParsed.parsed.merchant} ({smsParsed.parsed.category})
                  </span>
                </div>
                {smsParsed.isDuplicate ? (
                  <p className="text-amber-400 font-medium inline-flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Already exists in your ledger (duplicate).
                  </p>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSaveSms}
                    className="w-full py-2 mt-1 text-xs btn-primary inline-flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {submitting ? 'Logging...' : 'Confirm & Auto-Log'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
