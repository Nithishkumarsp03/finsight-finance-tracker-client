'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  ArrowRightLeft,
  X,
  Landmark,
  CreditCard,
  FileWarning,
  Banknote,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import WalletCard from '@/components/WalletCard';
import AddWalletModal from '@/components/AddWalletModal';
import api, { getApiError } from '@/services/api';
import { formatINR, toPaiseInput } from '@/utils/format';

export default function AccountsPage() {
  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // AddWalletModal
  const [addOpen, setAddOpen] = useState(false);
  const [addInitialType, setAddInitialType] = useState('credit_card');

  const [showTransfer, setShowTransfer] = useState(false);
  const [cashModal, setCashModal] = useState(null);
  const [cashAmount, setCashAmount] = useState('');
  const [cashNote, setCashNote] = useState('');
  const [deactivateTarget, setDeactivateTarget] = useState(null);

  const [transferForm, setTransferForm] = useState({
    accountId: '',
    toAccountId: '',
    amount: '',
    category: 'Cash Withdrawal',
    description: 'ATM Withdrawal / Transfer',
  });

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/accounts');
      setAccounts(res.data.data.accounts || []);
      setSummary(res.data.data.summary || null);
    } catch (err) {
      setError(getApiError(err, 'Failed to load accounts'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const openAddModal = (type) => {
    setAddInitialType(type);
    setAddOpen(true);
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/transactions', {
        accountId: transferForm.accountId,
        toAccountId: transferForm.toAccountId,
        type: 'transfer',
        category: transferForm.category,
        amountPaise: toPaiseInput(transferForm.amount),
        merchant: transferForm.category,
        description: transferForm.description,
      });
      setShowTransfer(false);
      setTransferForm({
        accountId: '',
        toAccountId: '',
        amount: '',
        category: 'Cash Withdrawal',
        description: 'ATM Withdrawal / Transfer',
      });
      loadAccounts();
    } catch (err) {
      setError(getApiError(err, 'Transfer failed'));
    }
  };

  const handleCashAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!cashModal) return;
    const paise = toPaiseInput(cashAmount);
    if (paise <= 0) return;
    setError('');
    try {
      await api.post('/transactions', {
        accountId: cashModal.account.id,
        type: cashModal.mode === 'add' ? 'income' : 'expense',
        category: cashModal.mode === 'add' ? 'Other' : 'Food & Dining',
        amountPaise: paise,
        merchant:
          cashNote.trim() ||
          (cashModal.mode === 'add' ? 'Cash Added in Hand' : 'Cash Spend'),
        description: cashNote.trim() || 'Cash Wallet adjustment',
        paymentMethod: 'cash',
      });
      setCashModal(null);
      setCashAmount('');
      setCashNote('');
      loadAccounts();
    } catch (err) {
      setError(getApiError(err, 'Failed to update cash balance'));
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    try {
      await api.delete(`/accounts/${deactivateTarget.id}`);
      setDeactivateTarget(null);
      loadAccounts();
    } catch (err) {
      setError(getApiError(err, 'Failed to deactivate account'));
    }
  };

  const openPayCardOrLoan = (targetAcc) => {
    const bankAcc = accounts.find((a) => a.type === 'bank') || accounts[0];
    setTransferForm({
      accountId: bankAcc?.id || '',
      toAccountId: targetAcc.id,
      amount: String((targetAcc.minimumDuePaise || targetAcc.balancePaise) / 100 || ''),
      category: targetAcc.type === 'credit_card' ? 'Credit Card Payment' : 'Loan EMI / Due',
      description: `Payment towards ${targetAcc.name}`,
    });
    setShowTransfer(true);
  };

  const cards = accounts.filter((a) => a.type === 'credit_card' || a.type === 'debit_card');
  const bankAndCash = accounts.filter((a) => a.type === 'bank' || a.type === 'cash');
  const loans = accounts.filter((a) => a.type === 'loan');
  const bankAccounts = accounts.filter((a) => a.type === 'bank');

  return (
    <AppShell
      title="Accounts"
      metaTitle="Accounts"
      metaDescription={
        summary
          ? `${accounts.length} active accounts · Bank ${formatINR(
              summary.bankBalancePaise
            )} · Cash ${formatINR(summary.cashBalancePaise)}`
          : undefined
      }
      onQuickLogged={loadAccounts}
      action={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowTransfer(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs btn-glass"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Transfer / Pay</span>
            <span className="sm:hidden">Pay</span>
          </button>
          <button
            onClick={() => openAddModal('credit_card')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs btn-primary"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Account
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm">
          {error}
        </div>
      )}

      {/* Compact Add Pills (swipeable on mobile) */}
      <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-2 mb-5 pb-1">
        <button
          onClick={() => openAddModal('credit_card')}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs btn-glass"
        >
          <Plus size={12}/><CreditCard className="w-3.5 h-3.5" />Credit Card
        </button>
        <button
          onClick={() => openAddModal('debit_card')}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs btn-glass"
        >
          <Plus size={12}/><CreditCard className="w-3.5 h-3.5" /> Debit Card
        </button>
        <button
          onClick={() => openAddModal('bank')}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs btn-glass"
        >
          <Plus size={12}/><Landmark className="w-3.5 h-3.5" /> Bank Account
        </button>
        <button
          onClick={() => openAddModal('loan')}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs btn-glass"
        >
          <Plus size={12}/><FileWarning className="w-3.5 h-3.5" /> Loan &amp; EMI
        </button>
        <button
          onClick={() => openAddModal('cash')}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs btn-glass"
        >
          <Plus size={12}/><Banknote className="w-3.5 h-3.5" /> Cash Wallet
        </button>
      </div>

      {summary && (
        <div className="glass-card p-4 sm:p-5 mb-7 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div>
            <p className="text-xs text-zinc-400">Cash in Hand</p>
            <p className="text-lg sm:text-xl font-semibold text-white mt-0.5">
              {formatINR(summary.cashBalancePaise)}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-400">Bank Balance</p>
            <p className="text-lg sm:text-xl font-semibold text-white mt-0.5">
              {formatINR(summary.bankBalancePaise)}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-400">Card Balance</p>
            <p
              className={`text-lg sm:text-xl font-semibold mt-0.5 ${
                summary.creditCardDebtPaise > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {formatINR(summary.creditCardDebtPaise)}
            </p>
            <p className="text-[11px] text-zinc-500">
              Limit {formatINR(summary.creditCardLimitPaise)}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-400">Loan Dues</p>
            <p
              className={`text-lg sm:text-xl font-semibold mt-0.5 ${
                summary.loanDuePaise > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {formatINR(summary.loanDuePaise)}
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="h-44 glass-card animate-pulse" />
      ) : (
        <div className="space-y-8">
          {/* Physical Credit & Debit Cards Section */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-300">
                Credit &amp; Debit Cards ({cards.length})
              </h2>
              <button
                onClick={() => openAddModal('credit_card')}
                className="text-xs text-white hover:underline"
              >
                + Add Card
              </button>
            </div>
            {cards.length === 0 ? (
              <div className="p-8 glass-card text-center text-sm text-zinc-400">
                No credit or debit cards added yet. Click &quot;+ Credit Card&quot; or &quot;+ Debit
                Card&quot; above.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {cards.map((acc) => (
                  <WalletCard
                    key={acc.id}
                    account={acc}
                    onPayBill={openPayCardOrLoan}
                    onDeactivate={setDeactivateTarget}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Bank Accounts & Cash in Hand */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-300">
                Bank Accounts &amp; Cash in Hand ({bankAndCash.length})
              </h2>
              <button
                onClick={() => openAddModal('bank')}
                className="text-xs text-white hover:underline"
              >
                + Add Bank Account
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {bankAndCash.map((acc) => (
                <WalletCard
                  key={acc.id}
                  account={acc}
                  onCashAdjust={(account, mode) => {
                    setCashModal({ account, mode });
                    setCashAmount('');
                    setCashNote('');
                  }}
                  onDeactivate={setDeactivateTarget}
                />
              ))}
            </div>
          </section>

          {/* Loans & EMIs */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-300">
                Loans &amp; Monthly EMIs ({loans.length})
              </h2>
              <button
                onClick={() => openAddModal('loan')}
                className="text-xs text-white hover:underline"
              >
                + Add Loan / EMI
              </button>
            </div>
            {loans.length === 0 ? (
              <div className="p-8 glass-card text-center text-sm text-zinc-400">
                No active loans tracked. Click &quot;+ Loan &amp; EMI&quot; above to add one with
                automatic monthly EMI reminders.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {loans.map((acc) => (
                  <WalletCard
                    key={acc.id}
                    account={acc}
                    onPayBill={openPayCardOrLoan}
                    onDeactivate={setDeactivateTarget}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Shared Rich Add Bank / Card / Loan / EMI Modal with Live Card Preview */}
      <AddWalletModal
        open={addOpen}
        initialType={addInitialType}
        bankAccounts={bankAccounts}
        onClose={() => setAddOpen(false)}
        onCreated={loadAccounts}
      />

      {/* In-App Cash Adjust Modal */}
      {cashModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm glass-modal p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-white">
                {cashModal.mode === 'add' ? 'Add Cash in Hand' : 'Log Cash Spend'}
              </h2>
              <button
                onClick={() => setCashModal(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCashAdjustSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  autoFocus
                  value={cashAmount}
                  onChange={(e) => setCashAmount(e.target.value)}
                  placeholder="500"
                  className="w-full glass-input"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Note / Reason</label>
                <input
                  value={cashNote}
                  onChange={(e) => setCashNote(e.target.value)}
                  placeholder={
                    cashModal.mode === 'add' ? 'Wallet top-up / gift' : 'Auto / Chai / Groceries'
                  }
                  className="w-full glass-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCashModal(null)}
                  className="px-4 py-2 text-xs btn-glass"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs btn-primary">
                  {cashModal.mode === 'add' ? 'Add Cash' : 'Record Spend'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate Confirmation Modal */}
      {deactivateTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm glass-modal p-6">
            <h2 className="text-base font-bold text-white mb-2">Deactivate Account?</h2>
            <p className="text-xs text-zinc-400 mb-5">
              &quot;{deactivateTarget.name}&quot; will be hidden from active balances while
              preserving historical transaction logs.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeactivateTarget(null)}
                className="px-4 py-2 text-xs btn-glass"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDeactivate}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold"
              >
                Deactivate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer / ATM Cash Withdrawal / Card or Loan Payment Modal */}
      {showTransfer && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md glass-modal p-6">
            <h2 className="text-lg font-bold text-white mb-1">
              Transfer / ATM Cash / Card &amp; Loan Payment
            </h2>
            <p className="text-xs text-zinc-400 mb-4">
              Move funds from Bank to Cash Wallet, or pay off a Credit Card / Loan EMI.
            </p>
            <form onSubmit={handleTransfer} className="space-y-3.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">From Account</label>
                <select
                  required
                  value={transferForm.accountId}
                  onChange={(e) => setTransferForm({ ...transferForm, accountId: e.target.value })}
                  className="w-full glass-input"
                >
                  <option value="">Select source</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatINR(a.balancePaise)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  To Account (Cash / Card / Loan)
                </label>
                <select
                  required
                  value={transferForm.toAccountId}
                  onChange={(e) =>
                    setTransferForm({ ...transferForm, toAccountId: e.target.value })
                  }
                  className="w-full glass-input"
                >
                  <option value="">Select destination</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.type.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={transferForm.amount}
                    onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })}
                    className="w-full glass-input"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Category</label>
                  <select
                    value={transferForm.category}
                    onChange={(e) => setTransferForm({ ...transferForm, category: e.target.value })}
                    className="w-full glass-input"
                  >
                    <option value="Cash Withdrawal">Cash Withdrawal</option>
                    <option value="Credit Card Payment">Credit Card Payment</option>
                    <option value="Loan EMI / Due">Loan EMI / Due</option>
                    <option value="Transfer">Transfer</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTransfer(false)}
                  className="px-4 py-2 text-xs btn-glass"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs btn-primary">
                  Confirm Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
