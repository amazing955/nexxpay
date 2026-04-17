import mysql from "mysql2/promise";

let pool: mysql.Pool | null = null;
let initAttempted = false;
let tablesReadyPromise: Promise<boolean> | null = null;

function getPool(): mysql.Pool | null {
  if (initAttempted) return pool;
  initAttempted = true;

  const url = process.env.MYSQL_LOGS_URL;
  if (!url) return null;

  try {
    const parsed = new URL(url.replace(/^mysql:\/\//, "mysql://"));
    const host =
      process.env.MYSQL_LOGS_HOST ||
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1"
        ? "srv1943.hstgr.io"
        : parsed.hostname);
    const user = decodeURIComponent(parsed.username);
    const password = decodeURIComponent(parsed.password);
    const database = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
    console.log(`[mysqlLog] Connecting to ${host}:${parsed.port || 3306} db=${database} user=${user}`);
    pool = mysql.createPool({
      host,
      port: parsed.port ? parseInt(parsed.port) : 3306,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 5,
      connectTimeout: 10000,
    });
    return pool;
  } catch (e) {
    console.error("[mysqlLog] Failed to create pool:", e);
    return null;
  }
}

async function ensureTables(): Promise<boolean> {
  if (!tablesReadyPromise) {
    tablesReadyPromise = _createTables();
  }
  return tablesReadyPromise;
}

async function _createTables(): Promise<boolean> {
  const p = getPool();
  if (!p) return false;
  try {
    await p.execute(`
      CREATE TABLE IF NOT EXISTS nexpay_users (
        id           INT PRIMARY KEY,
        username     VARCHAR(100) NOT NULL,
        full_name    VARCHAR(200) NOT NULL,
        role         VARCHAR(20)  NOT NULL,
        status       VARCHAR(20)  NOT NULL DEFAULT 'active',
        phone        VARCHAR(60)  NULL,
        balance      DECIMAL(12,2) NOT NULL DEFAULT 0,
        created_at   DATETIME     NOT NULL,
        updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_role (role),
        INDEX idx_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await p.execute(`
      CREATE TABLE IF NOT EXISTS nexpay_students (
        id             INT PRIMARY KEY,
        student_id     VARCHAR(100) NOT NULL,
        full_name      VARCHAR(200) NOT NULL,
        phone          VARCHAR(60)  NOT NULL,
        school_name    VARCHAR(200) NOT NULL,
        qr_code        VARCHAR(100) NOT NULL,
        balance        DECIMAL(12,2) NOT NULL DEFAULT 0,
        daily_limit    DECIMAL(12,2) NOT NULL DEFAULT 500,
        daily_spent    DECIMAL(12,2) NOT NULL DEFAULT 0,
        status         VARCHAR(20)  NOT NULL DEFAULT 'active',
        registered_by  INT          NULL,
        card_printed   TINYINT(1)   NOT NULL DEFAULT 0,
        created_at     DATETIME     NOT NULL,
        updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_school (school_name),
        INDEX idx_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await p.execute(`
      CREATE TABLE IF NOT EXISTS nexpay_transactions (
        id             INT PRIMARY KEY,
        student_id     INT          NOT NULL,
        type           VARCHAR(20)  NOT NULL,
        amount         DECIMAL(12,2) NOT NULL,
        balance_before DECIMAL(12,2) NOT NULL,
        balance_after  DECIMAL(12,2) NOT NULL,
        performed_by   INT          NOT NULL,
        note           TEXT         NULL,
        reversed       TINYINT(1)   NOT NULL DEFAULT 0,
        reversal_of    INT          NULL,
        created_at     DATETIME     NOT NULL,
        INDEX idx_student (student_id),
        INDEX idx_type (type),
        INDEX idx_performed_by (performed_by),
        INDEX idx_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await p.execute(`
      CREATE TABLE IF NOT EXISTS nexpay_parent_topups (
        id               INT PRIMARY KEY,
        student_id       INT          NOT NULL,
        student_name     VARCHAR(200) NOT NULL,
        parent_phone     VARCHAR(60)  NOT NULL,
        transaction_ref  VARCHAR(200) NOT NULL,
        status           VARCHAR(20)  NOT NULL DEFAULT 'pending',
        reviewed_by      INT          NULL,
        review_note      TEXT         NULL,
        reviewed_at      DATETIME     NULL,
        created_at       DATETIME     NOT NULL,
        updated_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_status (status),
        INDEX idx_student (student_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await p.execute(`
      CREATE TABLE IF NOT EXISTS nexpay_withdrawal_requests (
        id            INT PRIMARY KEY,
        user_id       INT          NOT NULL,
        amount        DECIMAL(12,2) NOT NULL,
        note          TEXT         NULL,
        status        VARCHAR(20)  NOT NULL DEFAULT 'pending',
        processed_by  INT          NULL,
        processed_at  DATETIME     NULL,
        created_at    DATETIME     NOT NULL,
        updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_status (status),
        INDEX idx_user (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    await p.execute(`
      CREATE TABLE IF NOT EXISTS nexpay_system_logs (
        id                INT AUTO_INCREMENT PRIMARY KEY,
        action            VARCHAR(100)  NOT NULL,
        performed_by      INT           NULL,
        performed_by_name VARCHAR(200)  NULL,
        target            VARCHAR(200)  NULL,
        details           TEXT          NULL,
        ip_address        VARCHAR(60)   NULL,
        created_at        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_action (action),
        INDEX idx_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    console.log("[mysqlLog] All 6 tables ready ✓");
    return true;
  } catch (e) {
    console.error("[mysqlLog] ensureTables error:", e);
    tablesReadyPromise = null;
    return false;
  }
}

function toDatetime(val: Date | string | null | undefined): string | null {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return d.toISOString().slice(0, 19).replace("T", " ");
}

async function run(fn: (p: mysql.Pool) => Promise<void>): Promise<void> {
  try {
    const ok = await ensureTables();
    if (!ok) return;
    const p = getPool();
    if (!p) return;
    await fn(p);
  } catch (e) {
    console.error("[mysqlLog] error:", e);
  }
}

export async function logToMySQL(params: {
  action: string;
  performedBy?: number;
  performedByName?: string;
  target?: string;
  details?: string;
  ipAddress?: string;
}): Promise<void> {
  run(async (p) => {
    await p.execute(
      `INSERT INTO nexpay_system_logs
         (action, performed_by, performed_by_name, target, details, ip_address)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        params.action,
        params.performedBy ?? null,
        params.performedByName ?? null,
        params.target ?? null,
        params.details ?? null,
        params.ipAddress ?? null,
      ]
    );
  });
}

export async function syncUser(user: {
  id: number;
  username: string;
  fullName: string;
  role: string;
  status: string;
  phone?: string | null;
  balance: string | number;
  createdAt: Date | string;
}): Promise<void> {
  run(async (p) => {
    const balance = parseFloat(String(user.balance || "0"));
    await p.execute(
      `INSERT INTO nexpay_users (id, username, full_name, role, status, phone, balance, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         username=VALUES(username),
         full_name=VALUES(full_name),
         role=VALUES(role),
         status=VALUES(status),
         phone=VALUES(phone),
         balance=VALUES(balance)`,
      [
        user.id,
        user.username,
        user.fullName,
        user.role,
        user.status,
        user.phone ?? null,
        balance,
        toDatetime(user.createdAt),
      ]
    );
  });
}

export async function syncStudent(student: {
  id: number;
  studentId: string;
  fullName: string;
  phone: string;
  schoolName: string;
  qrCode: string;
  balance: string | number;
  dailyLimit: string | number;
  dailySpent: string | number;
  status: string;
  registeredBy?: number | null;
  cardPrinted?: boolean;
  createdAt: Date | string;
}): Promise<void> {
  run(async (p) => {
    await p.execute(
      `INSERT INTO nexpay_students
         (id, student_id, full_name, phone, school_name, qr_code, balance, daily_limit, daily_spent, status, registered_by, card_printed, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         student_id=VALUES(student_id),
         full_name=VALUES(full_name),
         phone=VALUES(phone),
         school_name=VALUES(school_name),
         qr_code=VALUES(qr_code),
         balance=VALUES(balance),
         daily_limit=VALUES(daily_limit),
         daily_spent=VALUES(daily_spent),
         status=VALUES(status),
         registered_by=VALUES(registered_by),
         card_printed=VALUES(card_printed)`,
      [
        student.id,
        student.studentId,
        student.fullName,
        student.phone,
        student.schoolName,
        student.qrCode,
        parseFloat(String(student.balance || "0")),
        parseFloat(String(student.dailyLimit || "500")),
        parseFloat(String(student.dailySpent || "0")),
        student.status,
        student.registeredBy ?? null,
        student.cardPrinted ? 1 : 0,
        toDatetime(student.createdAt),
      ]
    );
  });
}

export async function syncTransaction(tx: {
  id: number;
  studentId: number;
  type: string;
  amount: string | number;
  balanceBefore: string | number;
  balanceAfter: string | number;
  performedBy: number;
  note?: string | null;
  reversed?: boolean;
  reversalOf?: number | null;
  createdAt: Date | string;
}): Promise<void> {
  run(async (p) => {
    await p.execute(
      `INSERT INTO nexpay_transactions
         (id, student_id, type, amount, balance_before, balance_after, performed_by, note, reversed, reversal_of, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         reversed=VALUES(reversed),
         reversal_of=VALUES(reversal_of)`,
      [
        tx.id,
        tx.studentId,
        tx.type,
        parseFloat(String(tx.amount)),
        parseFloat(String(tx.balanceBefore)),
        parseFloat(String(tx.balanceAfter)),
        tx.performedBy,
        tx.note ?? null,
        tx.reversed ? 1 : 0,
        tx.reversalOf ?? null,
        toDatetime(tx.createdAt),
      ]
    );
  });
}

export async function syncParentTopup(topup: {
  id: number;
  studentId: number;
  studentName: string;
  parentPhone: string;
  transactionRef: string;
  status: string;
  reviewedBy?: number | null;
  reviewNote?: string | null;
  reviewedAt?: Date | string | null;
  createdAt: Date | string;
}): Promise<void> {
  run(async (p) => {
    await p.execute(
      `INSERT INTO nexpay_parent_topups
         (id, student_id, student_name, parent_phone, transaction_ref, status, reviewed_by, review_note, reviewed_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         status=VALUES(status),
         reviewed_by=VALUES(reviewed_by),
         review_note=VALUES(review_note),
         reviewed_at=VALUES(reviewed_at)`,
      [
        topup.id,
        topup.studentId,
        topup.studentName,
        topup.parentPhone,
        topup.transactionRef,
        topup.status,
        topup.reviewedBy ?? null,
        topup.reviewNote ?? null,
        toDatetime(topup.reviewedAt),
        toDatetime(topup.createdAt),
      ]
    );
  });
}

export async function syncWithdrawal(req: {
  id: number;
  userId: number;
  amount: string | number;
  note?: string | null;
  status: string;
  processedBy?: number | null;
  processedAt?: Date | string | null;
  createdAt: Date | string;
}): Promise<void> {
  run(async (p) => {
    await p.execute(
      `INSERT INTO nexpay_withdrawal_requests
         (id, user_id, amount, note, status, processed_by, processed_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         status=VALUES(status),
         processed_by=VALUES(processed_by),
         processed_at=VALUES(processed_at)`,
      [
        req.id,
        req.userId,
        parseFloat(String(req.amount)),
        req.note ?? null,
        req.status,
        req.processedBy ?? null,
        toDatetime(req.processedAt),
        toDatetime(req.createdAt),
      ]
    );
  });
}
