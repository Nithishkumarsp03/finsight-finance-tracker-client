export const APP_NAME = 'FinSight';

export const ROUTE_METADATA = {
  dashboard: {
    title: 'Overview',
    description:
      'Net worth, monthly and daily spending, savings vs last month, and portfolio overview.',
  },
  expenses: {
    title: 'Expenses',
    description:
      'Track daily expenses, monthly income, recurring bills, and category spending limits.',
  },
  plans: {
    title: 'Plans',
    description:
      'Plan budgets, allocate items, and organize cash and card expenses for trips, occasions, and goals.',
  },
  accounts: {
    title: 'Accounts',
    description:
      'Manage cash wallets, bank accounts, credit and debit cards, and loan EMIs.',
  },
  investments: {
    title: 'Investments',
    description:
      'Track stocks, mutual funds, and ETFs with quantity, cost basis, and last traded price (LTP).',
  },
  imports: {
    title: 'Auto-Sync',
    description:
      'Connect read-only Gmail inbox, parse bank SMS alerts, and import CSV statements.',
  },
  settings: {
    title: 'Settings',
    description:
      'Configure currency, regional number format, savings goal, sync preferences, and exports.',
  },
  login: {
    title: 'Sign In',
    description: 'Sign in to your FinSight personal finance workspace.',
  },
  register: {
    title: 'Create Account',
    description: 'Create a FinSight account to track expenses, cards, plans, and investments.',
  },
  alerts: {
    title: 'Spend Alerts',
    description: 'Review unusual charges and recurring bill amount changes.',
  },
  watchtower: {
    title: 'Spend Alerts',
    description: 'Review unusual charges and recurring bill amount changes.',
  },
};

export function buildPageMetadata(routeKey) {
  const entry = ROUTE_METADATA[routeKey] || {
    title: APP_NAME,
    description:
      'Track cash, bank accounts, cards, loans, spending plans, and investments.',
  };
  return {
    title: entry.title,
    description: entry.description,
    openGraph: {
      title: `${entry.title} | ${APP_NAME}`,
      description: entry.description,
    },
  };
}
