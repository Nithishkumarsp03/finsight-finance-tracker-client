'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  MessageSquareText,
  Mail,
  FileSpreadsheet,
  History,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
  KeyRound,
  Lock,
  Sparkles,
  Upload,
  Check,
  Trash2,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { CategoryIconBox, CategoryPill } from '@/components/CategoryBadge';
import api, { getApiError } from '@/services/api';
import { formatDate, formatDateTime, formatINR } from '@/utils/format';

export default function ImportsPage() {
  const [tab, setTab] = useState('gmail');
  const [accounts, setAccounts] = useState([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Gmail IMAP / OAuth state
  const [gmailStatus, setGmailStatus] = useState(null);
  const [gmailEmail, setGmailEmail] = useState('');
  const [gmailAppPassword, setGmailAppPassword] = useState('');
  const [connectingImap, setConnectingImap] = useState(false);
  const [gmailPreviews, setGmailPreviews] = useState([]);
  const [syncingGmail, setSyncingGmail] = useState(false);

  // Bulk SMS state
  const [smsText, setSmsText] = useState(
    'Rs. 2,499.00 debited from A/c XX1234 on 14-12-2026 at AMAZON.\nINR 480.00 spent on Debit Card XX1092 at UBER INDIA on 14-12-2026.\nINR 45,000.00 credited to A/c XX4321 on 14-12-2026 for Salary.'
  );
  const [smsBatchResults, setSmsBatchResults] = useState([]);

  // Sample Email parser state
  const [emailText, setEmailText] = useState('');
  const [emailPreview, setEmailPreview] = useState(null);

  // CSV state
  const [csvText, setCsvText] = useState('');
  const [csvFileName, setCsvFileName] = useState('statement.csv');
  const [csvPreviewData, setCsvPreviewData] = useState(null);

  // History
  const [history, setHistory] = useState([]);

  const loadBasics = useCallback(async () => {
    try {
      const [accRes, gmailRes, histRes] = await Promise.all([
        api.get('/accounts'),
        api.get('/imports/gmail/status'),
        api.get('/imports'),
      ]);
      const accs = accRes.data.data.accounts || [];
      setAccounts(accs);
      if (accs.length > 0 && !selectedAccountId) {
        const bank = accs.find((a) => a.type === 'bank') || accs[0];
        setSelectedAccountId(bank.id);
      }
      setGmailStatus(gmailRes.data.data);
      setHistory(histRes.data.data.imports || []);
    } catch (err) {
      setError(getApiError(err, 'Failed to load import settings'));
    }
  }, [selectedAccountId]);

  useEffect(() => {
    loadBasics();
  }, [loadBasics]);

  // --- Real Gmail IMAP Read-Only Connection ---
  const handleConnectImap = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setConnectingImap(true);
    try {
      const res = await api.post('/imports/gmail/imap-connect', {
        emailAddress: gmailEmail,
        appPassword: gmailAppPassword,
        defaultAccountId: selectedAccountId,
      });
      setGmailStatus(res.data.data);
      setGmailAppPassword('');
      setNotice(
        `Connected ${res.data.data.emailAddress} via Read-Only Gmail IMAP! Click "Sync Inbox Now" to fetch incoming transaction alerts.`
      );
    } catch (err) {
      setError(getApiError(err, 'Gmail IMAP connection failed'));
    } finally {
      setConnectingImap(false);
    }
  };

  const handleConnectGoogleOAuth = async () => {
    setError('');
    try {
      const res = await api.get('/imports/gmail/auth-url');
      window.location.href = res.data.data.authUrl;
    } catch (err) {
      setError(
        getApiError(
          err,
          'Google OAuth is not configured on this server. Connect immediately with Gmail Read-Only IMAP (App Password) below.'
        )
      );
    }
  };

  const handleConnectDemoMailbox = async () => {
    setError('');
    try {
      const res = await api.post('/imports/gmail/demo-connect', {
        emailAddress: 'sample.alerts@gmail.com',
        defaultAccountId: selectedAccountId,
      });
      setGmailStatus(res.data.data);
      setNotice('Sample test mailbox connected. Click "Sync Inbox Now" to preview sample alerts.');
    } catch (err) {
      setError(getApiError(err, 'Failed to connect sample mailbox'));
    }
  };

  const handleSyncGmail = async (autoImport = false) => {
    setError('');
    setNotice('');
    setSyncingGmail(true);
    try {
      const res = await api.post('/imports/gmail/sync', {
        autoImport,
        accountId: selectedAccountId,
      });
      setGmailStatus(res.data.data.connection);
      setGmailPreviews(res.data.data.previews || []);
      if (autoImport) {
        setNotice(
          `Synced ${res.data.data.emailsScanned} emails: ${res.data.data.importedCount} imported, ${res.data.data.duplicateCount} duplicates skipped.`
        );
        loadBasics();
      } else {
        setNotice(
          `Scanned ${res.data.data.emailsScanned} emails from ${res.data.data.connection.emailAddress}.`
        );
      }
    } catch (err) {
      setError(getApiError(err, 'Gmail sync failed'));
    } finally {
      setSyncingGmail(false);
    }
  };

  const handleImportGmailSelected = async () => {
    const validItems = gmailPreviews
      .filter((p) => p.valid && !p.isDuplicate && !p.imported)
      .map((p) => ({
        ...p.parsed,
        accountId: p.suggestedAccountId || selectedAccountId,
      }));
    if (validItems.length === 0) return;

    try {
      const res = await api.post('/imports/gmail/import-selected', {
        items: validItems,
        accountId: selectedAccountId,
      });
      setNotice(`Imported ${res.data.data.importedCount} email transactions!`);
      handleSyncGmail(false);
      loadBasics();
    } catch (err) {
      setError(getApiError(err, 'Failed to import selected emails'));
    }
  };

  const handleDisconnectGmail = async () => {
    try {
      const res = await api.delete('/imports/gmail');
      setGmailStatus(res.data.data);
      setGmailPreviews([]);
      setNotice('Gmail disconnected.');
    } catch (err) {
      setError(getApiError(err, 'Failed to disconnect'));
    }
  };

  // --- Bulk SMS Handlers ---
  const handleParseSmsBatch = async (save = false) => {
    setError('');
    setNotice('');
    const messages = smsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (messages.length === 0) {
      setError('Paste at least one bank SMS message line.');
      return;
    }
    try {
      const res = await api.post('/imports/parse-sms-batch', {
        messages,
        accountId: selectedAccountId,
        save,
      });
      setSmsBatchResults(res.data.data.items || []);
      if (save) {
        setNotice(
          `Logged ${res.data.data.importedCount} SMS transaction(s), ${res.data.data.duplicateCount} duplicate(s) skipped.`
        );
        loadBasics();
      }
    } catch (err) {
      setError(getApiError(err, 'Could not parse SMS messages'));
    }
  };

  // --- Sample Email Handlers ---
  const handlePreviewSampleEmail = async () => {
    setError('');
    setNotice('');
    try {
      const res = await api.post('/imports/sample-email', {
        text: emailText,
        accountId: selectedAccountId,
        save: false,
      });
      setEmailPreview(res.data.data);
    } catch (err) {
      setEmailPreview(null);
      setError(getApiError(err, 'Could not parse email text'));
    }
  };

  const handleSaveSampleEmail = async () => {
    setError('');
    try {
      await api.post('/imports/sample-email', {
        text: emailText,
        accountId: selectedAccountId,
        save: true,
      });
      setNotice('Email transaction logged!');
      setEmailPreview(null);
      setEmailText('');
      loadBasics();
    } catch (err) {
      setError(getApiError(err, 'Failed to import email'));
    }
  };

  // --- CSV Handlers ---
  const handleCsvFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file);
  };

  const handlePreviewCsv = async () => {
    setError('');
    setNotice('');
    try {
      const res = await api.post('/imports/csv/preview', {
        csvText,
        accountId: selectedAccountId,
      });
      setCsvPreviewData(res.data.data);
    } catch (err) {
      setError(getApiError(err, 'CSV preview failed'));
    }
  };

  const handleConfirmCsv = async () => {
    if (!csvPreviewData) return;
    const records = csvPreviewData.rows
      .filter((r) => r.valid && !r.isDuplicate)
      .map((r) => r.parsed);
    if (records.length === 0) {
      setError('No new non-duplicate rows to import.');
      return;
    }

    try {
      const res = await api.post('/imports/csv/confirm', {
        accountId: selectedAccountId,
        fileName: csvFileName,
        records,
      });
      setNotice(
        `CSV imported: ${res.data.data.importedCount} saved, ${res.data.data.duplicateCount} duplicates skipped.`
      );
      setCsvPreviewData(null);
      loadBasics();
    } catch (err) {
      setError(getApiError(err, 'CSV import confirmation failed'));
    }
  };

  const validGmailNewCount = gmailPreviews.filter(
    (p) => p.valid && !p.isDuplicate && !p.imported
  ).length;

  return (
    <AppShell title="Auto-Sync" onQuickLogged={loadBasics}>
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

      {/* Target Account selector + Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'gmail', label: 'Gmail Inbox Sync', icon: Mail },
            { id: 'sms', label: 'Bank SMS Parser', icon: MessageSquareText },
            { id: 'csv', label: 'CSV Statement', icon: FileSpreadsheet },
            { id: 'history', label: 'Import History', icon: History },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  tab === t.id ? 'bg-white text-black' : 'btn-glass text-zinc-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-400">Fallback Account:</span>
          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            className="glass-input py-2 text-xs"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.type.replace('_', ' ')})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Gmail Real Integration Tab */}
      {tab === 'gmail' && (
        <div className="space-y-6">
          {/* Status Banner */}
          <div className="p-5 glass-card flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">Gmail Read-Only Connection</h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                      !gmailStatus || gmailStatus.status === 'disconnected'
                        ? 'bg-zinc-800 text-zinc-400 border-zinc-700'
                        : gmailStatus.status === 'demo_connected'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    }`}
                  >
                    {gmailStatus?.status === 'imap_connected'
                      ? 'Live Gmail IMAP (Read-Only)'
                      : gmailStatus?.status === 'connected'
                      ? 'Live Gmail OAuth (Read-Only)'
                      : gmailStatus?.status === 'demo_connected'
                      ? 'Sample Test Mailbox'
                      : 'Not Connected'}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  {gmailStatus?.emailAddress
                    ? `Connected mailbox: ${gmailStatus.emailAddress}`
                    : 'Connect your real Gmail inbox to read incoming bank, UPI, card, and loan EMI emails.'}
                </p>
                {gmailStatus?.lastSyncSummary && (
                  <p className="text-xs text-emerald-400 mt-1">{gmailStatus.lastSyncSummary}</p>
                )}
              </div>
            </div>

            {gmailStatus && gmailStatus.status !== 'disconnected' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleSyncGmail(false)}
                  disabled={syncingGmail}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-primary"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingGmail ? 'animate-spin' : ''}`} />
                  {syncingGmail ? 'Reading Gmail...' : 'Sync Inbox Now'}
                </button>
                <button
                  onClick={() => handleSyncGmail(true)}
                  disabled={syncingGmail}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs btn-glass"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  Sync &amp; Auto-Log
                </button>
                <button
                  onClick={handleDisconnectGmail}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Disconnect
                </button>
              </div>
            )}
          </div>

          {/* Connection Methods when disconnected */}
          {(!gmailStatus || gmailStatus.status === 'disconnected') && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Method 1: Live Gmail Read-Only IMAP (Works Immediately with Gmail + App Password) */}
              <form onSubmit={handleConnectImap} className="p-6 glass-card space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
                      <Mail className="w-4 h-4 text-sky-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Connect Live Gmail (Read-Only IMAP)
                      </h3>
                      <p className="text-[11px] text-zinc-400">
                        Connects to imap.gmail.com:993 in readOnly mode
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                    Works Immediately
                  </span>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                    <Mail className="w-3.5 h-3.5 text-sky-400" />
                    Gmail Address
                  </label>
                  <input
                    type="email"
                    required
                    value={gmailEmail}
                    onChange={(e) => setGmailEmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="w-full glass-input"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-400 mb-1">
                    <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                    Google App Password (16 characters)
                  </label>
                  <input
                    type="password"
                    required
                    value={gmailAppPassword}
                    onChange={(e) => setGmailAppPassword(e.target.value)}
                    placeholder="abcd efgh ijkl mnop"
                    className="w-full glass-input font-mono"
                  />
                  <p className="text-[11px] text-zinc-500 mt-1.5 leading-relaxed">
                    Google Account → Security → 2-Step Verification → App passwords → create one
                    for &quot;FinSight&quot;. Encrypted at rest with AES-256-GCM; never uses your
                    regular Gmail password.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={connectingImap}
                  className="w-full py-2.5 text-xs btn-primary inline-flex items-center justify-center gap-2"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {connectingImap ? 'Verifying with Gmail...' : 'Verify & Connect Real Gmail'}
                </button>
              </form>

              {/* Method 2: Google OAuth 2.0 + Sample fallback */}
              <div className="p-6 glass-card flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4 text-violet-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Google OAuth 2.0 (`gmail.readonly`)
                      </h3>
                      <p className="text-[11px] text-zinc-400">
                        {gmailStatus?.oauthConfigured
                          ? 'Google OAuth credentials detected — ready to authorize'
                          : 'Set GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET in server/.env'}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Authorize FinSight via Google&apos;s official OAuth consent screen using strict
                    read-only scope (`gmail.readonly`) to search and import bank/card/UPI alerts.
                  </p>
                  <button
                    onClick={handleConnectGoogleOAuth}
                    className="w-full py-2.5 text-xs btn-glass inline-flex items-center justify-center gap-2"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Authorize via Google OAuth
                  </button>
                </div>

                <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3">
                  <span className="text-xs text-zinc-500">
                    Just testing without a mailbox?
                  </span>
                  <button
                    onClick={handleConnectDemoMailbox}
                    className="text-xs text-zinc-300 hover:text-white underline"
                  >
                    Try Sample Bank Inbox
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Synced Email Results */}
          {gmailPreviews.length > 0 && (
            <div className="p-5 glass-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">
                  Incoming Emails Scanned ({gmailPreviews.length})
                </h3>
                {validGmailNewCount > 0 && (
                  <button
                    onClick={handleImportGmailSelected}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-primary"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Import {validGmailNewCount} New Transaction{validGmailNewCount > 1 ? 's' : ''}
                  </button>
                )}
              </div>
              <div className="space-y-2.5">
                {gmailPreviews.map((item) => (
                  <div
                    key={item.emailId}
                    className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      {item.valid && <CategoryIconBox category={item.parsed.category} size="sm" />}
                      <div>
                        <p className="text-sm font-medium text-white">{item.subject}</p>
                        <p className="text-xs text-zinc-400">
                          From: {item.from} · {formatDate(item.receivedAt)}
                        </p>
                        {item.valid && (
                          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300 mt-1.5">
                            <span>{item.parsed.merchant}</span>
                            <CategoryPill category={item.parsed.category} />
                            {item.suggestedAccountName && (
                              <span className="text-zinc-400">→ {item.suggestedAccountName}</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      {item.valid ? (
                        <>
                          <p
                            className={`text-sm font-bold ${
                              item.parsed.type === 'income' ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {item.parsed.type === 'income' ? '+' : '-'}
                            {formatINR(item.parsed.amountPaise)}
                          </p>
                          <span
                            className={`text-[11px] font-semibold ${
                              item.imported
                                ? 'text-emerald-400'
                                : item.isDuplicate
                                ? 'text-amber-400'
                                : 'text-zinc-300'
                            }`}
                          >
                            {item.imported
                              ? 'Imported'
                              : item.isDuplicate
                              ? 'Already Imported'
                              : 'Ready'}
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-zinc-500">Not a bank txn ({item.error})</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Paste single bank email */}
          <div className="p-5 glass-card space-y-3">
            <h3 className="text-sm font-semibold text-white">Paste Single Email Alert</h3>
            <textarea
              rows={3}
              value={emailText}
              onChange={(e) => setEmailText(e.target.value)}
              placeholder="Paste any bank / card email alert text here to extract and log..."
              className="w-full glass-input"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handlePreviewSampleEmail}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-glass"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                Extract &amp; Preview
              </button>
              {emailPreview?.parsed && !emailPreview.isDuplicate && (
                <button
                  onClick={handleSaveSampleEmail}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-primary"
                >
                  <Check className="w-3.5 h-3.5" />
                  Log {formatINR(emailPreview.parsed.amountPaise)} ({emailPreview.parsed.merchant})
                </button>
              )}
              {emailPreview?.isDuplicate && (
                <span className="text-xs text-amber-400 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Duplicate already logged.
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bulk SMS Tab */}
      {tab === 'sms' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 glass-card space-y-4">
            <h2 className="text-sm font-semibold text-white">
              Paste One or Multiple Bank / Card / UPI SMS Lines
            </h2>
            <p className="text-xs text-zinc-400">
              One bank SMS per line — automatically detects amount, debit/credit, merchant,
              category, and matching card/account XX1234.
            </p>
            <textarea
              rows={7}
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              placeholder="Paste one SMS per line..."
              className="w-full glass-input font-mono text-xs"
            />
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleParseSmsBatch(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-glass"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                Preview Parsed Messages
              </button>
              <button
                onClick={() => handleParseSmsBatch(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs btn-primary"
              >
                <Check className="w-3.5 h-3.5" />
                Parse &amp; Auto-Log All
              </button>
            </div>
          </div>

          <div className="p-5 glass-card">
            <h2 className="text-sm font-semibold text-white mb-4">
              Parsed SMS Preview ({smsBatchResults.length})
            </h2>
            {smsBatchResults.length === 0 ? (
              <p className="text-sm text-zinc-500 py-12 text-center">
                Click &quot;Preview Parsed Messages&quot; to inspect extracted transactions.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {smsBatchResults.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      {item.valid && <CategoryIconBox category={item.parsed.category} size="sm" />}
                      <div>
                        {item.valid ? (
                          <>
                            <p className="text-sm font-medium text-white">
                              {item.parsed.merchant}{' '}
                              <span className="text-xs text-zinc-400">
                                ({item.parsed.category})
                              </span>
                            </p>
                            <p className="text-[11px] text-zinc-400">
                              {item.suggestedAccountName || 'Default Account'} ·{' '}
                              {formatDate(item.parsed.occurredAt)}
                            </p>
                          </>
                        ) : (
                          <p className="text-xs text-rose-400">{item.error}</p>
                        )}
                      </div>
                    </div>
                    {item.valid && (
                      <div className="text-right">
                        <p
                          className={`text-sm font-bold ${
                            item.parsed.type === 'income' ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {item.parsed.type === 'income' ? '+' : '-'}
                          {formatINR(item.parsed.amountPaise)}
                        </p>
                        <span
                          className={`text-[11px] font-semibold ${
                            item.imported
                              ? 'text-emerald-400'
                              : item.isDuplicate
                              ? 'text-amber-400'
                              : 'text-zinc-300'
                          }`}
                        >
                          {item.imported
                            ? 'Logged'
                            : item.isDuplicate
                            ? 'Duplicate'
                            : 'Ready'}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CSV Tab */}
      {tab === 'csv' && (
        <div className="space-y-5">
          <div className="p-5 glass-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Upload className="w-4 h-4 text-sky-400" />
                Upload or Paste Bank CSV
              </h2>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFile}
                className="text-xs text-zinc-300"
              />
            </div>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={`Date,Description,Amount,Type\n2026-12-01,Uber Ride,450.00,Debit\n2026-12-02,House Rent,18500.00,Debit`}
              className="w-full glass-input font-mono text-xs"
            />
            <div className="flex flex-wrap gap-2">
              <button onClick={handlePreviewCsv} className="px-4 py-2 text-xs btn-primary">
                Preview &amp; Deduplicate CSV
              </button>
              <button
                onClick={() =>
                  setCsvText(
                    'Date,Description,Amount,Type\n2026-12-05,Uber Airport Ride,680.00,Debit\n2026-12-06,House Rent Dec,18500.00,Debit\n2026-12-07,Freelance Payout,25000.00,Credit'
                  )
                }
                className="px-3 py-2 text-xs btn-glass"
              >
                Load Sample CSV
              </button>
            </div>
          </div>

          {csvPreviewData && (
            <div className="p-5 glass-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-zinc-300">
                  Total: {csvPreviewData.totalRows} · Ready:{' '}
                  <span className="text-emerald-400 font-bold">{csvPreviewData.validCount}</span> ·
                  Duplicates:{' '}
                  <span className="text-amber-400 font-bold">{csvPreviewData.duplicateCount}</span> ·
                  Invalid: <span className="text-rose-400">{csvPreviewData.invalidCount}</span>
                </div>
                <button onClick={handleConfirmCsv} className="px-4 py-2 text-xs btn-primary">
                  Confirm Import ({csvPreviewData.validCount})
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-zinc-400 border-b border-white/[0.08]">
                    <tr>
                      <th className="py-2 pr-3">Row</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3">Merchant</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {csvPreviewData.rows.map((r) => (
                      <tr key={r.rowIndex}>
                        <td className="py-2 pr-3 text-zinc-500">{r.rowIndex}</td>
                        <td className="py-2 pr-3">
                          {!r.valid ? (
                            <span className="text-rose-400">{r.error}</span>
                          ) : r.isDuplicate ? (
                            <span className="text-amber-400">Duplicate</span>
                          ) : (
                            <span className="text-emerald-400">Ready</span>
                          )}
                        </td>
                        <td className="py-2 pr-3 text-zinc-300">
                          {r.valid ? formatDate(r.parsed.occurredAt) : '—'}
                        </td>
                        <td className="py-2 pr-3 text-white">{r.valid ? r.parsed.merchant : '—'}</td>
                        <td className="py-2 pr-3 text-zinc-300">
                          {r.valid ? r.parsed.category : '—'}
                        </td>
                        <td className="py-2 text-right font-semibold text-white">
                          {r.valid ? formatINR(r.parsed.amountPaise) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* History Tab */}
      {tab === 'history' && (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/[0.03] border-b border-white/[0.08] text-xs text-zinc-400">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Imported</th>
                <th className="px-4 py-3">Duplicates</th>
                <th className="px-4 py-3">Invalid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                    No import batches recorded yet.
                  </td>
                </tr>
              ) : (
                history.map((h) => (
                  <tr key={h._id}>
                    <td className="px-4 py-3 text-xs text-zinc-400">
                      {formatDateTime(h.createdAt)}
                    </td>
                    <td className="px-4 py-3 capitalize text-xs font-semibold text-white">
                      {h.source} {h.fileName ? `(${h.fileName})` : ''}
                    </td>
                    <td className="px-4 py-3 text-emerald-400 font-semibold">{h.importedCount}</td>
                    <td className="px-4 py-3 text-amber-400">{h.duplicateCount}</td>
                    <td className="px-4 py-3 text-rose-400">{h.invalidCount}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
