# NexPay — Student Digital Wallet System

## Project Overview

NexPay is a full-stack cashless payment system designed for schools in Uganda. Students are issued physical cards embedded with unique QR codes. All purchases and transactions are cashless — parents load money remotely, agents manage wallets on-site, and sellers accept QR-scan payments. Currency: **UGX (Ugandan Shillings)**, displayed as `USh` using the `en-UG` locale.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Monorepo | pnpm workspaces |
| Runtime | Node.js 24 |
| Language | TypeScript 5.9 |
| API | Express 5 |
| Database | PostgreSQL + Drizzle ORM |
| Frontend | React + Vite |
| UI | Tailwind CSS, Shadcn/UI, Framer Motion, Recharts |
| Validation | Zod (`zod/v4`), `drizzle-zod` |
| API codegen | Orval (from OpenAPI spec → React Query hooks + Zod schemas) |
| Routing (frontend) | Wouter |
| QR Codes | qrcode.react (render) + html5-qrcode (camera scan) |
| Build | esbuild (CJS bundle) |
| Password hashing | bcryptjs (12 rounds) |

---

## Repository Structure

```text
artifacts/
├── api-server/                   # Express 5 REST API
│   └── src/
│       ├── index.ts              # Entry point — cluster mode (prod) or single (dev)
│       ├── app.ts                # Express app factory — middleware, route mounting
│       ├── lib/
│       │   ├── auth.ts           # HMAC tokens, bcrypt helpers, legacy hash fallbacks
│       │   ├── eventBus.ts       # In-process EventEmitter + IPC relay for SSE across workers
│       │   ├── systemLog.ts      # Audit event writer (logEvent)
│       │   ├── logger.ts         # Pino structured logger
│       │   ├── dailyReset.ts     # Student spending-limit reset at 06:00 EAT (03:00 UTC)
│       │   ├── dataRetention.ts  # Automated data purge — runs after dailyReset
│       │   ├── metrics.ts        # In-memory request rate tracker (rolling 5-min window)
│       │   └── seed.ts           # Auto-seed on empty DB (bcrypt hashes)
│       ├── middlewares/
│       │   └── requireAuth.ts    # RBAC middleware — validates HMAC token, checks role
│       └── routes/
│           ├── index.ts          # Route mounting registry
│           ├── health.ts         # GET /health — liveness probe
│           ├── auth.ts           # /api/auth — login, logout, change-password, avatar
│           ├── users.ts          # /api/users — staff CRUD, status, credential reset
│           ├── students.ts       # /api/students — student CRUD, QR lookup, status
│           ├── transactions.ts   # /api/transactions — deposit, withdraw, payment, history
│           ├── admin.ts          # /api/admin — logs, fund-agent
│           ├── monitor.ts        # /api/admin/monitor — metrics + cleanup trigger
│           ├── dashboard.ts      # /api/dashboard — stats, reports, logs
│           ├── parent.ts         # /api/parent/lookup — public phone lookup
│           ├── parentTopup.ts    # /api/parent/topup* — top-up requests + admin approval
│           ├── withdrawalRequests.ts  # /api/withdrawal-requests — submit, approve, reject
│           ├── printer.ts        # /api/printer — print queue, mark-printed
│           └── events.ts         # /api/events — SSE stream (all real-time events)
│
├── nexpay/                       # React + Vite PWA (futuristic dark fintech UI)
│   └── src/
│       ├── main.tsx              # App entry
│       ├── App.tsx               # Router (Wouter), providers, global fetch interceptor
│       ├── hooks/
│       │   ├── use-auth.tsx      # Auth context (token in localStorage, /api/auth/me poll)
│       │   ├── use-realtime.ts   # SSE hook (/api/events?token=...) with auto-reconnect
│       │   └── use-toast.ts      # Toast notification hook
│       ├── components/
│       │   ├── layout/
│       │   │   └── SidebarLayout.tsx     # Role-aware nav sidebar + mobile bottom bar
│       │   ├── ui/
│       │   │   └── FuturisticElements.tsx # GlassCard, NeonButton, NeonInput, Badge, MoneyDisplay
│       │   ├── AccountSettings.tsx        # Change password modal (all roles)
│       │   └── PWAInstallPrompt.tsx       # Deferred PWA install banner
│       ├── lib/
│       │   └── utils.ts          # formatCurrency (en-UG, UGX → "USh X")
│       └── pages/
│           ├── Welcome.tsx       # Public landing — "Parent Top-Up" + staff login link
│           ├── Login.tsx         # Login form (all roles)
│           ├── not-found.tsx     # 404 page
│           ├── admin/
│           │   ├── Dashboard.tsx     # Stats overview + recent transactions
│           │   ├── Students.tsx      # Student list, search, block/unblock, register, edit
│           │   ├── Users.tsx         # Staff list, create user, suspend, delete, reset creds
│           │   ├── Transactions.tsx  # Full transaction history with filters
│           │   ├── Reports.tsx       # Charts — daily/weekly/monthly bar graphs (Recharts)
│           │   ├── SystemLogs.tsx    # Audit log viewer with action filter
│           │   ├── Withdrawals.tsx   # Withdrawal request approvals with live badge + sound
│           │   ├── TopupRequests.tsx # Parent top-up approval queue
│           │   └── Monitor.tsx       # System health gauges, warnings, retention panel
│           ├── agent/
│           │   └── Dashboard.tsx     # QR scan + manual search, deposit, withdraw,
│           │                         # register student, seller withdrawal, request history
│           ├── seller/
│           │   └── POS.tsx           # Camera QR scan → payment, withdrawal request form
│           ├── school/
│           │   └── Dashboard.tsx     # Read-only student list scoped to school, block/unblock
│           └── printer/
│               └── Dashboard.tsx     # Print queue (unprinted cards), QR card generator,
│                                     # mark-printed, realtime updates
│
lib/
├── api-spec/           # OpenAPI 3.1 spec (openapi.yaml) — source of truth for codegen
├── api-client-react/   # Generated React Query hooks (Orval) — used by all frontend pages
├── api-zod/            # Generated Zod schemas (Orval)
└── db/
    └── src/
        ├── index.ts    # Re-exports tables and db client
        └── schema/
            ├── users.ts              # users table
            ├── students.ts           # students table
            ├── transactions.ts       # transactions table
            ├── systemLogs.ts         # system_logs table
            ├── parentTopups.ts       # parent_topups table
            └── withdrawalRequests.ts # withdrawal_requests table

scripts/
└── src/seed.ts         # Standalone seeder — run manually in dev to reset the database
```

