import mysql from "mysql2/promise";

let pool: mysql.Pool | null = null;
let initAttempted = false;
let tableReady = false;

function getPool(): mysql.Pool | null {
  if (initAttempted) return pool;
  initAttempted = true;

  const url = process.env.MYSQL_LOGS_URL;
  if (!url) return null;

  try {
    const parsed = new URL(url.replace(/^mysql:\/\//, "mysql://"));
    // Override localhost with the real external hostname
    const host = process.env.MYSQL_LOGS_HOST || (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" ? "srv1943.hstgr.io" : parsed.hostname);
    // Decode percent-encoded characters (e.g. @ in password becomes %40 after URL parsing)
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

async function ensureTable(): Promise<boolean> {
  if (tableReady) return true;
  const p = getPool();
  if (!p) return false;
  try {
    await p.execute(`
      CREATE TABLE IF NOT EXISTS nexpay_system_logs (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        action      VARCHAR(100)  NOT NULL,
        performed_by     INT           NULL,
        performed_by_name VARCHAR(200) NULL,
        target      VARCHAR(200)  NULL,
        details     TEXT          NULL,
        ip_address  VARCHAR(60)   NULL,
        created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_action (action),
        INDEX idx_created_at (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    tableReady = true;
    console.log("[mysqlLog] Connected and table ready ✓");
    return true;
  } catch (e) {
    console.error("[mysqlLog] ensureTable error:", e);
    return false;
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
  try {
    const ok = await ensureTable();
    if (!ok) return;
    const p = getPool();
    if (!p) return;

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
  } catch (e) {
    console.error("[mysqlLog] insert error:", e);
  }
}
