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

## Structure

```text
artifacts/
├── api-server/         # Express 5 API backend
│   └── src/
│       ├── lib/        # auth.ts (session mgmt, password hashing)
│       ├── middlewares/ # requireAuth.ts (RBAC middleware)
│       └── routes/     # auth, users, students, transactions, dashboard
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
    └── src/schema/     # users.ts, students.ts, transactions.ts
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

- **Authentication**: JWT-style sessions (in-memory token store), role-based access control
- **QR Code System**: Auto-generated unique QR codes per student; camera scanning for seller POS
- **Transactions**: Deposit (agent), Withdraw (agent + PIN required), Payment (seller via QR)
- **Security**: Daily spending limits, overdraft prevention, account suspension
- **Admin Dashboard**: Stats overview, transaction history, user/student management, reports (daily/weekly/monthly)
- **Agent Dashboard**: Register students, top up/withdraw balances, view histories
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
- `GET/POST /api/students` — Student management
- `GET /api/students/qr/:qrCode` — Lookup by QR (seller)
- `POST /api/transactions/deposit` — Deposit funds
- `POST /api/transactions/withdraw` — Withdraw funds (PIN required)
- `POST /api/transactions/payment` — QR payment (seller)
- `GET /api/dashboard/stats` — Admin stats
- `GET /api/dashboard/report?period=daily|weekly|monthly` — Reports
