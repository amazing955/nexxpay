# NexPay - Student Digital Wallet System

## Overview

NexPay is a full-stack cashless payment system for schools. Students are issued physical cards with unique QR codes for secure transactions without cash. Currency: **UGX (Ugandan Shillings)**.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Frontend**: React + Vite (Tailwind CSS, Shadcn/UI, Framer Motion, Recharts)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **QR Codes**: qrcode.react (display) + html5-qrcode (camera scan)

## Key Features

### Authentication & Security
- **Stateless HMAC-signed tokens** (survive server restarts), 24h expiry, role-based access control
- **bcrypt password/PIN hashing** (12 rounds) via `bcryptjs`
- **Legacy hash migration-on-login**: automatically upgrades SHA-256 passwords and plaintext PINs to bcrypt the first time a user logs in — no data loss, no manual intervention required
- **Account suspension**: blocked/suspended accounts cannot transact
- **Daily spending limits** and overdraft prevention

### Roles & Portals
- **Admin**: full system access — users, students, transactions, approvals, reports, system monitor
- **Agent**: deposit/withdraw student wallets (PIN required for withdrawals), submit withdrawal requests, register students
- **Seller**: QR-scan POS for student payments, submit withdrawal requests
- **School**: read-only view of their own students (scoped by school name)
- **Printer**: access to print student cards with QR codes

### Transaction Flows
- **Deposit**: agent scans/searches student → enters amount → credits balance
- **Withdraw (agent)**: agent scans/searches student → enters amount + PIN → debits balance
- **Payment (seller POS)**: seller scans student QR → enters amount → debits balance → credits seller
- **Seller withdrawal**: agent verifies seller and uses PIN to withdraw from seller's balance

### Parent Top-Up
- Parent enters phone number → system looks up matching student → shows wallet balance
- Parent clicks "Top Up Wallet" → instructions to send mobile money to **0700355037 (CLINTON ATULINDE)**
- Parent submits transaction reference → admin receives SSE notification + sidebar badge
- Admin approves (credits student balance) or rejects from `/admin/topups`

### Withdrawal Requests
- Agents and sellers submit withdrawal requests
- Admin approves/rejects with **live Web Audio API ping** + toast notification + sidebar badge counter
- Full request history per user; pending count shown in admin nav

### System Monitor (`/admin/monitor`)
- Real-time animated gauges: CPU usage, memory (RSS + heap), system load average
- Warning banners when thresholds exceeded (CPU >70% amber, >90% red; memory >80% amber, >90% red)
- Database stats: size, table row counts, live connection count
- **Data retention panel**: shows purgeable record counts per table
- **"Run Cleanup Now" button**: triggers immediate data retention cleanup
- Auto-refreshes every 5 seconds via polling

### Data Retention (Automatic daily at 06:00 EAT)
| Data | Retention Policy |
|------|-----------------|
| System logs | Deleted after **90 days** |
| Parent top-ups (resolved) | Deleted after **180 days** |
| Withdrawal requests (resolved) | Deleted after **180 days** |
| Transactions | **Never deleted** |
| Students / Users | **Never deleted** |

### Cluster Mode (Production)
- `NODE_ENV=production` → **8 worker processes** (one per core) via Node.js cluster
- Primary process relays SSE/IPC events to all workers (broadcast stays consistent across workers)
- Dead workers are automatically replaced by the primary
- Only **Worker #1** runs database seed and daily reset jobs
- Development: single-process mode

## Structure

```text
artifacts/
├── api-server/         # Express 5 API backend
│   └── src/
│       ├── index.ts    # Cluster mode entry point (primary + workers)
│       ├── lib/
│       │   ├── auth.ts            # HMAC tokens, bcrypt helpers, legacy fallback
│       │   ├── eventBus.ts        # SSE broadcast + IPC relay across workers
│       │   ├── systemLog.ts       # Audit event logging
│       │   ├── dailyReset.ts      # Daily spending-limit reset (06:00 EAT)
│       │   ├── dataRetention.ts   # Automatic data purge (runs after dailyReset)
│       │   ├── metrics.ts         # In-memory request rate tracker (5-min window)
│       │   └── seed.ts            # Auto-seed on empty DB (bcrypt hashes)
│       ├── middlewares/
│       │   └── requireAuth.ts     # RBAC middleware
│       └── routes/
│           ├── auth.ts            # Login, logout, change-password, avatar
│           ├── users.ts           # User CRUD + credential reset
│           ├── students.ts        # Student management + QR lookup
│           ├── transactions.ts    # Deposit, withdraw, payment, history
│           ├── topups.ts          # Parent top-up requests + admin approval
│           ├── withdrawalRequests.ts  # Withdrawal request management
│           ├── dashboard.ts       # Stats, reports
│           ├── admin.ts           # Logs, SSE events
│           └── monitor.ts         # System monitor stats + cleanup trigger
├── nexpay/             # React + Vite frontend (PWA with install prompt)
│   └── src/
│       ├── hooks/      # use-auth.tsx (auth context)
│       ├── components/ # SidebarLayout, FuturisticElements, UI
│       └── pages/
│           ├── Welcome.tsx
│           ├── Login.tsx
│           ├── admin/    # Dashboard, Users, Students, Transactions, Logs,
│           │             # Topups, WithdrawalRequests, Monitor
│           ├── agent/    # Dashboard, Deposit, Withdraw, Students,
│           │             # WithdrawalRequest, WithdrawalHistory
│           └── seller/   # POS, WithdrawalRequest, WithdrawalHistory
lib/
├── api-spec/           # OpenAPI 3.1 spec (openapi.yaml)
├── api-client-react/   # Generated React Query hooks (Orval)
├── api-zod/            # Generated Zod schemas (Orval)
└── db/
    └── src/schema/     # users.ts, students.ts, transactions.ts,
                        # systemLogs.ts, topupRequests.ts, withdrawalRequests.ts
scripts/
└── src/seed.ts         # Standalone DB seeder (bcrypt, run manually)
```

