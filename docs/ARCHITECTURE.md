# Client Architecture & UX Design

## 1. Request Flow & Same-Origin Proxy
- Browser Axios client (`src/services/api.js`) defaults `baseURL` to `/api/v1` with `withCredentials: true`.
- Next.js App Router catch-all route (`src/app/api/v1/[...path]/route.js`) forwards `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, and `OPTIONS` requests to `http://127.0.0.1:5050/api/v1/*` (with fallback candidate detection and clear `502`/`503` diagnostics if another app occupies port `5000` or the backend is offline).
- `Set-Cookie`, `Authorization`, `Content-Type`, and `Content-Disposition` headers pass through directly, allowing seamless JWT cookies, CSV/JSON exports, and Backblaze B2 image/PDF blob streaming.

## 2. Token Refresh & Concurrency Guard
- On `401 Unauthorized` (excluding `/auth/login`, `/auth/register`, and `/auth/refresh`), `src/services/api.js` creates one shared module-level `refreshPromise`.
- Any simultaneous failing requests await the same `/auth/refresh` call rather than firing parallel refresh requests that would race on token rotation.

## 3. Navigation & Mobile-First Layout
- **Shell (`src/components/AppShell.jsx`)**:
  - Desktop sticky sidebar (`Overview`, `Expenses`, `Plans`, `Accounts`, `Investments`, `Auto-Sync`, `Settings`).
  - Mobile fixed bottom navigation bar (`Home`, `Expenses`, center `Log Spend` button, `Accounts`, `Invest`) plus top-bar links for `Plans`, `Auto-Sync`, and slide-over menu.
- **Minimalist Obsidian Theme (`src/app/globals.css`)**:
  - Clean `#08080a` surface, `42px+` minimum touch input height (`glass-input`), tabular numerals (`tabular-nums`), Title/Pascal Case UI copy across all screens, and `.no-scrollbar` horizontal swipe strips on mobile.

## 4. Dynamic Metadata System
- **Server-Side (`src/utils/routeMetadata.js` + route `layout.jsx` files)**: Every App Router folder exports `metadata` using `buildPageMetadata(routeKey)` combined with root `%s | FinSight` title template.
- **Client-Side (`src/utils/metadata.js`)**: `useDocumentMetadata({ title, description })` updates `document.title`, `<meta name="description">`, `og:title`, and `og:description` live as users navigate or change months, days, or active spending plans.

## 5. Key Interactive Components
- `WalletStack.jsx` & `WalletCard.jsx`: Animated Apple Wallet card deck (`Stack` slot-opening, `Spread All`, drag/arrow `Organize` persisted in `localStorage`, and `Grid` view).
- `ExpenseCalendar.jsx`: Heat-shaded monthly calendar positioned immediately below the Overview period bar with hover/tap day breakdown.
- `WelcomeTourModal.jsx`: 3-step post-signup onboarding flow (`Preferences` → `Quick Tour + Sample Data` → `Acknowledgment + Reset All Data link`).
- `QuickLogModal.jsx`: Fast expense/income/SMS logger with optional active `Plan` tagging.