---

## Database Schema

### `users`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| username | text UNIQUE | |
| password_hash | text | bcrypt (12 rounds); auto-upgrades from SHA-256 on login |
| full_name | text | |
| role | enum | `admin`, `agent`, `seller`, `school`, `printer` |
| status | enum | `active`, `suspended` |
| pin | text | bcrypt hash; only for admin/agent; auto-upgrades from plaintext |
| phone | text | required for agents and sellers |
| balance | numeric | staff wallet balance (UGX); used for agent float, seller earnings |
| avatar_url | text | base64 data URL, max ~450 KB |
| created_at | timestamp | |

### `students`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| student_id | text UNIQUE | Human-readable e.g. STU-2024-001 |
| full_name | text | |
| phone | text | Parent's phone number — used for top-up lookup |
| school_name | text | Must match a school user's `full_name` for scoping |
| qr_code | text UNIQUE | `QR-` + 16 uppercase hex chars |
| balance | numeric(12,2) | Wallet balance |
| daily_limit | numeric(12,2) | Default 50,000 UGX |
| daily_spent | numeric(12,2) | Resets to 0 at 06:00 EAT daily |
| daily_spent_date | text | YYYY-MM-DD of last reset cycle |
| status | enum | `active`, `blocked` |
| registered_by | integer FK → users.id | |
| card_printed | boolean | false until printer marks it done |
| created_at | timestamp | |

### `transactions`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| student_id | integer FK → students.id | |
| type | enum | `deposit`, `withdraw`, `payment` |
| amount | numeric(12,2) | |
| balance_before | numeric(12,2) | |
| balance_after | numeric(12,2) | |
| performed_by | integer FK → users.id | |
| note | text | |
| created_at | timestamp | **Never deleted** |

