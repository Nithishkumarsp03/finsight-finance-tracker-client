'use client';

import { useEffect, useState } from 'react';
import {
  X,
  Landmark,
  CreditCard,
  Banknote,
  FileWarning,
  AlertCircle,
  Hash,
  Palette,
  IndianRupee,
  Calendar,
  Percent,
  Check,
  Wifi,
} from 'lucide-react';
import api, { getApiError } from '@/services/api';
import { toPaiseInput } from '@/utils/format';
import { PhysicalCardVisual } from '@/components/WalletCard';

const TYPES = [
  { id: 'credit_card', label: 'Credit Card', icon: CreditCard },
  { id: 'debit_card', label: 'Debit Card', icon: CreditCard },
  { id: 'bank', label: 'Bank Account', icon: Landmark },
  { id: 'loan', label: 'Loan / EMI', icon: FileWarning },
  { id: 'cash', label: 'Cash Wallet', icon: Banknote },
];

export default function AddWalletModal({
  open,
  initialType = 'credit_card',
  bankAccounts = [],
  onClose,
  onCreated,
}) {
  const [form, setForm] = useState({
    type: initialType,
    name: '',
    institution: '',
    last4: '',
    cardNetwork: 'VISA',
    cardTheme: 'obsidian',
    balance: '',
    creditLimit: '',
    dueDay: '15',
    emiAmount: '',
    interestRate: '',
    linkedBankAccountId: '',
    createEmiReminder: true,
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
      setForm((prev) => ({
        ...prev,
        type: initialType || 'credit_card',
        linkedBankAccountId: bankAccounts[0]?.id || '',
      }));
    }
  }, [open, initialType, bankAccounts]);

  if (!open) return null;

  const isCard = form.type === 'credit_card' || form.type === 'debit_card';
  const isCredit = form.type === 'credit_card';
  const isLoan = form.type === 'loan';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const balancePaise = toPaiseInput(form.balance || '0');
      const creditLimitPaise = isCredit && form.creditLimit ? toPaiseInput(form.creditLimit) : 0;
      const emiPaise = isLoan && form.emiAmount ? toPaiseInput(form.emiAmount) : 0;

      const accRes = await api.post('/accounts', {
        name: form.name,
        type: form.type,
        institution: form.institution,
        last4: form.last4,
        cardNetwork: isCard ? form.cardNetwork : '',
        cardTheme: isCard ? form.cardTheme : 'obsidian',
        balancePaise,
        creditLimitPaise,
        dueDay: (isCredit || isLoan) && form.dueDay ? Number(form.dueDay) : null,
        minimumDuePaise: emiPaise,
        interestRate: isLoan && form.interestRate ? Number(form.interestRate) : 0,
        linkedBankAccountId:
          form.type === 'debit_card' && form.linkedBankAccountId ? form.linkedBankAccountId : null,
        notes: form.notes,
      });

      const createdAccount = accRes.data?.data?.account;

      // Auto-create recurring Monthly Loan EMI due if user checked it
      if (isLoan && form.createEmiReminder && emiPaise > 0 && createdAccount) {
        const now = new Date();
        const day = Math.min(28, Math.max(1, Number(form.dueDay) || 5));
        const nextDue = new Date(now.getFullYear(), now.getMonth(), day);
        if (nextDue < now) nextDue.setMonth(nextDue.getMonth() + 1);

        await api.post('/dues', {
          title: `${form.name} Monthly EMI`,
          dueType: 'loan_emi',
          category: 'Loan EMI / Due',
          amountPaise: emiPaise,
          dueDate: nextDue.toISOString().slice(0, 10),
          frequency: 'monthly',
          accountId: bankAccounts[0]?.id || null,
          linkedLoanOrCardId: createdAccount.id,
        });
      }

      setForm({
        type: initialType,
        name: '',
        institution: '',
        last4: '',
        cardNetwork: 'VISA',
        cardTheme: 'obsidian',
        balance: '',
        creditLimit: '',
        dueDay: '15',
        emiAmount: '',
        interestRate: '',
        linkedBankAccountId: bankAccounts[0]?.id || '',
        createEmiReminder: true,
        notes: '',
      });
      onCreated?.();
      onClose();
    } catch (err) {
      setError(getApiError(err, 'Could not save account'));
    } finally {
      setSubmitting(false);
    }
  };

  // Live preview object for Credit / Debit card
  const previewAccount = {
    name: form.name || (isCredit ? 'Platinum Rewards Card' : 'Everyday Debit Card'),
    type: form.type,
    institution: form.institution || (isCredit ? 'HDFC Bank' : 'SBI Bank'),
    last4: form.last4 || '8821',
    cardNetwork: form.cardNetwork,
    cardTheme: form.cardTheme,
    balancePaise: toPaiseInput(form.balance || '0'),
    creditLimitPaise: toPaiseInput(form.creditLimit || '150000'),
    availableCreditPaise: Math.max(
      0,
      toPaiseInput(form.creditLimit || '150000') - toPaiseInput(form.balance || '0')
    ),
    dueDay: form.dueDay ? Number(form.dueDay) : null,
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl glass-modal p-6 my-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white text-black flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Add Bank, Card, Loan or EMI</h2>
              <p className="text-xs text-zinc-400">
                Choose an instrument type — cards render as physical digital wallet cards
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

        {/* Type Selector Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 mb-5">
          {TYPES.map((t) => {
            const Icon = t.icon;
            const active = form.type === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setForm({ ...form, type: t.id })}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl text-[11px] font-semibold border transition-all ${
                  active
                    ? 'bg-white text-black border-white'
                    : 'bg-white/[0.04] text-zinc-400 border-white/[0.1] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Live Physical Card Preview when adding Credit / Debit card */}
        {isCard && (
          <div className="mb-5 max-w-[340px] mx-auto">
            <PhysicalCardVisual account={previewAccount} compact />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">
                {isCredit
                  ? 'Card Name'
                  : isLoan
                  ? 'Loan Name (Home / Car / Bike / Personal)'
                  : form.type === 'bank'
                  ? 'Account Name'
                  : 'Name'}
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={
                  isCredit
                    ? 'e.g. ICICI Amazon Pay'
                    : isLoan
                    ? 'e.g. Home Loan / Bike EMI'
                    : 'e.g. HDFC Salary Account'
                }
                className="w-full glass-input"
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">
                {isLoan ? 'Lender / Bank' : 'Bank / Institution'}
              </label>
              <input
                value={form.institution}
                onChange={(e) => setForm({ ...form, institution: e.target.value })}
                placeholder={isLoan ? 'Bajaj Finserv / HDFC' : 'HDFC / ICICI / SBI'}
                className="w-full glass-input"
              />
            </div>
          </div>

          {isCard && (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="flex items-center gap-1 text-[11px] text-zinc-400 mb-1">
                  <Hash className="w-3 h-3 text-sky-400" />
                  Last 4 Digits
                </label>
                <input
                  maxLength={4}
                  value={form.last4}
                  onChange={(e) => setForm({ ...form, last4: e.target.value.replace(/\D/g, '') })}
                  placeholder="8821"
                  className="w-full glass-input font-mono"
                />
              </div>
              <div>
                <label className="flex items-center gap-1 text-[11px] text-zinc-400 mb-1">
                  <Wifi className="w-3 h-3 text-violet-400 rotate-90" />
                  Network
                </label>
                <select
                  value={form.cardNetwork}
                  onChange={(e) => setForm({ ...form, cardNetwork: e.target.value })}
                  className="w-full glass-input"
                >
                  <option value="VISA">VISA</option>
                  <option value="Mastercard">Mastercard</option>
                  <option value="RuPay">RuPay</option>
                  <option value="Amex">Amex</option>
                </select>
              </div>
              <div>
                <label className="flex items-center gap-1 text-[11px] text-zinc-400 mb-1">
                  <Palette className="w-3 h-3 text-emerald-400" />
                  Card Finish
                </label>
                <select
                  value={form.cardTheme}
                  onChange={(e) => setForm({ ...form, cardTheme: e.target.value })}
                  className="w-full glass-input"
                >
                  <option value="obsidian">Obsidian Black</option>
                  <option value="titanium">Frosted Titanium</option>
                  <option value="midnight">Midnight Slate</option>
                  <option value="emerald">Carbon Emerald</option>
                </select>
              </div>
            </div>
          )}

          {!isCard && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Account / Loan Last 4 Digits (opt.)
                </label>
                <input
                  maxLength={4}
                  value={form.last4}
                  onChange={(e) => setForm({ ...form, last4: e.target.value.replace(/\D/g, '') })}
                  placeholder="4321"
                  className="w-full glass-input font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  {isLoan ? 'Remaining Principal Due (₹)' : 'Opening Balance (₹)'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={form.balance}
                  onChange={(e) => setForm({ ...form, balance: e.target.value })}
                  placeholder={isLoan ? '185000' : '50000'}
                  className="w-full glass-input"
                />
              </div>
            </div>
          )}

          {isCredit && (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Current Card Due (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.balance}
                  onChange={(e) => setForm({ ...form, balance: e.target.value })}
                  placeholder="0"
                  className="w-full glass-input"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Credit Limit (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={form.creditLimit}
                  onChange={(e) => setForm({ ...form, creditLimit: e.target.value })}
                  placeholder="150000"
                  className="w-full glass-input"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Bill Due Day</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={form.dueDay}
                  onChange={(e) => setForm({ ...form, dueDay: e.target.value })}
                  placeholder="18"
                  className="w-full glass-input"
                />
              </div>
            </div>
          )}

          {form.type === 'debit_card' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Available Balance (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={form.balance}
                  onChange={(e) => setForm({ ...form, balance: e.target.value })}
                  placeholder="32000"
                  className="w-full glass-input"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Linked Bank (opt.)</label>
                <select
                  value={form.linkedBankAccountId}
                  onChange={(e) => setForm({ ...form, linkedBankAccountId: e.target.value })}
                  className="w-full glass-input"
                >
                  <option value="">Standalone</option>
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {isLoan && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="flex items-center gap-1 text-[11px] text-zinc-400 mb-1">
                    <IndianRupee className="w-3 h-3 text-rose-400" />
                    Monthly EMI (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={form.emiAmount}
                    onChange={(e) => setForm({ ...form, emiAmount: e.target.value })}
                    placeholder="6500"
                    className="w-full glass-input"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1 text-[11px] text-zinc-400 mb-1">
                    <Percent className="w-3 h-3 text-amber-400" />
                    Interest (% APR)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={form.interestRate}
                    onChange={(e) => setForm({ ...form, interestRate: e.target.value })}
                    placeholder="9.5"
                    className="w-full glass-input"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1 text-[11px] text-zinc-400 mb-1">
                    <Calendar className="w-3 h-3 text-sky-400" />
                    EMI Due Day
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={form.dueDay}
                    onChange={(e) => setForm({ ...form, dueDay: e.target.value })}
                    placeholder="5"
                    className="w-full glass-input"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-zinc-300 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.createEmiReminder}
                  onChange={(e) => setForm({ ...form, createEmiReminder: e.target.checked })}
                  className="rounded border-white/20 bg-white/10"
                />
                Automatically create a monthly EMI due reminder on day {form.dueDay || 5}
              </label>
            </>
          )}

          <div className="flex justify-end gap-2 pt-3">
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
              {submitting ? 'Saving...' : `Save ${TYPES.find((t) => t.id === form.type)?.label}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
