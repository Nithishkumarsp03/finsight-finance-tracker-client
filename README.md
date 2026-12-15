# FinSight Client (`client/`)

Minimalistic, mobile-first **Next.js 14 (App Router)** frontend for the **FinSight** personal finance and investment intelligence platform.

- **Frontend Repository**: https://github.com/Nithishkumarsp03/finsight-finance-tracker-client
- **Companion Backend Repository**: https://github.com/Nithishkumarsp03/finsight-finance-tracker-server

---

## Features & Functionality

| Route | Module | Key Capabilities |
| --- | --- | --- |
| `/dashboard` | **Overview** | Net Worth balance bar, **`x% (₹y) Saved From Last Month`** comparison, Monthly Savings Goal + Safe Daily Spend, `Month \| Day` toggle, hoverable `ExpenseCalendar`, animated `WalletStack` (`Stack`, `Spread All`, drag/arrow `Organize`), Cash Flow curve/bars, colorful category donut |
| `/expenses` | **Expenses** | Day-grouped activity ledger (`Today`, `Yesterday`, daily spend subtotals), tap-to-edit entry drawer (`PATCH`), expandable monochrome Quick Add, custom-interval recurring bills with auto-logging, monthly category limits + category savings |
| `/plans` | **Plans** | General spending plans (`Travel`, `Occasion`, `Home`, `Medical`, `Education`, `Shopping`, `Project`, `General`), `Planned vs. Actual` line-item budget allocator, Cash vs. Card/Bank split, untagged ledger linking, private **Backblaze B2** receipt upload (`<= 10 MB`) & in-app image/PDF viewer |
| `/accounts` | **Accounts** | Real physical Credit & Debit Card visuals (utilization, limits, due days), Cash Wallet quick add/spend, Bank accounts, Loan EMIs, and inter-account transfers |
| `/investments` | **Investments** | Stocks, Mutual Funds, and ETFs tracked by quantity, weighted average cost, LTP updates, Buy/Sell/Dividend trades, and price history |
| `/imports` | **Auto-Sync** | Read-only Gmail integration (**IMAP App Password** & **Google OAuth2**), batch bank SMS parser, CSV preview/import, and import batch history |
| `/settings` | **Settings** | Country, currency & number formatting, savings goal & payday prefs, sync defaults, CSV/JSON exports, Welcome Tour replay, and workspace reset (`?reset=1`) |
| `/login`, `/register` | **Authentication** | Sign-in and registration; new signups launch the 3-step **Welcome Tour** (`WelcomeTourModal`) with upfront preference capture, 12-month sample data loading, and reset link |

---

## Technologies Used

- **Framework & UI**: Next.js `14.2.25` (App Router), React `18.3.1`, Tailwind CSS `3.4.17`
- **Charts & Icons**: Recharts `2.15.0`, Lucide React `0.469.0`
- **Networking & Quality**: Axios `1.7.9`, ESLint (`eslint-config-next`)

---

## Application Architecture

```
React Pages & Components (Dashboard, Expenses, Plans, Accounts, Investments, Imports, Settings)
   ├── AuthContext (login, register, logout, refreshUser, display preference sync)
   ├── Axios Instance (src/services/api.js — Bearer JWT + single-flight refreshPromise)
   └── Dynamic Metadata (src/utils/routeMetadata.js + src/utils/metadata.js)
           │
           ▼  /api/v1/* (same-origin requests, zero browser CORS preflight issues)
Next.js Route Handler Proxy (src/app/api/v1/[...path]/route.js)
           │  Forwards body, headers, Set-Cookie, & binary streams
           ▼
FinSight Express API (http://127.0.0.1:5050/api/v1/*)
```

### Security & API Efficiency in Client
- **Same-Origin API Proxy (`src/app/api/v1/[...path]/route.js`)**: Eliminates cross-origin preflights, preserves `httpOnly` `Set-Cookie` headers and PDF/image streams, and returns actionable `502`/`503` diagnostics if the backend isn't running on port `5050`.
- **Single-Flight Token Refresh (`src/services/api.js`)**: Deduplicates concurrent `401` refresh calls via a shared `refreshPromise`.
- **Parallel Data Fetching**: Uses `Promise.all` across dashboards and lists to minimize waterfall latency.
- **Dynamic Metadata**: Server `layout.jsx` metadata paired with `useDocumentMetadata` updates `<title>` and `<meta>` descriptions dynamically per route, period, and selected plan.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full details.

---

## Setup, Installation & Running

1. **Ensure the backend server is configured and running** (see `finsight-finance-tracker-server`, default port `5050`).
2. **Install dependencies**:
   ```powershell
   npm install
   ```
3. **Create `.env.local`** inside `client/`:
   ```env
   NEXT_PUBLIC_API_URL=/api/v1
   BACKEND_URL=http://127.0.0.1:5050
   ```
4. **Run the development server**:
   ```powershell
   npm run dev
   ```
   Open `http://localhost:3000`.
5. **Run ESLint verification**:
   ```powershell
   npm run lint
   ```
   *(Verified passing with exit code `0` and zero errors or warnings.)*

---

## Screenshots & Demonstration

- **Live Flow**: Launch both `server` (`:5050`) and `client` (`:3000`), visit `http://localhost:3000/register`, complete the 3-step **Welcome Tour** to set your currency/goal and auto-load 12 months of sample data (`Mar 2026 – Feb 2027`), and explore Overview, Expenses, Plans (with Backblaze B2 receipt preview), Accounts, Investments, and Auto-Sync.
- *(Add screenshots or a short Loom/screen-recording link here before final submission if required by your reviewer.)*

---

## AI Development Experience (Code0)

Code0 assisted throughout frontend architecture, UX iteration, debugging, and verification:

1. **Same-Origin Proxy & Login Debugging**: Diagnosed CORS preflight failures and a port `5000` conflict, then built `src/app/api/v1/[...path]/route.js` so all `/api/v1/*` traffic routes cleanly to port `5050`.
2. **Animated Apple Wallet Stack (`WalletStack.jsx`)**: Built interactive stacked cards with physical slot-opening spring animations, `Spread All` fanning, drag-and-drop / arrow reordering, and `localStorage` persistence.
3. **Minimalist Mobile-First Redesign & Day Ledger**: Replaced cluttered card grids with a thumb-friendly mobile bottom navigation bar (`AppShell.jsx`), day-grouped `Expenses` ledger with tap-to-edit drawer, custom SVG `BrandLogo` + favicon, and Title/Pascal Case typography.
4. **Plans Receipt Upload & In-App Viewer (`plans/page.jsx`)**: Built the Backblaze B2 receipt uploader (`<= 10 MB` images/PDFs), authenticated blob viewer modal (`<img>` / `<iframe>`), and untagged transaction linker.
5. **Post-Signup Onboarding & Bug Resolution (`WelcomeTourModal.jsx`)**: Created the 3-step preferences, tour, and sample-data flow, and fixed a `useEffect` `[open, user]` step-reset bug using `wasOpenRef` when `refreshUser()` updated user state.