### `system_logs`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| action | text | e.g. `LOGIN`, `DEPOSIT`, `USER_CREATED`, `CARD_PRINTED` |
| performed_by | integer FK → users.id | nullable (system events) |
| performed_by_name | text | denormalized for display |
| target | text | e.g. `student:5`, `user:3` |
| details | text | JSON-stringified payload |
| ip_address | text | |
| created_at | timestamp | Purged after 90 days |

### `parent_topups`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| student_id | integer FK → students.id | |
| student_name | text | denormalized |
| parent_phone | text | must match student's phone field |
| transaction_ref | text | MTN/Airtel Money reference |
| status | text | `pending`, `approved`, `rejected` |
| reviewed_by | integer FK → users.id | |
| review_note | text | |
| reviewed_at | timestamp | |
| created_at | timestamp | Resolved records purged after 180 days |

### `withdrawal_requests`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| user_id | integer FK → users.id | the requesting agent or seller |
| amount | numeric(12,2) | |
| note | text | |
| status | enum | `pending`, `approved`, `rejected` |
| processed_by | integer FK → users.id | |
| processed_at | timestamp | |
| created_at | timestamp | Resolved records purged after 180 days |

---

## User Roles

| Role | Home Route | Access |
|---|---|---|
| **admin** | `/admin` | Full system — all pages, all actions |
| **agent** | `/agent` | Deposit/withdraw student wallets, register students, submit withdrawal requests, fund sellers |
| **seller** | `/seller` | QR payment POS, submit withdrawal requests |
| **school** | `/school` | Read-only view of own school's students (scoped by `fullName` = `schoolName`) |
| **printer** | `/printer` | Print queue of unprinted student cards, mark cards as printed |

---

## Default Seed Credentials

Only seeded when the users table is empty (fresh DB). Production accounts take precedence.

| Role | Username | Password | PIN |
|---|---|---|---|
| Admin | admin | admin123 | 1234 |
| Agent | agent1 | agent123 | 5678 |
| Agent | agent2 | agent123 | 9012 |
| Seller | seller1 | seller123 | — |
| Seller | seller2 | seller123 | — |
| Printer | printer1 | printer123 | — |

Seed also creates 8 demo students across three schools:
- **Kampala Primary School**: Ana Nakato, Brian Ssebunya, Esther Namutebi
- **Entebbe Junior School**: Cynthia Nalubega, David Mugisha, Henry Oryem *(blocked)*
- **Gulu Academy**: Felix Tumwine, Grace Achieng

---

## Core Transaction Flows

### Agent Deposit
Agent scans student QR (or manual search by name/ID) → enters amount → confirms → student balance increases.

### Agent Withdrawal (PIN required)
Agent scans student QR → enters amount + agent PIN → confirms → student balance decreases. Daily limit enforced.

### Seller Payment (QR)
Seller opens camera scanner → student holds up card → QR detected → amount entered → confirmed → student balance decreases, seller balance increases. Daily limit enforced.

### Seller Withdrawal (agent-mediated, PIN required)
Agent selects seller → enters amount + agent PIN → confirms → seller balance decreases, agent balance increases.

### Agent Withdrawal Request
Agent submits amount (must not exceed their current wallet balance) → admin sees notification + badge → admin approves (deducts from agent balance, adds to admin balance) or rejects.

### Admin Fund Agent
Admin sends UGX from admin wallet to an agent's wallet (top-up the agent's float). Balance transfers atomically.

### Parent Top-Up
1. Parent opens `Welcome` page → clicks "Top Up Wallet"
2. Enters phone number → system finds matching student (phone must match `students.phone`)
3. Parent sends mobile money to **0700355037 (CLINTON ATULINDE)** (MTN/Airtel)
4. Parent submits transaction reference
5. Admin receives SSE notification + sidebar badge
6. Admin visits `/admin/topups` → approves with amount (creates a deposit transaction, credits student balance) or rejects with optional note

### Card Printing
1. Agent/admin registers a student → `card_printed = false`
2. Printer logs in → sees queue of all unprinted students
3. Printer generates and physically prints the QR card (front + back) via browser print
4. Clicks "Mark Printed" → `card_printed = true` → removed from queue
5. Admin can reset `card_printed` back to false if a reprint is needed

---

## Real-Time Events (SSE)

