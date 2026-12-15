'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Flag,
  Trash2,
  X,
  SlidersHorizontal,
  Check,
  ShieldCheck,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { CategoryIconBox } from '@/components/CategoryBadge';
import { useAuth } from '@/context/AuthContext';
import api, { getApiError } from '@/services/api';
import { formatDateTime, formatINR, toPaiseInput, toRupeesNumber } from '@/utils/format';

const RULE_LABELS = {
  high_amount: 'Large Spend',
  possible_duplicate: 'Duplicate Charge',
  unknown_merchant: 'New Payee',
  high_frequency: 'Rapid Charges',
  recurring_anomaly: 'Price Jump',
};

export default function SpendAlertsPage() {
  const { user, refreshUser } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Inline Spend Alert Limit control
  const [limitRupees, setLimitRupees] = useState('10000');
  const [savingLimit, setSavingLimit] = useState(false);

  const [flagModal, setFlagModal] = useState(null);
  const [flagNotes, setFlagNotes] = useState('');

  useEffect(() => {
    if (user?.watchtowerConfig?.highAmountThresholdPaise) {
      setLimitRupees(String(toRupeesNumber(user.watchtowerConfig.highAmountThresholdPaise)));
    }
  }, [user]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [alRes, sumRes] = await Promise.all([
        api.get('/alerts/alerts', { params: { status: statusFilter } }),
        api.get('/alerts/summary'),
      ]);
      setAlerts(alRes.data.data.alerts || []);
      setSummary(sumRes.data.data);
    } catch (err) {
      setError(getApiError(err, 'Failed to load spend alerts'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveLimit = async (e) => {
    e.preventDefault();
    setSavingLimit(true);
    setError('');
    setNotice('');
    try {
      await api.patch('/auth/watchtower-config', {
        highAmountThresholdPaise: toPaiseInput(limitRupees),
      });
      await refreshUser();
      setNotice(`Alert limit updated to ₹${Number(limitRupees).toLocaleString('en-IN')}.`);
    } catch (err) {
      setError(getApiError(err, 'Failed to update alert limit'));
    } finally {
      setSavingLimit(false);
    }
  };

  const handleDismissAsMine = async (alert) => {
    try {
      await api.patch(`/alerts/alerts/${alert.id}/review`, {
        decision: 'confirmed',
        notes: 'Confirmed by user',
      });
      loadData();
    } catch (err) {
      setError(getApiError(err, 'Failed to dismiss alert'));
    }
  };

  const handleDeleteDuplicateTx = async (alert) => {
    if (!alert.transaction?.id) return;
    try {
      await api.delete(`/transactions/${alert.transaction.id}`);
      setNotice('Duplicate/unwanted transaction deleted and account balance restored.');
      loadData();
    } catch (err) {
      setError(getApiError(err, 'Failed to delete transaction'));
    }
  };

  const handleSubmitFlag = async (e) => {
    e.preventDefault();
    if (!flagModal) return;
    try {
      await api.patch(`/alerts/alerts/${flagModal.id}/review`, {
        decision: 'flagged',
        notes: flagNotes,
      });
      setFlagModal(null);
      setFlagNotes('');
      loadData();
    } catch (err) {
      setError(getApiError(err, 'Failed to flag charge'));
    }
  };

  return (
    <AppShell
      title="Spend Alerts"
      subtitle="Flags duplicate charges, bill jumps, and spends above your limit for quick review"
      onQuickLogged={loadData}
    >
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Inline Alert Threshold Bar + Counts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mb-6">
        <form
          onSubmit={handleSaveLimit}
          className="lg:col-span-5 glass-card p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/[0.08] border border-white/[0.14] flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">Large Spend Alert Limit</p>
              <p className="text-[11px] text-zinc-400">Notify if a single spend exceeds</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={100}
              required
              value={limitRupees}
              onChange={(e) => setLimitRupees(e.target.value)}
              className="w-28 glass-input py-1.5 text-xs font-semibold"
            />
            <button
              type="submit"
              disabled={savingLimit}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs btn-primary"
            >
              <Check className="w-3.5 h-3.5" />
              Save
            </button>
          </div>
        </form>

        {summary && (
          <div className="lg:col-span-7 grid grid-cols-3 gap-3">
            <div className="p-4 glass-card">
              <p className="text-xs text-zinc-400">To Review</p>
              <p
                className={`text-2xl font-bold mt-0.5 ${
                  summary.pending > 0 ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {summary.pending}
              </p>
            </div>
            <div className="p-4 glass-card">
              <p className="text-xs text-zinc-400">Dismissed (Mine)</p>
              <p className="text-2xl font-bold text-emerald-400 mt-0.5">{summary.confirmed}</p>
            </div>
            <div className="p-4 glass-card">
              <p className="text-xs text-zinc-400">Flagged</p>
              <p className="text-2xl font-bold text-rose-400 mt-0.5">{summary.flagged}</p>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-5">
        {[
          { id: 'pending', label: `Needs Review (${summary?.pending || 0})` },
          { id: 'flagged', label: `Flagged (${summary?.flagged || 0})` },
          { id: 'confirmed', label: `Dismissed (${summary?.confirmed || 0})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              statusFilter === tab.id ? 'bg-white text-black' : 'btn-glass text-zinc-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-32 glass-card animate-pulse" />
      ) : alerts.length === 0 ? (
        <div className="p-10 glass-card text-center space-y-2.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <h2 className="text-sm font-bold text-white">
            {statusFilter === 'pending' ? 'No alerts right now' : `No ${statusFilter} alerts`}
          </h2>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            You&apos;ll only see an item here if a duplicate charge, price jump, or spend over ₹
            {Number(limitRupees || 10000).toLocaleString('en-IN')} is detected.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {alerts.map((a) => (
            <div
              key={a.id}
              className="p-5 glass-card-hover flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 max-w-2xl">
                {a.transaction?.category ? (
                  <CategoryIconBox category={a.transaction.category} />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                    <BellRing className="w-4 h-4 text-amber-400" />
                  </div>
                )}
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {RULE_LABELS[a.rule] || a.rule}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        a.severity === 'high'
                          ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {a.severity === 'high' ? 'High' : 'Check'}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-300">{a.explanation}</p>
                  {a.transaction && (
                    <p className="text-xs text-zinc-400">
                      {a.transaction.account?.name} · {formatDateTime(a.transaction.occurredAt)}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {a.reviewStatus !== 'confirmed' && (
                  <button
                    onClick={() => handleDismissAsMine(a)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mine · Dismiss
                  </button>
                )}
                {a.reviewStatus !== 'flagged' && (
                  <button
                    onClick={() => {
                      setFlagModal(a);
                      setFlagNotes('Not recognized — need to check bank statement');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 text-xs font-semibold"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Not Mine · Flag
                  </button>
                )}
                {a.rule === 'possible_duplicate' && a.transaction?.id && (
                  <button
                    onClick={() => handleDeleteDuplicateTx(a)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs btn-glass text-zinc-300 hover:text-rose-400"
                    title="Delete duplicate transaction"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Duplicate
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Flag Notes Modal */}
      {flagModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md glass-modal p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-white">Flag Transaction</h2>
              <button
                onClick={() => setFlagModal(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400 mb-4">{flagModal.explanation}</p>
            <form onSubmit={handleSubmitFlag} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Note</label>
                <textarea
                  rows={3}
                  value={flagNotes}
                  onChange={(e) => setFlagNotes(e.target.value)}
                  className="w-full glass-input"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFlagModal(null)}
                  className="px-4 py-2 text-xs btn-glass"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500 text-white hover:bg-rose-400"
                >
                  Flag Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
