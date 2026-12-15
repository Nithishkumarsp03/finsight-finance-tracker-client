'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  LayoutGrid,
  Mail,
  Receipt,
  RotateCcw,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { BrandMark } from '@/components/BrandLogo';
import api, { getApiError } from '@/services/api';
import {
  COUNTRY_OPTIONS,
  CURRENCY_OPTIONS,
  setDisplayPrefs,
  toPaiseInput,
  toRupeesNumber,
} from '@/utils/format';

const TOUR_ITEMS = [
  {
    title: 'Overview',
    desc: 'Net worth, animated wallet card stack, expense calendar, and savings vs last month.',
    icon: LayoutGrid,
  },
  {
    title: 'Expenses',
    desc: 'Day-grouped ledger, tap-to-edit entries, recurring bills, and monthly limits.',
    icon: Receipt,
  },
  {
    title: 'Plans',
    desc: 'Plan budgets for travel, occasions, home work, or goals and upload bill receipts.',
    icon: FolderKanban,
  },
  {
    title: 'Accounts',
    desc: 'Track Cash Wallet, bank accounts, physical credit/debit cards, and loan EMIs.',
    icon: Wallet,
  },
  {
    title: 'Investments',
    desc: 'Track stocks, mutual funds, and ETFs by quantity, buy cost, and LTP.',
    icon: TrendingUp,
  },
  {
    title: 'Auto-Sync',
    desc: 'Connect read-only Gmail, parse bank SMS messages, or import CSV statements.',
    icon: Mail,
  },
];

