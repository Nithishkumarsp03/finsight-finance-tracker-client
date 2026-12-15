'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Aperture,
  Wallet,
  TrendingUp,
  ShieldAlert,
  MailCheck,
  ArrowRight,
  CreditCard,
  Banknote,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace('/dashboard');
    }
  }, [loading, user, router]);

  return (
    <div className="min-h-screen text-zinc-100 flex flex-col">
      <header className="border-b border-white/[0.08] bg-black/50 backdrop-blur-2xl px-6 py-4 sticky top-0 z-20">
        <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white text-black flex items-center justify-center shadow-[0_0_24px_rgba(255,255,255,0.2)]">
              <Aperture className="w-5 h-5" />
            </div>
            <span className="font-bold text-lg tracking-tight text-white">FinSight</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-medium text-zinc-300 hover:text-white transition-colors"
            >
              Sign In
            </Link>
            <Link href="/register" className="px-4 py-2 text-sm btn-primary">
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-16 flex flex-col justify-center">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-medium bg-white/[0.06] text-zinc-200 border border-white/[0.15] backdrop-blur-xl mb-6">
            Monochrome Obsidian Finance &amp; Portfolio Intelligence
          </span>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-[1.08] mb-5">
            Track every rupee. Understand every investment. Question every anomaly.
          </h1>
          <p className="text-base sm:text-lg text-zinc-400 mb-8 leading-relaxed">
            Control cash-in-hand, bank accounts, credit &amp; debit cards, loan dues, rent, and
            transport alongside your stock, mutual fund &amp; ETF portfolio with LTP tracking,
            automated SMS/CSV/read-only email parsing, and Watchtower alerts.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-6 py-3 text-sm btn-primary"
            >
              Open Standalone Workspace
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/login" className="inline-flex items-center gap-2 px-6 py-3 text-sm btn-glass">
              Sign In
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-16">
          {[
            {
              icon: Banknote,
              title: 'Cash, Cards & Loan Dues',
              desc: 'Dedicated Cash Wallet, Debit/Credit cards with limits & due dates, Rent, Transport, and EMI trackers.',
            },
            {
              icon: MailCheck,
              title: 'Read-Only Email, SMS & CSV',
              desc: 'Paste bank SMS alerts, connect read-only Gmail, or upload CSV statements with automatic deduplication.',
            },
            {
              icon: TrendingUp,
              title: 'Investments & LTP Tracking',
              desc: 'Track Stocks, Mutual Funds & ETFs by quantity, weighted average cost, LTP updates, and P/L.',
            },
            {
              icon: ShieldAlert,
              title: 'Spend & Duplicate Alerts',
              desc: 'Flags duplicate charges, bill jumps, and spends over your limit so you can dismiss or flag them fast.',
            },
            {
              icon: CreditCard,
              title: 'Budgets & Monthly Cash Flow',
              desc: 'Category budgets, recurring due payments, and monochrome glass visualizations.',
            },
            {
              icon: Wallet,
              title: 'Precision Paise Ledger',
              desc: 'Integer paise accounting ensures zero floating-point drift across every rupee tracked.',
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="p-5 glass-card-hover">
                <div className="w-10 h-10 rounded-xl bg-white/[0.08] border border-white/[0.15] flex items-center justify-center mb-3.5">
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-semibold text-white mb-1.5">{f.title}</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
