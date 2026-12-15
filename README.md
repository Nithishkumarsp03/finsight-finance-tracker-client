# FinSight Client (Next.js 14)

Minimalistic, mobile-first Next.js App Router frontend for FinSight.

---

## Functional Modules

| Route | Purpose | Highlights |
| --- | --- | --- |
| `/dashboard` | **Overview** | Net worth bar, `x% (₹y) Saved From Last Month`, Monthly Savings Goal + Safe Daily Spend, interactive `Month \| Day` filter, hoverable `ExpenseCalendar`, animated Apple Wallet-style `WalletStack`, gradient Cash Flow chart, category donut |
| `/expenses` | **Expenses** | Day-grouped ledger (`Today`, `Yesterday`, date subtotals), tap-to-edit drawer, expandable monochrome Quick Add, recurring bills with custom repeat intervals & auto-log, monthly category caps + category savings |
| `/plans` | **Plans** | General budget plans (`Travel`, `Occasion`, `Home`, `Medical`, `Education`, `Shopping`, `Project`, `General`), line-item `Planned vs. Actual` allocator, Cash vs. Card/Bank split, untagged bill linking, Backblaze B2 file upload (`<= 10 MB`) & in-app image/PDF viewer |
| `/accounts` | **Accounts** | Real physical Credit & Debit Card visuals, Cash Wallet quick add/spend, Bank accounts, Loan EMI tracking, inter-account transfers & bill payments |
| `/investments` | **Investments** | Stocks, Mutual Funds & ETFs with quantity, avg cost, LTP updates, Buy/Sell/Dividend trades, and price history modal |
| `/imports` | **Auto-Sync** | Gmail IMAP (App Password) & Google OAuth read-only connection, batch SMS parser, CSV preview/import, and batch history |
| `/settings` | **Settings** | Country, currency & number formatting, savings goal & payday prefs, sync defaults, CSV/JSON exports, Welcome Tour replay, and workspace reset |
| `/login`, `/register` | **Auth** | Account sign-in and registration with immediate redirect to the 3-step Welcome Tour & Preferences flow |

---

## Security & API Efficiency in Client

- **Same-Origin API Proxy (`src/app/api/v1/[...path]/route.js`)**: Proxies browser `/api/v1/*` calls to the Express backend (`127.0.0.1:5050`), eliminating cross-port CORS preflights, forwarding `Authorization`, `Cookie`, and `Set-Cookie` headers cleanly, and diagnosing port/availability issues.
- **Single-Flight Token Refresh (`src/services/api.js`)**: Concurrent `401` responses share one active `refreshPromise` to `/api/v1/auth/refresh`, preventing duplicate token rotation requests and race-condition logouts.
- **Parallel Data Fetching**: Pages batch independent endpoints with `Promise.all` (e.g., Overview fetches `overview`, `cash-flow` month/day, and `expense-breakdown` concurrently).
- **Dynamic Per-Page Metadata**: Combines server-rendered route `layout.jsx` metadata (`src/utils/routeMetadata.js`) with live client updates (`useDocumentMetadata` in `src/utils/metadata.js`) so `<title>` and `<meta>` descriptions reflect active periods, plans, and balances.
- **Safe Client Storage**: Stores only the short-lived access JWT and non-sensitive display/wallet-order preferences in `localStorage`; refresh tokens remain `httpOnly` cookies on the server.

---

## Commands & Verification

```powershell
# Development server (port 3000)
npm run dev

# Static lint check (verified exiting 0 with zero errors/warnings)
npm run lint

# Production build
npm run build
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for component, proxy, and UX details.