export default function WelcomeTourModal({
  open,
  user,
  onClose,
  onCompleted,
}) {
  const [step, setStep] = useState(1); // 1: Preferences | 2: Tour | 3: Acknowledged
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loadSample, setLoadSample] = useState(true);
  const [sampleLoaded, setSampleLoaded] = useState(false);

  const [prefs, setPrefs] = useState({
    country: 'IN',
    currency: 'INR',
    numberFormat: 'indian',
    paydayDay: '1',
    fiscalYearStart: 'april',
    monthlySavingsGoal: '20000',
    taxBracketPercent: '20',
    defaultPaymentMethod: 'upi',
  });

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    setStep(1);
    setError('');
    setSampleLoaded(false);
    const fp = user?.financePreferences || {};
    setPrefs({
      country: fp.country || 'IN',
      currency: fp.currency || 'INR',
      numberFormat: fp.numberFormat || 'indian',
      paydayDay: String(fp.paydayDay || 1),
      fiscalYearStart: fp.fiscalYearStart || 'april',
      monthlySavingsGoal: String(toRupeesNumber(fp.monthlySavingsGoalPaise ?? 2000000)),
      taxBracketPercent: String(fp.taxBracketPercent ?? 20),
      defaultPaymentMethod: fp.defaultPaymentMethod || 'upi',
    });
  }, [open, user]);

  if (!open) return null;

  const handleSavePrefsAndNext = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        country: prefs.country,
        currency: prefs.currency,
        numberFormat: prefs.numberFormat,
        paydayDay: Number(prefs.paydayDay) || 1,
        fiscalYearStart: prefs.fiscalYearStart,
        monthlySavingsGoalPaise: toPaiseInput(prefs.monthlySavingsGoal || '0'),
        taxBracketPercent: Number(prefs.taxBracketPercent) || 0,
        defaultPaymentMethod: prefs.defaultPaymentMethod,
      };
      await api.patch('/auth/preferences', payload);
      setDisplayPrefs(payload);
      setStep(2);
    } catch (err) {
      setError(getApiError(err, 'Could not save preferences'));
    } finally {
      setSaving(false);
    }
  };

  const handleFinishTour = async () => {
    setError('');
    setSaving(true);
    try {
      let seededNow = false;
      if (loadSample) {
        await api.post('/demo/seed');
        seededNow = true;
      }
      await api.patch('/auth/preferences', { onboardingCompleted: true });
      setSampleLoaded(seededNow);
      setStep(3);
      await onCompleted?.({ sampleLoaded: seededNow });
    } catch (err) {
      setError(getApiError(err, 'Failed to complete setup'));
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    try {
      await api.patch('/auth/preferences', { onboardingCompleted: true });
      await onCompleted?.({ sampleLoaded: false });
    } catch {
      // allow closing cleanly
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto">
      <div className="w-full sm:max-w-2xl glass-modal rounded-t-2xl sm:rounded-2xl p-5 sm:p-7 my-0 sm:my-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 mb-5 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <BrandMark size={36} />
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-white">
                {step === 1
                  ? `Welcome, ${user?.name?.split(' ')[0] || 'There'}`
                  : step === 2
                  ? 'Quick Tour of FinSight'
                  : 'Workspace Ready'}
              </h2>
              <p className="text-xs text-zinc-400">
                Step {step} of 3 ·{' '}
                {step === 1
                  ? 'Set your money preferences'
                  : step === 2
                  ? 'Explore tabs and load sample data'
                  : 'Preferences saved'}
              </p>
            </div>
          </div>
          {step < 3 && (
            <button
              type="button"
              onClick={handleSkip}
              className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1"
            >
              Skip <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
            {error}
          </div>
        )}

        {/* Step 1: Preferences */}
        {step === 1 && (
          <form onSubmit={handleSavePrefsAndNext} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Country / Region</label>
                <select
                  value={prefs.country}
                  onChange={(e) => {
                    const selected = COUNTRY_OPTIONS.find((c) => c.code === e.target.value);
                    setPrefs((p) => ({
                      ...p,
                      country: e.target.value,
                      currency: selected ? selected.defaultCurrency : p.currency,
                      numberFormat: selected ? selected.defaultFormat : p.numberFormat,
                      fiscalYearStart: selected ? selected.defaultFy : p.fiscalYearStart,
                    }));
                  }}
                  className="w-full glass-input"
                >
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Currency</label>
                <select
                  value={prefs.currency}
                  onChange={(e) => setPrefs({ ...prefs, currency: e.target.value })}
                  className="w-full glass-input"
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Number Formatting</label>
                <select
                  value={prefs.numberFormat}
                  onChange={(e) => setPrefs({ ...prefs, numberFormat: e.target.value })}
                  className="w-full glass-input"
                >
                  <option value="indian">Indian (1,00,000)</option>
                  <option value="international">International (100,000)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Default Payment Method</label>
                <select
                  value={prefs.defaultPaymentMethod}
                  onChange={(e) => setPrefs({ ...prefs, defaultPaymentMethod: e.target.value })}
                  className="w-full glass-input"
                >
                  <option value="upi">UPI</option>
                  <option value="debit_card">Debit Card</option>
                  <option value="credit_card">Credit Card</option>
                  <option value="cash">Cash</option>
                  <option value="netbanking">Bank Transfer</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="col-span-2 sm:col-span-2">
                <label className="block text-xs text-zinc-400 mb-1">Monthly Savings Goal</label>
                <input
                  type="number"
                  min={0}
                  step="100"
                  value={prefs.monthlySavingsGoal}
                  onChange={(e) => setPrefs({ ...prefs, monthlySavingsGoal: e.target.value })}
                  className="w-full glass-input tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Payday Day</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={prefs.paydayDay}
                  onChange={(e) => setPrefs({ ...prefs, paydayDay: e.target.value })}
                  className="w-full glass-input tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Tax Slab (%)</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={prefs.taxBracketPercent}
                  onChange={(e) => setPrefs({ ...prefs, taxBracketPercent: e.target.value })}
                  className="w-full glass-input tabular-nums"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs btn-primary"
              >
                {saving ? 'Saving...' : 'Save & Continue'}
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        {/* Step 2: Tour & Sample Data Option */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TOUR_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-start gap-3"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-white">{item.title}</p>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-xl bg-white/[0.04] border border-white/[0.1] cursor-pointer">
              <input
                type="checkbox"
                checked={loadSample}
                onChange={(e) => setLoadSample(e.target.checked)}
                className="mt-0.5 rounded border-white/20 bg-white/10"
              />
              <div>
                <p className="text-xs font-semibold text-white">
                  Load Sample Data (March 2026 – February 2027)
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Populates realistic accounts, cards, 12 months of spends, spending plans, and
                  investments so you can explore every feature immediately. You can reset anytime.
                </p>
              </div>
            </label>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs btn-glass"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={handleFinishTour}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs btn-primary"
              >
                <Check className="w-3.5 h-3.5" />
                {saving
                  ? 'Setting Up...'
                  : loadSample
                  ? 'Load Sample Data & Finish'
                  : 'Finish Setup'}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Acknowledgment + Reset Link */}
        {step === 3 && (
          <div className="space-y-5 py-2">
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">
                  {sampleLoaded
                    ? 'Sample Data Loaded & Preferences Applied'
                    : 'Preferences Saved'}
                </p>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {sampleLoaded
                    ? 'Your workspace is now populated with sample accounts, cards, March 2026 – February 2027 transactions, spending plans, and stock holdings so you can test everything right away.'
                    : 'Your currency, number format, and savings goal preferences are active.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Link
                href="/settings?reset=1"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white underline underline-offset-4"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Want to clear sample data? Reset All Data
              </Link>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs btn-primary"
              >
                Open Overview
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
