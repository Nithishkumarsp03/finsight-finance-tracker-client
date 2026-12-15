'use client';

import {
  Home,
  Car,
  Utensils,
  Landmark,
  CreditCard,
  Lightbulb,
  ShoppingBag,
  HeartPulse,
  Film,
  GraduationCap,
  Plane,
  Banknote,
  TrendingUp,
  Briefcase,
  RotateCcw,
  ArrowRightLeft,
  Tag,
} from 'lucide-react';

export const CATEGORY_STYLES = {
  Rent: {
    icon: Home,
    color: 'text-violet-400',
    bg: 'bg-violet-500/15 border-violet-500/30',
  },
  Transport: {
    icon: Car,
    color: 'text-sky-400',
    bg: 'bg-sky-500/15 border-sky-500/30',
  },
  'Food & Dining': {
    icon: Utensils,
    color: 'text-amber-400',
    bg: 'bg-amber-500/15 border-amber-500/30',
  },
  'Loan EMI / Due': {
    icon: Landmark,
    color: 'text-rose-400',
    bg: 'bg-rose-500/15 border-rose-500/30',
  },
  'Credit Card Payment': {
    icon: CreditCard,
    color: 'text-cyan-400',
    bg: 'bg-cyan-500/15 border-cyan-500/30',
  },
  Utilities: {
    icon: Lightbulb,
    color: 'text-yellow-400',
    bg: 'bg-yellow-500/15 border-yellow-500/30',
  },
  Shopping: {
    icon: ShoppingBag,
    color: 'text-pink-400',
    bg: 'bg-pink-500/15 border-pink-500/30',
  },
  Healthcare: {
    icon: HeartPulse,
    color: 'text-red-400',
    bg: 'bg-red-500/15 border-red-500/30',
  },
  Entertainment: {
    icon: Film,
    color: 'text-purple-400',
    bg: 'bg-purple-500/15 border-purple-500/30',
  },
  Education: {
    icon: GraduationCap,
    color: 'text-indigo-400',
    bg: 'bg-indigo-500/15 border-indigo-500/30',
  },
  Travel: {
    icon: Plane,
    color: 'text-teal-400',
    bg: 'bg-teal-500/15 border-teal-500/30',
  },
  'Cash Withdrawal': {
    icon: Banknote,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/15 border-emerald-500/30',
  },
  Investment: {
    icon: TrendingUp,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/15 border-emerald-500/30',
  },
  Salary: {
    icon: Briefcase,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/15 border-emerald-500/30',
  },
  'Freelance / Business': {
    icon: Briefcase,
    color: 'text-teal-400',
    bg: 'bg-teal-500/15 border-teal-500/30',
  },
  'Refund / Cashback': {
    icon: RotateCcw,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/15 border-emerald-500/30',
  },
  Transfer: {
    icon: ArrowRightLeft,
    color: 'text-zinc-300',
    bg: 'bg-white/[0.08] border-white/[0.15]',
  },
  Other: {
    icon: Tag,
    color: 'text-zinc-300',
    bg: 'bg-white/[0.08] border-white/[0.15]',
  },
};

export function getCategoryMeta(category) {
  return CATEGORY_STYLES[category] || CATEGORY_STYLES.Other;
}

export function CategoryIconBox({ category, size = 'md' }) {
  const meta = getCategoryMeta(category);
  const Icon = meta.icon;
  const dim = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-9 h-9 rounded-xl';
  const iconDim = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  return (
    <div className={`${dim} border flex items-center justify-center shrink-0 ${meta.bg}`}>
      <Icon className={`${iconDim} ${meta.color}`} />
    </div>
  );
}

export function CategoryPill({ category }) {
  const meta = getCategoryMeta(category);
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${meta.bg} ${meta.color}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{category}</span>
    </span>
  );
}