All authenticated users connect to `GET /api/events?token=<jwt>` on page load via the `useRealtime` hook.

| Event type | Triggered by | Frontend action |
|---|---|---|
| `TRANSACTION` | Any deposit/withdraw/payment | Refetch relevant queries |
| `STUDENT` | Student created/updated/status changed | Refetch student lists |
| `USER` | User balance or status changed | Refetch user lists |
| `TOPUP_REQUEST` | Parent submits top-up | Admin badge increments, toast + audio ping |
| `WITHDRAWAL_REQUEST` | Agent/seller submits withdrawal | Admin badge increments, toast + audio ping |

Keep-alive pings sent every **25 seconds** to prevent proxy timeouts. Token passed as `?token=` query param (EventSource cannot set headers).

**Cluster broadcast**: `broadcast()` in `eventBus.ts` emits locally AND sends an IPC message tagged `__nexpay: true` to the primary process, which relays it to all other workers. This ensures SSE clients on any worker receive all events.

---

## Authentication & Security

- **Tokens**: Stateless HMAC-SHA256 signed JWTs (custom format — not standard JWT). Signed with `SESSION_SECRET` env var. 24-hour expiry. Survive server restarts.
- **RBAC**: `requireAuth(roles[])` middleware validates token and checks role. Routes specify which roles are permitted.
- **bcrypt**: All passwords and PINs hashed with bcrypt (12 rounds) via `bcryptjs`.
- **Legacy migration-on-login**: The production DB was initially seeded with SHA-256 hashes (`createHash('sha256').update(password + 'nexpay_salt_v1').digest('hex')`) and plaintext PINs. On every login, `verifyPasswordWithLegacyFallback()` tries bcrypt first; if the hash doesn't start with `$2`, it tries SHA-256 with the legacy salt. On success, it immediately re-saves a bcrypt hash. Same logic for PINs via `verifyPinWithLegacyFallback()` (plaintext fallback).
- **Account suspension**: Suspended users cannot log in (403). Blocked student cards cannot transact.

---

## Scheduled Jobs (Worker #1 only)

### Daily Spending-Limit Reset — 06:00 EAT (03:00 UTC)
Resets `daily_spent = 0` and `daily_spent_date = today` for all students. Uses `setTimeout` with drift-correction so it fires at exactly 03:00 UTC every day. Runs `dataRetention` immediately after.

### Data Retention (runs after daily reset)

| Table | Policy |
|---|---|
| `system_logs` | Delete rows older than **90 days** |
| `parent_topups` | Delete resolved rows older than **180 days** (pending rows kept forever) |
| `withdrawal_requests` | Delete resolved rows older than **180 days** (pending rows kept forever) |
| `transactions` | **Never deleted** — permanent financial record |
| `students`, `users` | **Never deleted** — permanent identity records |

Manual trigger available via `POST /api/admin/cleanup` or the "Run Cleanup Now" button in the Monitor page.

---

## System Monitor (`/admin/monitor`)

Auto-refreshes every 5 seconds. Shows:

| Panel | Data |
|---|---|
| CPU | Usage % (250ms sample), core count, model |
| Process Memory | Heap used, heap total, RSS, external |
| System Memory | Total, free, used, % |
| Load Average | 1m, 5m, 15m vs. core count |
| Requests | Req/sec, total in window, error rate % |
| Database | Active connections, avg query ms, DB size, total transactions today/all-time, total student balance |
| Retention | Purgeable row counts per table |

**Warning thresholds:**
- CPU ≥ 70% → amber; ≥ 90% → red
- System memory ≥ 80% → amber; ≥ 90% → red
- Load avg > cores → amber; > 2× cores → red
- Error rate ≥ 5% → amber; ≥ 10% → red
- Avg DB query > 1000ms → amber; > 5000ms → red

---

## Cluster Mode

`NODE_ENV=production` → `cpus().length` workers (typically 8). Development → single process.

- Primary process only handles IPC relay — it does NOT listen on the HTTP port
- Workers each bind to `PORT` independently (OS load-balances connections)
- Worker #1 only: runs `seedIfEmpty()` and `scheduleDailyReset()` to prevent duplicate jobs
- Dead workers: primary spawns a replacement immediately on `exit` event
- IPC relay: worker emits `{ __nexpay: true, event }` → primary relays to all other workers → each worker emits on local eventBus → all SSE clients receive the event

