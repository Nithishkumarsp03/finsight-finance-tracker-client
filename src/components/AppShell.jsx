'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutGrid,
  Wallet,
  Receipt,
  FolderKanban,
  Mail,
  TrendingUp,
  Settings,
  LogOut,
  Menu,
  X,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import QuickLogModal from '@/components/QuickLogModal';
import BrandLogo from '@/components/BrandLogo';
import { ROUTE_METADATA, useDocumentMetadata } from '@/utils/metadata';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Overview', icon: LayoutGrid },
  { href: '/expenses', label: 'Expenses', icon: Receipt },
  { href: '/plans', label: 'Plans', icon: FolderKanban },
  { href: '/accounts', label: 'Accounts', icon: Wallet },
  { href: '/investments', label: 'Investments', icon: TrendingUp },
  { href: '/imports', label: 'Auto-Sync', icon: Mail },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export default function AppShell({
  children,
  title,
  subtitle,
  metaTitle,
  metaDescription,
  action,
  onQuickLogged,
  hideHeaderQuickLog = false,
}) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

  const routeKey = (pathname || '/dashboard').split('/')[1] || 'dashboard';
  const routeMeta = ROUTE_METADATA[routeKey];

  useDocumentMetadata({
    title: metaTitle || title || routeMeta?.title,
    description: metaDescription || subtitle || routeMeta?.description,
  });

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-zinc-400">
        <div className="h-6 w-6 rounded-full border-2 border-white border-t-transparent animate-spin" />
      </div>
    );
  }

  const isActive = (href) => pathname === href || pathname?.startsWith(`${href}/`);

  const NavLinks = () => (
    <nav className="flex-1 px-3 py-4 space-y-0.5">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              active
                ? 'bg-white text-black'
                : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen text-zinc-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-56 lg:flex-col border-r border-white/[0.07] bg-zinc-950/70 backdrop-blur-xl sticky top-0 h-screen">
        <div className="px-5 h-16 border-b border-white/[0.07] flex items-center">
          <BrandLogo size="md" />
        </div>

        <NavLinks />

        <div className="p-3 border-t border-white/[0.07] space-y-2">
          <div className="px-3 py-2">
            <p className="text-xs font-medium text-white truncate">{user.name}</p>
            <p className="text-[11px] text-zinc-500 truncate">{user.email}</p>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Menu (Auto-Sync, Settings & Account) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-zinc-950 border-r border-white/[0.09] flex flex-col z-10">
            <div className="px-5 h-14 border-b border-white/[0.07] flex items-center justify-between">
              <BrandLogo size="sm" />
              <button
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-lg text-zinc-400 hover:text-white"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <NavLinks />
            <div className="p-4 border-t border-white/[0.07] space-y-3">
              <div>
                <p className="text-xs font-medium text-white truncate">{user.name}</p>
                <p className="text-[11px] text-zinc-500 truncate">{user.email}</p>
              </div>
              <button
                onClick={logout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/20"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-zinc-950/80 backdrop-blur-xl px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 -ml-1 rounded-xl text-zinc-300 hover:bg-white/[0.06]"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-semibold text-white tracking-tight truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="hidden sm:block text-xs text-zinc-500 truncate">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <Link
                href="/plans"
                className={`lg:hidden p-2 rounded-xl transition-colors ${
                  isActive('/plans')
                    ? 'text-white bg-white/[0.1]'
                    : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
                }`}
                aria-label="Plans"
                title="Plans"
              >
                <FolderKanban className="w-4 h-4" />
              </Link>
              <Link
                href="/imports"
                className="lg:hidden p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/[0.06]"
                aria-label="Auto-Sync"
                title="Auto-Sync"
              >
                <Mail className="w-4 h-4" />
              </Link>
              {!hideHeaderQuickLog && (
                <button
                  onClick={() => setQuickOpen(true)}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs btn-glass"
                  title="Log an expense or income"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  Log Spend
                </button>
              )}
              {action}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Thumb-First Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/[0.08] bg-zinc-950/92 backdrop-blur-2xl px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5 items-center max-w-md mx-auto">
          <Link
            href="/dashboard"
            className={`flex flex-col items-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors ${
              isActive('/dashboard') ? 'text-white' : 'text-zinc-500'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span>Home</span>
          </Link>

          <Link
            href="/expenses"
            className={`flex flex-col items-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors ${
              isActive('/expenses') ? 'text-white' : 'text-zinc-500'
            }`}
          >
            <Receipt className="w-5 h-5" />
            <span>Expenses</span>
          </Link>

          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            aria-label="Log spend or income"
            className="flex flex-col items-center gap-0.5 py-1 text-[10px] font-medium text-white"
          >
            <span className="w-9 h-9 -mt-3 rounded-full bg-white text-black flex items-center justify-center shadow-lg active:scale-95 transition-transform">
              <Plus className="w-4 h-4" />
            </span>
            <span>Log Spend</span>
          </button>

          <Link
            href="/accounts"
            className={`flex flex-col items-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors ${
              isActive('/accounts') ? 'text-white' : 'text-zinc-500'
            }`}
          >
            <Wallet className="w-5 h-5" />
            <span>Accounts</span>
          </Link>

          <Link
            href="/investments"
            className={`flex flex-col items-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors ${
              isActive('/investments') ? 'text-white' : 'text-zinc-500'
            }`}
          >
            <TrendingUp className="w-5 h-5" />
            <span>Invest</span>
          </Link>
        </div>
      </nav>

      <QuickLogModal
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        onSaved={() => {
          onQuickLogged?.();
        }}
      />
    </div>
  );
}
