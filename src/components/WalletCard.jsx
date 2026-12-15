'use client';

import {
  Banknote,
  Landmark,
  FileWarning,
  Wifi,
  Trash2,
  PlusCircle,
  MinusCircle,
  ArrowUpRight,
} from 'lucide-react';
import { formatINR } from '@/utils/format';

const CARD_THEMES = {
  obsidian: {
    bg: 'bg-gradient-to-br from-zinc-900 via-black to-zinc-950',
    glow: 'from-white/[0.14] via-transparent to-white/[0.04]',
    border: 'border-white/20',
    text: 'text-white',
    sub: 'text-zinc-400',
  },
  titanium: {
    bg: 'bg-gradient-to-br from-zinc-200 via-zinc-300 to-zinc-400',
    glow: 'from-white/70 via-transparent to-black/10',
    border: 'border-white/60',
    text: 'text-zinc-950',
    sub: 'text-zinc-700',
  },
  midnight: {
    bg: 'bg-gradient-to-br from-slate-900 via-zinc-950 to-slate-950',
    glow: 'from-sky-400/15 via-transparent to-indigo-400/10',
    border: 'border-white/20',
    text: 'text-white',
    sub: 'text-slate-400',
  },
  emerald: {
    bg: 'bg-gradient-to-br from-zinc-950 via-emerald-950/70 to-black',
    glow: 'from-emerald-400/20 via-transparent to-white/5',
    border: 'border-emerald-400/25',
    text: 'text-white',
    sub: 'text-zinc-400',
  },
};

function EmvChip({ light = false }) {
  return (
    <div
      className={`w-10 h-7 rounded-md border flex items-center justify-center relative overflow-hidden ${
        light
          ? 'bg-gradient-to-br from-amber-200 via-amber-300 to-yellow-500 border-amber-600/40'
          : 'bg-gradient-to-br from-zinc-200 via-zinc-400 to-zinc-500 border-white/30'
      }`}
    >
      <div className="w-full h-[1px] bg-black/25 absolute top-1/2 -translate-y-1/2" />
      <div className="h-full w-[1px] bg-black/25 absolute left-1/3" />
      <div className="h-full w-[1px] bg-black/25 absolute right-1/3" />
      <div className="w-3.5 h-3.5 rounded-sm border border-black/25" />
    </div>
  );
}

function NetworkMark({ network = 'VISA', isLightCard = false }) {
  const n = (network || 'VISA').toUpperCase();
  const labels = {
    VISA: 'Visa',
    RUPAY: 'RuPay',
    AMEX: 'Amex',
  };
  if (n === 'MASTERCARD') {
    return (
      <div className="flex items-center">
        <span className="w-5 h-5 rounded-full bg-rose-500/90 inline-block" />
        <span className="w-5 h-5 rounded-full bg-amber-400/90 -ml-2 inline-block mix-blend-screen" />
      </div>
    );
  }
  return (
    <span
      className={`text-xs font-semibold tracking-wide px-2 py-0.5 rounded border ${
        isLightCard
          ? 'border-black/20 text-zinc-900 bg-black/5'
          : 'border-white/20 text-white bg-white/[0.06]'
      }`}
    >
      {labels[n] || n}
    </span>
  );
}

