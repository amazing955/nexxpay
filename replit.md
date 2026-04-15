# NexPay - Student Digital Wallet System

## Overview

NexPay is a full-stack cashless payment system for schools. Students are issued physical cards with unique QR codes for secure transactions without cash.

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

- **Roles**: admin, agent, seller, school
- **Withdrawal requests**: agents and sellers can request withdrawals; admin approves/rejects with live sound notifications and badge counter in sidebar
- **School portal**: school users see only their own students (read-only view, scoped by school name)
- **Admin Users**: supports creating admin, agent, seller, and school accounts
- **Seller POS**: QR scan → payment + withdrawal request form + request history
- **Agent dashboard**: deposit/withdraw student wallets, seller withdrawals, withdrawal request form + request history
- **Withdrawal notifications**: Web Audio API ping + toast on new pending requests (admin only, polls every 8s)
- **Parent top-up**: Parents enter phone → see student wallet → click "Top Up Wallet" → instructions to send mobile money to 0700355037 (CLINTON ATULINDE) → submit transaction ref → admin receives SSE notification + sidebar badge + `/admin/topups` page to approve (credits balance) or reject

## Structure

```text
artifacts/
├── api-server/         # Express 5 API backend
│   └── src/
│       ├── lib/        # auth.ts (HMAC tokens), systemLog.ts (event logging)
│       ├── middlewares/ # requireAuth.ts (RBAC middleware)
│       └── routes/     # auth, users, students, transactions, dashboard, admin
├── nexpay/             # React + Vite frontend
│   └── src/
│       ├── hooks/      # use-auth.tsx (auth context)
│       ├── components/ # SidebarLayout, FuturisticElements, UI
│       └── pages/      # Welcome, Login, admin/*, agent/*, seller/*
lib/
├── api-spec/           # OpenAPI 3.1 spec (openapi.yaml)
├── api-client-react/   # Generated React Query hooks
├── api-zod/            # Generated Zod schemas
└── db/
    └── src/schema/     # users.ts, students.ts, transactions.ts, systemLogs.ts
scripts/
└── src/seed.ts         # Database seeder
```

## User Roles & Test Credentials

| Role   | Username | Password    | PIN  |
|--------|----------|-------------|------|
| Admin  | admin    | admin123    | 1234 |
| Agent  | agent1   | agent123    | 5678 |
| Agent  | agent2   | agent123    | 9012 |
| Seller | seller1  | seller123   | -    |
| Seller | seller2  | seller123   | -    |

## Key Features

- **Authentication**: Stateless HMAC-signed tokens (survive server restarts), role-based access control
- **QR Code System**: Auto-generated unique QR codes per student; camera scanning for seller POS and agent transactions
- **Agent QR Scan Flow**: Agent scans card QR (or manual search) → student identified → proceed to deposit/withdraw with PIN
- **Transactions**: Deposit (agent via QR scan), Withdraw (agent via QR scan + PIN required), Payment (seller via QR)
- **Security**: Daily spending limits, overdraft prevention, account suspension
- **Admin Dashboard**: Stats overview, transaction history, user/student management, reports (daily/weekly/monthly)
- **Admin Credential Reset**: Admin can reset password and/or PIN for any agent or seller
- **Transaction Filtering**: Filter by period (Today, Last 7 Days, Last 30 Days, All Time) with summary totals
- **System Logs**: Full audit trail of logins, failed logins, deposits, withdrawals, payments, user creation/deletion, credential resets
- **Agent Dashboard**: QR card scan + manual search, register students, top up/withdraw balances
- **Seller POS**: QR scanner via camera, payment confirmation

## Running the Project

```bash
# Start API server
pnpm --filter @workspace/api-server run dev

# Start frontend
pnpm --filter @workspace/nexpay run dev

# Seed database
pnpm --filter @workspace/scripts run seed

# Run codegen after OpenAPI changes
pnpm --filter @workspace/api-spec run codegen

# Push DB schema changes
pnpm --filter @workspace/db run push
```

## API Endpoints

- `POST /api/auth/login` — Login
- `GET /api/auth/me` — Current user
- `GET/POST /api/users` — User management (admin)
- `PATCH /api/users/:id/reset-credentials` — Reset password/PIN for agent or seller (admin)
- `GET/POST /api/students` — Student management
- `GET /api/students/qr/:qrCode` — Lookup by QR (agent/seller)
- `POST /api/transactions/deposit` — Deposit funds
- `POST /api/transactions/withdraw` — Withdraw funds (PIN required)
- `POST /api/transactions/payment` — QR payment (seller)
- `GET /api/transactions?period=today|week|month` — Filtered transactions
- `GET /api/dashboard/stats` — Admin stats
- `GET /api/dashboard/report?period=daily|weekly|monthly` — Reports
- `GET /api/admin/logs` — System audit logs (admin only)