---

## Frontend Routes

| Path | Component | Role |
|---|---|---|
| `/` | Welcome | Public |
| `/login` | Login | Public |
| `/admin` | AdminDashboard | admin |
| `/admin/students` | AdminStudents | admin |
| `/admin/users` | AdminUsers | admin |
| `/admin/transactions` | AdminTransactions | admin |
| `/admin/reports` | AdminReports | admin |
| `/admin/logs` | AdminSystemLogs | admin |
| `/admin/withdrawals` | AdminWithdrawals | admin |
| `/admin/topups` | AdminTopupRequests | admin |
| `/admin/monitor` | AdminMonitor | admin |
| `/agent` | AgentDashboard | agent |
| `/seller` | SellerPOS | seller |
| `/school` | SchoolDashboard | school |
| `/printer` | PrinterDashboard | printer |

Route guards: unauthenticated users → `/login`; wrong role → `/<their_role>`.

---

## API Reference

### Auth — `/api/auth`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/login` | Public | Login; auto-upgrades legacy hashes to bcrypt |
| POST | `/logout` | Any | Clears server-side state (stateless — client drops token) |
| GET | `/me` | Any | Returns current user profile |
| PATCH | `/change-password` | Any | Change own password (legacy-aware verify) |
| PATCH | `/upload-avatar` | Any | Upload base64 avatar (max ~450 KB) |
| DELETE | `/avatar` | Any | Remove avatar |

### Users — `/api/users` (admin only)

| Method | Path | Description |
|---|---|---|
| GET | `/` | List staff users; filterable by `role`, `status`, `search` |
| POST | `/` | Create user (phone required for agent/seller) |
| GET | `/:id` | Get single user |
| PUT | `/:id` | Update user (username, fullName, role, password, pin) |
| DELETE | `/:id` | Delete user (cannot delete self) |
| PATCH | `/:id/status` | Suspend or reactivate |
| PATCH | `/:id/reset-credentials` | Admin resets password and/or PIN |

### Students — `/api/students`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | admin, agent, school | List; filterable by `search`, `status`, `schoolName`. School role scoped to own school |
| POST | `/` | admin, agent | Register new student; auto-generates QR code |
| GET | `/qr/:qrCode` | admin, agent, seller, school | Lookup by QR code value |
| GET | `/:id` | admin, agent, school | Get single student |
| PUT | `/:id` | admin, agent | Update fullName, phone, schoolName, dailyLimit |
| PATCH | `/:id/status` | admin, agent, school | Block or unblock student card |

### Transactions — `/api/transactions`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | admin, agent, seller | History; filterable by `period` (today/week/month/all), `studentId`, `type`, `search` |
| POST | `/deposit` | admin, agent | Deposit to student wallet |
| POST | `/withdraw` | admin, agent | Withdraw from student wallet (PIN required) |
| POST | `/payment` | seller | QR payment from student to seller |
| POST | `/withdraw-seller` | admin, agent | Withdraw from seller balance to agent (PIN required) |

### Admin — `/api/admin`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/logs` | admin | System audit logs; filterable by `action`, `limit` |
| POST | `/fund-agent` | admin | Transfer from admin wallet to agent wallet |
| GET | `/monitor` | admin | Full system metrics snapshot |
| POST | `/cleanup` | admin | Trigger immediate data retention cleanup |

### Dashboard — `/api/dashboard`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/stats` | admin | Totals: users, students, transactions, balance, today's volume + recent 10 transactions |
| GET | `/report?period=` | admin | Aggregated deposits/withdrawals/payments — `daily` (7 days), `weekly` (4 weeks), `monthly` (6 months) |
| GET | `/logs` | admin | Same as `/api/admin/logs` |

### Parent — `/api/parent`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/lookup?phone=` | Public | Find students by parent phone number with last 15 transactions |
| POST | `/topup` | Public | Submit top-up request (phone must match student record) |
| GET | `/topup-requests` | admin | List all top-up requests |
| PATCH | `/topup-requests/:id/approve` | admin | Approve and credit student wallet (body: `{ amount }`) |
| PATCH | `/topup-requests/:id/reject` | admin | Reject request (body: `{ note? }`) |