export function PhysicalCardVisual({ account, compact = false }) {
  const theme = CARD_THEMES[account.cardTheme] || CARD_THEMES.obsidian;
  const isLight = account.cardTheme === 'titanium';
  const isCredit = account.type === 'credit_card';
  const last4 = account.last4 || '••••';

  const utilization =
    isCredit && account.creditLimitPaise > 0
      ? Math.min(100, Math.round((account.balancePaise / account.creditLimitPaise) * 100))
      : 0;

  return (
    <div
      className={`relative rounded-2xl border ${theme.bg} ${theme.border} ${
        compact ? 'p-4' : 'p-5'
      } aspect-[1.586/1] flex flex-col justify-between overflow-hidden shadow-[0_22px_50px_rgba(0,0,0,0.75)] transition-transform duration-200 hover:-translate-y-0.5`}
    >
      {/* Glass Specular Sheen */}
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-tr ${theme.glow}`} />
      <div
        className="pointer-events-none absolute -top-24 -right-16 w-48 h-48 rounded-full bg-white/[0.08] blur-2xl"
      />

      {/* Top Row: Bank + Type + Network */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div>
          <p className={`text-[11px] font-medium ${theme.sub}`}>
            {account.institution || (isCredit ? 'Credit Card' : 'Debit Card')}
          </p>
          <p className={`text-sm font-bold truncate max-w-[175px] ${theme.text}`}>
            {account.name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
              isLight
                ? 'border-black/15 bg-black/10 text-zinc-900'
                : 'border-white/15 bg-white/10 text-zinc-200'
            }`}
          >
            {isCredit ? 'Credit' : 'Debit'}
          </span>
          <NetworkMark network={account.cardNetwork || 'VISA'} isLightCard={isLight} />
        </div>
      </div>

      {/* Middle Row: EMV Chip + Contactless + Masked Digits */}
      <div className="relative z-10 flex items-center justify-between gap-2 my-1">
        <div className="flex items-center gap-2.5">
          <EmvChip light={isLight} />
          <Wifi className={`w-4 h-4 rotate-90 ${theme.sub}`} />
        </div>
        <p className={`font-mono text-xs sm:text-sm tracking-[0.2em] font-semibold ${theme.text}`}>
          •••• •••• •••• {last4}
        </p>
      </div>

      {/* Bottom Row: Balance / Limit */}
      <div className="relative z-10 space-y-1.5">
        <div className="flex items-end justify-between gap-2">
          <div>
            <p className={`text-[11px] ${theme.sub}`}>
              {isCredit ? 'Statement Due' : 'Available Balance'}
            </p>
            <p
              className={`text-lg sm:text-xl font-extrabold tracking-tight ${
                isCredit && account.balancePaise > 0
                  ? isLight
                    ? 'text-rose-700'
                    : 'text-rose-400'
                  : theme.text
              }`}
            >
              {formatINR(account.balancePaise)}
            </p>
          </div>
          {isCredit && account.dueDay && (
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                isLight
                  ? 'border-black/15 bg-black/10 text-zinc-900'
                  : 'border-white/15 bg-white/10 text-zinc-200'
              }`}
            >
              Due {account.dueDay}th
            </span>
          )}
        </div>

        {isCredit && account.creditLimitPaise > 0 && (
          <div>
            <div className={`flex justify-between text-[10px] mb-1 ${theme.sub}`}>
              <span>{utilization}% utilized</span>
              <span>Avail {formatINR(account.availableCreditPaise)}</span>
            </div>
            <div
              className={`h-1.5 rounded-full overflow-hidden ${
                isLight ? 'bg-black/15' : 'bg-white/15'
              }`}
            >
              <div
                className={`h-full rounded-full ${
                  utilization >= 75
                    ? 'bg-rose-500'
                    : utilization >= 50
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
                style={{ width: `${utilization}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function WalletCard({
  account,
  onPayBill,
  onCashAdjust,
  onDeactivate,
  compact = false,
}) {
  const isCard = account.type === 'credit_card' || account.type === 'debit_card';

  if (isCard) {
    return (
      <div className="space-y-2.5">
        <PhysicalCardVisual account={account} compact={compact} />
        {(onPayBill || onDeactivate) && (
          <div className="flex items-center justify-between px-1">
            {account.type === 'credit_card' && onPayBill ? (
              <button
                onClick={() => onPayBill(account)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-white hover:text-emerald-400 transition-colors"
              >
                Pay Card Bill <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="text-[11px] text-zinc-500">
                {account.institution || 'Linked Debit Card'}
              </span>
            )}
            {onDeactivate && (
              <button
                onClick={() => onDeactivate(account)}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
                title="Deactivate card"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  const isLoan = account.type === 'loan';
  const isCash = account.type === 'cash';

  return (
    <div className="p-5 glass-card-hover flex flex-col justify-between min-h-[210px] relative overflow-hidden">
      <div className="pointer-events-none absolute -top-14 -right-14 w-36 h-36 rounded-full bg-white/[0.04] blur-2xl" />
      <div>
        <div className="flex items-start justify-between gap-2 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/[0.08] border border-white/[0.14] flex items-center justify-center">
              {isCash ? (
                <Banknote className="w-4 h-4 text-white" />
              ) : isLoan ? (
                <FileWarning className="w-4 h-4 text-rose-400" />
              ) : (
                <Landmark className="w-4 h-4 text-white" />
              )}
            </div>
            <div>
              <h3 className="font-semibold text-white text-sm">{account.name}</h3>
              <p className="text-xs text-zinc-400">
                {account.institution || (isCash ? 'Physical Cash' : isLoan ? 'Loan / EMI' : 'Bank')}
                {account.last4 ? ` · •••• ${account.last4}` : ''}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/[0.08] text-zinc-200 border border-white/[0.12]">
            {isCash ? 'Cash' : isLoan ? 'Loan / EMI' : 'Bank'}
          </span>
        </div>

        <div className="mt-2">
          <p className="text-[11px] text-zinc-500">
            {isLoan ? 'Remaining Loan Principal' : isCash ? 'Cash in Hand' : 'Available Balance'}
          </p>
          <p
            className={`text-2xl font-bold mt-1 tracking-tight ${
              isLoan && account.balancePaise > 0 ? 'text-rose-400' : 'text-white'
            }`}
          >
            {formatINR(account.balancePaise)}
          </p>
        </div>

        {isLoan && (account.minimumDuePaise > 0 || account.dueDay || account.interestRate > 0) && (
          <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-zinc-400">
            {account.minimumDuePaise > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-white/[0.05] border border-white/[0.08] text-zinc-200">
                EMI: {formatINR(account.minimumDuePaise)}/mo
              </span>
            )}
            {account.dueDay && <span>Due {account.dueDay}th</span>}
            {account.interestRate > 0 && <span>· {account.interestRate}% APR</span>}
          </div>
        )}
      </div>

      <div className="mt-5 pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
        {isCash && onCashAdjust ? (
          <div className="flex items-center gap-2">
            <button
              onClick={() => onCashAdjust(account, 'add')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-medium hover:bg-emerald-500/25"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Add Cash
            </button>
            <button
              onClick={() => onCashAdjust(account, 'spend')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30 text-xs font-medium hover:bg-rose-500/25"
            >
              <MinusCircle className="w-3.5 h-3.5" />
              Spend
            </button>
          </div>
        ) : isLoan && onPayBill ? (
          <button
            onClick={() => onPayBill(account)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-white hover:text-emerald-400"
          >
            Pay Loan EMI <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span className="text-[11px] text-zinc-500 truncate">
            {account.notes || 'Active account'}
          </span>
        )}

        {onDeactivate && (
          <button
            onClick={() => onDeactivate(account)}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
            title="Deactivate account"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
