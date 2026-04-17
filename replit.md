# NexPay — Student Digital Wallet System

## Overview

NexPay is a comprehensive cashless payment system designed for schools in Uganda. It aims to modernize school transactions by issuing students QR-embedded physical cards, enabling cashless purchases. Parents can remotely load funds, on-site agents manage student wallets, and sellers accept QR-scan payments. The system handles all transactions in Ugandan Shillings (UGX). The project envisions a future where schools operate entirely cash-free, offering convenience, security, and detailed financial tracking for all stakeholders. This system addresses the inefficiencies and security risks associated with cash handling in school environments, providing a robust and user-friendly digital alternative.

## User Preferences

I prefer iterative development with clear communication on significant changes. Ask before making major architectural decisions or large-scale code refactors. I appreciate detailed explanations for complex features or choices. Please ensure all code is well-documented, especially API endpoints and database schema changes.

## System Architecture

NexPay is built as a full-stack monorepo using `pnpm workspaces`. The backend API is developed with `Node.js 24` and `Express 5`, utilizing `TypeScript 5.9`. Data persistence is managed by `PostgreSQL` with `Drizzle ORM`. The frontend is a `React` PWA built with `Vite`, styled using `Tailwind CSS` and `Shadcn/UI`, and enhanced with `Framer Motion` for animations. `Zod` is used for schema validation, and `Orval` generates API clients and Zod schemas from an `OpenAPI 3.1` specification, which serves as the single source of truth for API contracts. Routing on the frontend is handled by `Wouter`.

Key architectural decisions include:
- **Monorepo Structure**: Facilitates shared types and code generation across API and frontend.
- **Role-Based Access Control (RBAC)**: Implemented via HMAC-signed JWTs with specific roles (`admin`, `agent`, `seller`, `school`, `printer`), ensuring granular access to functionalities.
- **Real-time Eventing**: Server-Sent Events (SSE) provide live updates across the application, crucial for notifications (e.g., withdrawal requests, top-ups) and data synchronization. A cluster-aware event bus ensures events are broadcast to all connected clients regardless of the worker process.
- **Secure Authentication**: Passwords and PINs are hashed with `bcryptjs` (12 rounds). A legacy migration mechanism automatically upgrades older SHA-256 hashes and plaintext PINs to bcrypt upon successful login.
- **Cluster Mode (Production)**: The API server runs in cluster mode using all available CPU cores, with a primary process managing IPC for event broadcasting and worker management.
- **Automated Jobs**: Daily spending limit resets and data retention policies are managed by scheduled jobs running on a designated worker process, ensuring data integrity and system hygiene.
- **UI/UX Design**: A "futuristic dark fintech" theme with deep navy backgrounds and electric blue accents. Custom components like `GlassCard`, `NeonButton`, and `MoneyDisplay` enhance the visual experience. `Framer Motion` is used for smooth transitions and animations.
- **PWA Capabilities**: The frontend is a Progressive Web App, offering installability and offline capabilities.
- **QR Code Integration**: `qrcode.react` for rendering student QR codes and `html5-qrcode` for scanning them via camera.

Core features include:
- **Student Wallet Management**: Deposit, withdrawal, and payment functionalities with daily spending limits.
- **Parent Top-Up System**: Parents can initiate top-up requests via phone, which are approved by admins.
- **Staff Wallet Management**: Agents and sellers have their own balances, enabling agent funding of sellers and agent-mediated seller withdrawals.
- **Withdrawal Request Workflow**: Agents/sellers can submit withdrawal requests for their balances, requiring admin approval.
- **Student Card Printing**: A dedicated workflow for printing physical student cards with QR codes, including tracking printed status.
- **System Monitoring**: An admin dashboard (`/admin/monitor`) provides real-time system health metrics, including CPU, memory, database performance, and error rates, with configurable warning thresholds.
- **Audit Logging**: `system_logs` tracks critical actions and events for accountability.

- **Dual-Database Mirroring**: Every write operation is dual-written to both PostgreSQL (primary) and an external Hostinger MySQL database (mirror). PostgreSQL serves all reads; MySQL receives fire-and-forget async writes covering all 6 tables: `nexpay_users`, `nexpay_students`, `nexpay_transactions`, `nexpay_parent_topups`, `nexpay_withdrawal_requests`, `nexpay_system_logs`. The MySQL mirror enables external monitoring via phpMyAdmin. Implemented in `artifacts/api-server/src/lib/mysqlLog.ts`.

## External Dependencies

- **PostgreSQL**: Primary database for all application data (reads + writes).
- **MySQL (Hostinger)**: External mirror database for all entities. Tables auto-created on first connection. Accessible via phpMyAdmin at `nexpaydb.nextsolutionz.tech`. Secret: `MYSQL_LOGS_URL`. User: `u536273538_neypay`, DB: `u536273538_nexpay`.
- **Drizzle ORM**: TypeScript ORM for interacting with PostgreSQL.
- **mysql2**: Node.js MySQL client for the Hostinger mirror writes.
- **Pino**: Structured logger for API server.
- **qrcode.react**: React component for rendering QR codes.
- **html5-qrcode**: Library for scanning QR codes using a camera.
- **Recharts**: React charting library for data visualization in reports.
- **bcryptjs**: Password hashing library.
- **MTN/Airtel Money (conceptual)**: For parent top-up functionality, the system guides parents to make payments to a specific mobile money number (CLINTON ATULINDE 0700355037), and then parents submit a transaction reference for verification. This is an integration point with external mobile money services, though not directly an API call within the current system description.