### Withdrawal Requests — `/api/withdrawal-requests`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | admin, agent, seller | List requests; admin sees all, others see own |
| POST | `/` | agent, seller | Submit request (must not exceed own balance) |
| PATCH | `/:id/approve` | admin | Approve — transfers balance from requester to admin |
| PATCH | `/:id/reject` | admin | Reject |

### Printer — `/api/printer`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/students` | admin, printer | Unprinted students only (print queue) |
| GET | `/students/all` | admin, printer | All students including printed |
| PATCH | `/students/:id/mark-printed` | admin, printer | Set `card_printed = true` |
| PATCH | `/students/:id/unmark-printed` | admin | Reset `card_printed = false` (reprint) |

### Events — `/api/events`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/?token=<jwt>` | Token via query param | SSE stream; keep-alive ping every 25s |

### Health — `/health`

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Returns `{ status: "ok" }` — liveness probe |

---

## Design System

- **Theme**: Futuristic dark fintech — deep navy background (`#0a0f1e`), electric blue / glowing cyan accents
- **Key components**: `GlassCard` (frosted glass panel), `NeonButton`, `NeonInput`, `MoneyDisplay` (formatted UGX with glow), `Badge` (status chips)
- **Animations**: Framer Motion — page transitions, gauge animations, card reveals, AnimatePresence for list items
- **Charts**: Recharts — bar charts for daily/weekly/monthly reports
- **PWA**: `manifest.json` + service worker; `PWAInstallPrompt` component shows deferred install banner on eligible browsers
- **Responsive**: SidebarLayout collapses to a bottom navigation bar on mobile

---

## Running the Project

```bash
# Start API server (dev mode — single process)
pnpm --filter @workspace/api-server run dev

# Start frontend
pnpm --filter @workspace/nexpay run dev

# Seed database (dev reset — wipes and re-seeds)
pnpm --filter @workspace/scripts run seed

# Run codegen after changes to openapi.yaml
pnpm --filter @workspace/api-spec run codegen

# Push DB schema changes
pnpm --filter @workspace/db run push
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | Yes | HTTP port the API server binds to |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `SESSION_SECRET` | Recommended | HMAC signing key for auth tokens (defaults to insecure fallback) |
| `NODE_ENV` | Yes | `production` enables cluster mode; anything else → single process |

---

## Known Behaviours & Implementation Notes

- **School scoping**: A school user only sees students whose `school_name` matches the school user's own `full_name` field. When creating a school user, set their `fullName` to exactly match the school name used when registering students.
- **Daily limit tracking**: `daily_spent` is checked on every payment/withdrawal. If `daily_spent_date` differs from today's reset key, it's treated as 0 (stale). The reset at 06:00 EAT zeroes it explicitly.
- **Withdrawal request approval balance transfer**: Approval deducts from the requester's wallet and adds to the approving admin's wallet. If the requester's balance is insufficient, the approval is rejected with 400.
- **Admin fund-agent**: Moves balance from admin wallet to agent wallet. Admin must have sufficient balance.
- **Seller withdrawal (transaction route)**: Agent uses their PIN to move balance from a seller's wallet into the agent's own wallet — used when physically collecting cash from a seller.
- **QR code format**: `QR-` + `randomBytes(8).toString('hex').toUpperCase()` = 16-char uppercase hex suffix.
- **Token storage**: Auth token stored in `localStorage` as `nexpay_token`. A global `window.fetch` interceptor injects `Authorization: Bearer <token>` on all `/api/` requests.
- **Legacy hash migration**: `verifyPasswordWithLegacyFallback()` detects non-bcrypt hashes (anything not starting with `$2`) and verifies with legacy SHA-256 salt `"nexpay_salt_v1"`. `verifyPinWithLegacyFallback()` falls back to direct string comparison for plaintext PINs. Both immediately re-save the hash as bcrypt on successful verification.
- **Printer card HTML**: The printer dashboard generates a full standalone HTML document (injected into a hidden iframe and triggered with `window.print()`) containing both card faces — front (student name, ID, school, NexPay branding) and back (QR code, instructions).