## User Roles & Default Credentials

| Role    | Username | Password  | PIN  |
|---------|----------|-----------|------|
| Admin   | admin    | admin123  | 1234 |
| Agent   | agent1   | agent123  | 5678 |
| Agent   | agent2   | agent123  | 9012 |
| Seller  | seller1  | seller123 | —    |
| Seller  | seller2  | seller123 | —    |
| Printer | printer1 | printer123| —    |

> These are only seeded when the database is empty. Production accounts take precedence.

## Running the Project

```bash
# Start API server (dev mode — single process)
pnpm --filter @workspace/api-server run dev

# Start frontend
pnpm --filter @workspace/nexpay run dev

# Seed database (manual, for dev)
pnpm --filter @workspace/scripts run seed

# Run codegen after OpenAPI changes
pnpm --filter @workspace/api-spec run codegen

# Push DB schema changes
pnpm --filter @workspace/db run push
```

## API Endpoints

### Auth
- `POST /api/auth/login` — Login (auto-upgrades legacy SHA-256/plaintext hashes to bcrypt)
- `GET /api/auth/me` — Current user
- `POST /api/auth/logout` — Logout
- `PATCH /api/auth/change-password` — Change own password
- `PATCH /api/auth/upload-avatar` — Upload profile avatar (base64, max ~450 KB)
- `DELETE /api/auth/avatar` — Remove avatar

### Users (admin only)
- `GET /api/users` — List all staff users
- `POST /api/users` — Create user
- `DELETE /api/users/:id` — Delete user
- `PATCH /api/users/:id/reset-credentials` — Reset password and/or PIN

### Students
- `GET /api/students` — List students (scoped for school role)
- `POST /api/students` — Register student
- `PATCH /api/students/:id` — Update student
- `DELETE /api/students/:id` — Delete student
- `GET /api/students/qr/:qrCode` — Lookup by QR code (agent/seller)
- `PATCH /api/students/:id/status` — Block/unblock student card

### Transactions
- `POST /api/transactions/deposit` — Deposit funds (agent)
- `POST /api/transactions/withdraw` — Withdraw funds (agent, PIN required)
- `POST /api/transactions/payment` — QR payment (seller)
- `POST /api/transactions/withdraw-seller` — Seller balance withdrawal (agent, PIN required)
- `GET /api/transactions` — Transaction history (filterable by period, student, type)

### Top-Ups
- `GET /api/topups/student/:phone` — Parent lookup by phone
- `POST /api/topups` — Submit top-up request (parent)
- `GET /api/topups` — List all top-up requests (admin)
- `PATCH /api/topups/:id/approve` — Approve and credit student (admin)
- `PATCH /api/topups/:id/reject` — Reject request (admin)
- `GET /api/topups/pending-count` — Unread pending count (admin)
- `GET /api/topups/events` — SSE stream for real-time notifications

### Withdrawal Requests
- `GET /api/withdrawal-requests` — List requests (scoped by role)
- `POST /api/withdrawal-requests` — Submit request (agent/seller)
- `PATCH /api/withdrawal-requests/:id/approve` — Approve (admin)
- `PATCH /api/withdrawal-requests/:id/reject` — Reject (admin)
- `GET /api/withdrawal-requests/pending-count` — Pending count for admin badge
- `GET /api/withdrawal-requests/events` — SSE stream

### Dashboard & Reports
- `GET /api/dashboard/stats` — Admin stats overview
- `GET /api/dashboard/report?period=daily|weekly|monthly` — Financial reports

### Admin
- `GET /api/admin/logs` — System audit logs
- `GET /api/admin/events` — SSE stream for admin events
- `GET /api/admin/monitor` — Live system metrics (CPU, memory, load, DB stats, retention counts)
- `POST /api/admin/cleanup` — Trigger immediate data retention cleanup

## Design System

- **Theme**: Futuristic dark fintech — deep navy background, electric blue / glowing cyan accents
- **Animations**: Framer Motion for page transitions, gauge animations, card reveals
- **PWA**: Manifest + service worker; install prompt shown to eligible users
- **Responsive**: Mobile-first sidebar collapses to bottom nav on small screens

## Important Implementation Notes

- **Legacy hash migration**: `verifyPasswordWithLegacyFallback()` in `auth.ts` detects SHA-256 hashes (non-`$2b$` prefix) and verifies with the original salt `"nexpay_salt_v1"`. `verifyPinWithLegacyFallback()` handles plaintext PINs. Both re-hash to bcrypt on successful verification.
- **SSE auth**: token passed as `?token=` query param. Keep-alive ping every 25 seconds.
- **Cluster IPC**: primary listens for `nexpay:*` events from workers and relays them to all other workers so SSE broadcasts are cluster-wide.
- **Worker #1 only**: seed (`seedIfEmpty`) and `dailyReset` + `dataRetention` only execute on worker 1 to prevent duplicate jobs.
- **Monitor thresholds**: CPU >70% amber, >90% red; Memory >80% amber, >90% red; Load > core count = warning.
- **Parent top-up payment**: Mobile money sent to **0700355037 (CLINTON ATULINDE)**. Parent phone must match student record.
