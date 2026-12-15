'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Sparkles,
  User,
  Lock,
  Download,
  FileSpreadsheet,
  FileJson,
  Mail,
  SlidersHorizontal,
  Trash2,
  AlertTriangle,
  Check,
  X,
  Globe2,
  Coins,
  Calendar,
  Percent,
  Target,
  CreditCard,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import api, { getApiError } from '@/services/api';
import {
  COUNTRY_OPTIONS,
  CURRENCY_OPTIONS,
  setDisplayPrefs,
  toPaiseInput,
  toRupeesNumber,
} from '@/utils/format';

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Profile & Password
  const [displayName, setDisplayName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Gmail & Sync preferences
  const [accounts, setAccounts] = useState([]);
  const [gmailStatus, setGmailStatus] = useState(null);
  const [defaultAccId, setDefaultAccId] = useState('');
  const [autoImport, setAutoImport] = useState(false);

  // Spend Alert thresholds
  const [highAmount, setHighAmount] = useState('10000');
  const [windowMins, setWindowMins] = useState('60');
  const [maxCount, setMaxCount] = useState('5');
  const [variancePct, setVariancePct] = useState('25');

  // Country, Currency & Money Terms
  const [moneyPrefs, setMoneyPrefs] = useState({
    country: 'IN',
    currency: 'INR',
    numberFormat: 'indian',
    paydayDay: '1',
    fiscalYearStart: 'april',
    monthlySavingsGoal: '20000',
    taxBracketPercent: '20',
    defaultPaymentMethod: 'upi',
  });

  // Workspace Reset confirmation modal
  const [confirmReset, setConfirmReset] = useState(false);
  const [downloading, setDownloading] = useState('');

  const loadSettingsData = useCallback(async () => {
    try {
      const [accRes, gmailRes] = await Promise.all([
        api.get('/accounts'),
        api.get('/imports/gmail/status'),
      ]);
      const accs = accRes.data.data.accounts || [];
      setAccounts(accs);
      const gs = gmailRes.data.data;
      setGmailStatus(gs);
      setDefaultAccId(gs?.defaultAccountId || accs[0]?.id || '');
      setAutoImport(Boolean(gs?.autoImportEnabled));
    } catch {
      // ignore initial load errors
    }
  }, []);

  useEffect(() => {
    loadSettingsData();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('reset') === '1') {
        setConfirmReset(true);
      }
    }
  }, [loadSettingsData]);

  useEffect(() => {
    if (user) {
      setDisplayName(user.name || '');
      if (user.watchtowerConfig) {
        setHighAmount(String(toRupeesNumber(user.watchtowerConfig.highAmountThresholdPaise)));
        setWindowMins(String(user.watchtowerConfig.highFrequencyWindowMinutes));
        setMaxCount(String(user.watchtowerConfig.highFrequencyMaxCount));
        setVariancePct(String(user.watchtowerConfig.recurringVariancePercent));
      }
      if (user.financePreferences) {
        const fp = user.financePreferences;
        setMoneyPrefs({
          country: fp.country || 'IN',
          currency: fp.currency || 'INR',
          numberFormat: fp.numberFormat || 'indian',
          paydayDay: String(fp.paydayDay || 1),
          fiscalYearStart: fp.fiscalYearStart || 'april',
          monthlySavingsGoal: String(toRupeesNumber(fp.monthlySavingsGoalPaise ?? 2000000)),
          taxBracketPercent: String(fp.taxBracketPercent ?? 20),
          defaultPaymentMethod: fp.defaultPaymentMethod || 'upi',
        });
      }
    }
  }, [user]);

  const handleSaveMoneyPrefs = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const payload = {
        country: moneyPrefs.country,
        currency: moneyPrefs.currency,
        numberFormat: moneyPrefs.numberFormat,
        paydayDay: Number(moneyPrefs.paydayDay) || 1,
        fiscalYearStart: moneyPrefs.fiscalYearStart,
        monthlySavingsGoalPaise: toPaiseInput(moneyPrefs.monthlySavingsGoal || '0'),
        taxBracketPercent: Number(moneyPrefs.taxBracketPercent) || 0,
        defaultPaymentMethod: moneyPrefs.defaultPaymentMethod,
      };
      await api.patch('/auth/preferences', payload);
      setDisplayPrefs(payload);
      await refreshUser();
      setNotice(
        `Saved regional & money settings (${moneyPrefs.country} · ${moneyPrefs.currency} · ${moneyPrefs.numberFormat}).`
      );
    } catch (err) {
      setError(getApiError(err, 'Failed to save money preferences'));
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.patch('/auth/profile', { name: displayName });
      await refreshUser();
      setNotice('Profile name updated.');
    } catch (err) {
      setError(getApiError(err, 'Failed to update profile'));
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.patch('/auth/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setNotice('Password changed successfully.');
    } catch (err) {
      setError(getApiError(err, 'Failed to change password'));
    }
  };

  const handleSaveEmailPrefs = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await api.patch('/imports/gmail/preferences', {
        defaultAccountId: defaultAccId || null,
        autoImportEnabled: autoImport,
      });
      setGmailStatus(res.data.data);
      setNotice('Email sync preferences saved.');
    } catch (err) {
      setError(getApiError(err, 'Connect Gmail first in Email & SMS Sync'));
    }
  };

  const handleSaveAlerts = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.patch('/auth/watchtower-config', {
        highAmountThresholdPaise: toPaiseInput(highAmount),
        highFrequencyWindowMinutes: Number(windowMins),
        highFrequencyMaxCount: Number(maxCount),
        recurringVariancePercent: Number(variancePct),
      });
      await refreshUser();
      setNotice('Spend alert thresholds updated.');
    } catch (err) {
      setError(getApiError(err, 'Failed to save alert settings'));
    }
  };

  const handleDownloadExport = async (endpoint, filename) => {
    setError('');
    setDownloading(filename);
    try {
      const res = await api.get(endpoint, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setNotice(`Downloaded ${filename}.`);
    } catch (err) {
      setError(getApiError(err, `Failed to export ${filename}`));
    } finally {
      setDownloading('');
    }
  };

  const handleSeedDemo = async () => {
    setError('');
    setNotice('');
    try {
      await api.post('/demo/seed');
      await loadSettingsData();
      setNotice('Sample accounts, transactions, loan dues, and holdings loaded!');
    } catch (err) {
      setError(getApiError(err, 'Failed to load demo data'));
    }
  };

  const handleResetWorkspace = async () => {
    setError('');
    setNotice('');
    try {
      await api.post('/exports/reset');
      setConfirmReset(false);
      await loadSettingsData();
      setNotice('Workspace cleared back to a fresh Cash Wallet.');
    } catch (err) {
      setError(getApiError(err, 'Failed to reset workspace'));
    }
  };

  return (
    <AppShell title="Settings">
      {error && (
        <div className="mb-4 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="mb-4 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 0. Country, Currency & Money Terms (Full Width Top Card) */}
        <form onSubmit={handleSaveMoneyPrefs} className="lg:col-span-2 p-6 glass-card space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                <Globe2 className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">
                  Currency, Country &amp; Money Preferences
                </h2>
                <p className="text-xs text-zinc-400">
                  Customize currency symbol, number grouping, payday cycle, fiscal year, and
                  savings target
                </p>
              </div>
            </div>
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-primary">
              <Check className="w-3.5 h-3.5" />
              Save Money Settings
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                <Globe2 className="w-3.5 h-3.5 text-sky-400" />
                Country / Region
              </label>
              <select
                value={moneyPrefs.country}
                onChange={(e) => {
                  const chosen = COUNTRY_OPTIONS.find((c) => c.code === e.target.value);
                  setMoneyPrefs((prev) => ({
                    ...prev,
                    country: e.target.value,
                    currency: chosen ? chosen.defaultCurrency : prev.currency,
                    numberFormat: chosen ? chosen.defaultFormat : prev.numberFormat,
                    fiscalYearStart: chosen ? chosen.defaultFy : prev.fiscalYearStart,
                  }));
                }}
                className="w-full glass-input"
              >
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                <Coins className="w-3.5 h-3.5 text-emerald-400" />
                Currency
              </label>
              <select
                value={moneyPrefs.currency}
                onChange={(e) => setMoneyPrefs({ ...moneyPrefs, currency: e.target.value })}
                className="w-full glass-input"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400" />
                Number Grouping
              </label>
              <select
                value={moneyPrefs.numberFormat}
                onChange={(e) => setMoneyPrefs({ ...moneyPrefs, numberFormat: e.target.value })}
                className="w-full glass-input"
              >
                <option value="indian">Indian (1,00,000.00)</option>
                <option value="international">International (100,000.00)</option>
              </select>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                <Calendar className="w-3.5 h-3.5 text-amber-400" />
                Payday / Cycle Start Day
              </label>
              <input
                type="number"
                min={1}
                max={31}
                value={moneyPrefs.paydayDay}
                onChange={(e) => setMoneyPrefs({ ...moneyPrefs, paydayDay: e.target.value })}
                className="w-full glass-input"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                Fiscal / Tax Year
              </label>
              <select
                value={moneyPrefs.fiscalYearStart}
                onChange={(e) => setMoneyPrefs({ ...moneyPrefs, fiscalYearStart: e.target.value })}
                className="w-full glass-input"
              >
                <option value="april">April – March (India / UK)</option>
                <option value="january">January – December (Global)</option>
              </select>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                <Target className="w-3.5 h-3.5 text-emerald-400" />
                Monthly Savings Goal
              </label>
              <input
                type="number"
                min={0}
                step="100"
                value={moneyPrefs.monthlySavingsGoal}
                onChange={(e) =>
                  setMoneyPrefs({ ...moneyPrefs, monthlySavingsGoal: e.target.value })
                }
                className="w-full glass-input"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                <Percent className="w-3.5 h-3.5 text-rose-400" />
                Income Tax Bracket (%)
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={moneyPrefs.taxBracketPercent}
                onChange={(e) =>
                  setMoneyPrefs({ ...moneyPrefs, taxBracketPercent: e.target.value })
                }
                className="w-full glass-input"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                <CreditCard className="w-3.5 h-3.5 text-sky-400" />
                Default Payment Mode
              </label>
              <select
                value={moneyPrefs.defaultPaymentMethod}
                onChange={(e) =>
                  setMoneyPrefs({ ...moneyPrefs, defaultPaymentMethod: e.target.value })
                }
                className="w-full glass-input"
              >
                <option value="upi">UPI</option>
                <option value="credit_card">Credit Card</option>
                <option value="debit_card">Debit Card</option>
                <option value="cash">Cash</option>
                <option value="netbanking">NetBanking</option>
              </select>
            </div>
          </div>
        </form>

        {/* 1. Profile & Security */}
        <div className="p-6 glass-card space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
              <User className="w-4 h-4 text-sky-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Profile &amp; Password</h2>
              <p className="text-xs text-zinc-400">{user?.email}</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-xs text-zinc-400 mb-1">Display Name</label>
              <input
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full glass-input"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs btn-primary shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              Update
            </button>
          </form>

          <form onSubmit={handleChangePassword} className="pt-4 border-t border-white/[0.08] space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              Change Password
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full glass-input"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 chars)"
                className="w-full glass-input"
              />
            </div>
            <button type="submit" className="px-4 py-2 text-xs btn-glass">
              Change Password
            </button>
          </form>
        </div>

        {/* 2. Export & Backup */}
        <div className="p-6 glass-card space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <Download className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Export &amp; Data Backup</h2>
              <p className="text-xs text-zinc-400">
                Download your ledger, portfolio, or full backup anytime
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={() =>
                handleDownloadExport('/exports/transactions.csv', 'finsight-transactions.csv')
              }
              disabled={Boolean(downloading)}
              className="w-full p-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-3 text-sm font-medium text-white">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                Export All Transactions (CSV)
              </span>
              <span className="text-xs text-zinc-400">
                {downloading === 'finsight-transactions.csv' ? 'Downloading...' : 'Excel / Tax'}
              </span>
            </button>

            <button
              onClick={() =>
                handleDownloadExport('/exports/portfolio.csv', 'finsight-portfolio.csv')
              }
              disabled={Boolean(downloading)}
              className="w-full p-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-3 text-sm font-medium text-white">
                <FileSpreadsheet className="w-4 h-4 text-sky-400" />
                Export Investment Portfolio &amp; LTP (CSV)
              </span>
              <span className="text-xs text-zinc-400">
                {downloading === 'finsight-portfolio.csv' ? 'Downloading...' : 'Holdings & P/L'}
              </span>
            </button>

            <button
              onClick={() => handleDownloadExport('/exports/backup.json', 'finsight-backup.json')}
              disabled={Boolean(downloading)}
              className="w-full p-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-3 text-sm font-medium text-white">
                <FileJson className="w-4 h-4 text-violet-400" />
                Download Full JSON Snapshot
              </span>
              <span className="text-xs text-zinc-400">
                {downloading === 'finsight-backup.json' ? 'Downloading...' : 'Complete Backup'}
              </span>
            </button>
          </div>
        </div>

        {/* 3. Gmail Auto-Sync Preferences */}
        <form onSubmit={handleSaveEmailPrefs} className="p-6 glass-card space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
                <Mail className="w-4 h-4 text-violet-400" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Email Sync Preferences</h2>
                <p className="text-xs text-zinc-400">
                  {gmailStatus?.status && gmailStatus.status !== 'disconnected'
                    ? `Connected: ${gmailStatus.emailAddress}`
                    : 'Not connected yet'}
                </p>
              </div>
            </div>
            <Link href="/imports" className="text-xs text-white hover:underline">
              Open Sync Hub →
            </Link>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Default Fallback Account (when email omits card/account digits)
            </label>
            <select
              value={defaultAccId}
              onChange={(e) => setDefaultAccId(e.target.value)}
              className="w-full glass-input"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.type.replace('_', ' ')})
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={autoImport}
              onChange={(e) => setAutoImport(e.target.checked)}
              className="rounded border-white/20 bg-white/10"
            />
            Auto-import matched transactions during Gmail sync without extra approval
          </label>

          <button type="submit" className="px-4 py-2 text-xs btn-primary">
            Save Sync Preferences
          </button>
        </form>

        {/* 4. Spend Alert Thresholds + Workspace Reset */}
        <div className="p-6 glass-card space-y-5">
          <form onSubmit={handleSaveAlerts} className="space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                <SlidersHorizontal className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Spend Alert Rules</h2>
                <p className="text-xs text-zinc-400">Tune when Spend Alerts ask for review</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Large Spend Limit (₹)</label>
                <input
                  type="number"
                  required
                  value={highAmount}
                  onChange={(e) => setHighAmount(e.target.value)}
                  className="w-full glass-input"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Bill Price Jump (%)</label>
                <input
                  type="number"
                  required
                  value={variancePct}
                  onChange={(e) => setVariancePct(e.target.value)}
                  className="w-full glass-input"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Burst Window (mins)</label>
                <input
                  type="number"
                  required
                  value={windowMins}
                  onChange={(e) => setWindowMins(e.target.value)}
                  className="w-full glass-input"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Burst Max Charges</label>
                <input
                  type="number"
                  required
                  value={maxCount}
                  onChange={(e) => setMaxCount(e.target.value)}
                  className="w-full glass-input"
                />
              </div>
            </div>
            <button type="submit" className="px-4 py-2 text-xs btn-primary">
              Save Alert Rules
            </button>
          </form>

          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSeedDemo}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs btn-glass"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                Load Sample Data
              </button>
              <Link
                href="/dashboard?tour=1"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs btn-glass"
              >
                Welcome Tour
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 text-xs font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Reset All Data
            </button>
          </div>
        </div>
      </div>

      {/* Confirm Reset Modal */}
      {confirmReset && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm glass-modal p-6">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
              </div>
              <h2 className="text-base font-bold text-white">Reset Workspace Data?</h2>
            </div>
            <p className="text-xs text-zinc-400 mb-5">
              This clears all accounts, transactions, dues, budgets, holdings, and alerts, leaving a
              fresh ₹0.00 Cash Wallet. Consider exporting a JSON backup first.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmReset(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-glass"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
              <button
                onClick={handleResetWorkspace}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Reset Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
