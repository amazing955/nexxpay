import { useEffect, useState, useCallback } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { GlassCard } from "@/components/ui/FuturisticElements";
import {
  Activity,
  Cpu,
  MemoryStick,
  Server,
  Database,
  Wifi,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ArrowLeftRight,
  Clock,
  Zap,
  Trash2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type MonitorData = {
  timestamp: string;
  status: "healthy" | "warning" | "critical";
  warnings: { level: "warning" | "critical"; metric: string; message: string }[];
  cpu: { percent: number; cores: number; model: string };
  memory: {
    process: { heapUsed: number; heapTotal: number; rss: number; external: number };
    system: { total: number; free: number; used: number; percent: number };
  };
  load: { avg1m: number; avg5m: number; avg15m: number; cores: number };
  uptime: { server: number; system: number; node: string; pid: number; platform: string; workerId: number | null; clusterMode: boolean; totalWorkers: number };
  requests: { total: number; perMinute: number; errors: number; errorRate: number; sseConnections: number };
  database: {
    activeConnections: number;
    avgQueryMs: number;
    dbSize: string;
    dbSizeBytes: number;
    totalTransactions: number;
    todayTransactions: number;
    totalStudentBalance: number;
    retention: {
      systemLogCount: number;
      systemLogsPurgeable: number;
      topupsPurgeable: number;
      withdrawalsPurgeable: number;
    };
  };
};

function fmtBytes(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

function fmtUptime(seconds: number) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

// Circular SVG gauge
function GaugeArc({ percent, color, label, value }: { percent: number; color: string; label: string; value: string }) {
  const r = 54;
  const circ = 2 * Math.PI * r;
  const filled = (percent / 100) * circ * 0.75; // 270° arc
  const gap = circ - filled;
  const rotation = -225; // start at bottom-left

  const gaugeColor =
    percent >= 90 ? "#f43f5e" : percent >= 70 ? "#f59e0b" : color;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-36 h-36">
        <svg viewBox="0 0 128 128" className="w-full h-full -rotate-[225deg]">
          {/* Track */}
          <circle
            cx="64" cy="64" r={r}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="10"
            strokeDasharray={`${circ * 0.75} ${circ}`}
            strokeLinecap="round"
          />
          {/* Fill */}
          <circle
            cx="64" cy="64" r={r}
            fill="none"
            stroke={gaugeColor}
            strokeWidth="10"
            strokeDasharray={`${filled} ${circ - filled}`}
            strokeLinecap="round"
            className="transition-all duration-700 ease-in-out"
            style={{ filter: `drop-shadow(0 0 6px ${gaugeColor}88)` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold font-mono" style={{ color: gaugeColor }}>{value}</span>
          <span className="text-xs text-slate-400 mt-0.5">{label}</span>
        </div>
      </div>
    </div>
  );
}

// Horizontal progress bar
function BarMetric({ label, value, max, color, unit }: { label: string; value: number; max: number; color: string; unit: string }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  const barColor = pct >= 90 ? "#f43f5e" : pct >= 80 ? "#f59e0b" : color;
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="text-slate-300 font-mono">{unit}</span>
      </div>
      <div className="h-2 rounded-full bg-white/5 overflow-hidden">
        <motion.div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: barColor, boxShadow: `0 0 8px ${barColor}66` }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}

// Stat chip
function StatChip({ label, value, icon: Icon, color }: { label: string; value: string | number; icon: any; color: string }) {
  return (
    <div className="flex items-center gap-3 bg-white/[0.03] rounded-xl px-4 py-3 border border-white/5">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0`} style={{ background: `${color}18` }}>
        <Icon className="w-4 h-4" style={{ color }} />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-slate-400 truncate">{label}</p>
        <p className="text-sm font-semibold text-white font-mono truncate">{value}</p>
      </div>
    </div>
  );
}

const STATUS_CONFIG = {
  healthy: { color: "text-emerald-400", bg: "border-emerald-500/30 bg-emerald-500/5", icon: CheckCircle2, label: "All Systems Healthy" },
  warning: { color: "text-amber-400", bg: "border-amber-500/30 bg-amber-500/5", icon: AlertTriangle, label: "Performance Warning" },
  critical: { color: "text-rose-400", bg: "border-rose-500/30 bg-rose-500/5", icon: XCircle, label: "Critical Alert" },
};

export default function AdminMonitor() {
  const [data, setData] = useState<MonitorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [cleanupMsg, setCleanupMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const fetch_data = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
    const token = localStorage.getItem("nexpay_token");
    try {
      const resp = await fetch(`${BASE}/api/admin/monitor`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) throw new Error("Failed to fetch metrics");
      const json = await resp.json();
      setData(json);
      setLastUpdated(new Date());
      setError(null);
    } catch (err: any) {
      setError(err.message ?? "Connection failed");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const runCleanup = useCallback(async () => {
    setCleaning(true);
    setCleanupMsg(null);
    const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
    const token = localStorage.getItem("nexpay_token");
    try {
      const resp = await fetch(`${BASE}/api/admin/cleanup`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await resp.json();
      if (resp.ok) {
        setCleanupMsg({ ok: true, text: "Cleanup complete — old records purged." });
        fetch_data(true);
      } else {
        setCleanupMsg({ ok: false, text: json.message ?? "Cleanup failed." });
      }
    } catch {
      setCleanupMsg({ ok: false, text: "Network error during cleanup." });
    } finally {
      setCleaning(false);
    }
  }, [fetch_data]);

  useEffect(() => {
    fetch_data();
    const interval = setInterval(() => fetch_data(), 5000);
    return () => clearInterval(interval);
  }, [fetch_data]);

  const status = data?.status ?? "healthy";
  const statusCfg = STATUS_CONFIG[status];
  const StatusIcon = statusCfg.icon;

  return (
    <SidebarLayout role="admin">
      <div className="space-y-8 max-w-7xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white flex items-center gap-3">
              <Activity className="w-8 h-8 text-primary" /> System Monitor
            </h1>
            <p className="text-muted-foreground mt-1">
              Real-time server performance and health metrics.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {lastUpdated && (
              <span className="text-xs text-slate-500 hidden sm:block">
                Updated {lastUpdated.toLocaleTimeString()}
              </span>
            )}
            <button
              onClick={() => fetch_data(true)}
              disabled={refreshing}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 text-sm text-slate-300 hover:bg-white/5 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Error state */}
        {error && (
          <GlassCard className="p-4 border-rose-500/30 bg-rose-500/5">
            <div className="flex items-center gap-3 text-rose-400">
              <XCircle className="w-5 h-5 flex-shrink-0" />
              <span className="text-sm">Failed to fetch metrics: {error}. Retrying every 5s.</span>
            </div>
          </GlassCard>
        )}

        {/* Loading skeleton */}
        {loading && !data && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <GlassCard key={i} className="p-6 animate-pulse">
                <div className="h-4 bg-white/10 rounded w-24 mb-4" />
                <div className="h-20 bg-white/5 rounded" />
              </GlassCard>
            ))}
          </div>
        )}

        {data && (
          <AnimatePresence mode="wait">
            <motion.div
              key="metrics"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              {/* Status Banner */}
              <GlassCard className={`p-4 ${statusCfg.bg}`}>
                <div className="flex items-center gap-3">
                  <StatusIcon className={`w-5 h-5 flex-shrink-0 ${statusCfg.color}`} />
                  <span className={`font-semibold ${statusCfg.color}`}>{statusCfg.label}</span>
                  <span className="ml-auto text-xs text-slate-500 hidden sm:block">
                    Auto-refresh every 5s
                  </span>
                </div>
              </GlassCard>

              {/* Warnings */}
              {data.warnings.length > 0 && (
                <div className="space-y-2">
                  {data.warnings.map((w, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm ${
                        w.level === "critical"
                          ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                          : "border-amber-500/40 bg-amber-500/10 text-amber-300"
                      }`}
                    >
                      <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                      <span className="font-semibold mr-1">[{w.metric}]</span>
                      {w.message}
                    </motion.div>
                  ))}
                </div>
              )}

              {/* CPU + Memory Gauges */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* CPU */}
                <GlassCard className="p-6">
                  <div className="flex items-center gap-2 mb-5">
                    <Cpu className="w-5 h-5 text-primary" />
                    <h2 className="font-semibold text-white">CPU Usage</h2>
                    <span className="ml-auto text-xs text-slate-500">{data.cpu.cores} cores</span>
                  </div>
                  <div className="flex justify-center mb-5">
                    <GaugeArc
                      percent={data.cpu.percent}
                      color="#00c8ff"
                      label="utilization"
                      value={`${data.cpu.percent}%`}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/10">
                    {[
                      { label: "1m Load", value: data.load.avg1m.toFixed(2) },
                      { label: "5m Load", value: data.load.avg5m.toFixed(2) },
                      { label: "15m Load", value: data.load.avg15m.toFixed(2) },
                    ].map((item) => {
                      const loadPct = Math.round((parseFloat(item.value) / data.load.cores) * 100);
                      const loadColor = loadPct >= 200 ? "text-rose-400" : loadPct >= 100 ? "text-amber-400" : "text-slate-300";
                      return (
                        <div key={item.label} className="text-center">
                          <p className="text-xs text-slate-500">{item.label}</p>
                          <p className={`text-sm font-mono font-semibold ${loadColor}`}>{item.value}</p>
                        </div>
                      );
                    })}
                  </div>
                </GlassCard>

                {/* Memory */}
                <GlassCard className="p-6">
                  <div className="flex items-center gap-2 mb-5">
                    <MemoryStick className="w-5 h-5 text-violet-400" />
                    <h2 className="font-semibold text-white">Memory Usage</h2>
                  </div>
                  <div className="flex justify-center mb-5">
                    <GaugeArc
                      percent={data.memory.system.percent}
                      color="#a855f7"
                      label="system RAM"
                      value={`${data.memory.system.percent}%`}
                    />
                  </div>
                  <div className="space-y-3 pt-4 border-t border-white/10">
                    <BarMetric
                      label="System RAM"
                      value={data.memory.system.used}
                      max={data.memory.system.total}
                      color="#a855f7"
                      unit={`${fmtBytes(data.memory.system.used)} / ${fmtBytes(data.memory.system.total)}`}
                    />
                    <BarMetric
                      label="Heap Used"
                      value={data.memory.process.heapUsed}
                      max={data.memory.process.heapTotal}
                      color="#00c8ff"
                      unit={`${fmtBytes(data.memory.process.heapUsed)} / ${fmtBytes(data.memory.process.heapTotal)}`}
                    />
                    <BarMetric
                      label="RSS (Resident)"
                      value={data.memory.process.rss}
                      max={data.memory.system.total}
                      color="#34d399"
                      unit={fmtBytes(data.memory.process.rss)}
                    />
                  </div>
                </GlassCard>
              </div>

              {/* API Requests + Database */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* API Requests */}
                <GlassCard className="p-6">
                  <div className="flex items-center gap-2 mb-5">
                    <Zap className="w-5 h-5 text-amber-400" />
                    <h2 className="font-semibold text-white">API Requests</h2>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <StatChip
                      label="Total Requests"
                      value={data.requests.total.toLocaleString()}
                      icon={ArrowLeftRight}
                      color="#00c8ff"
                    />
                    <StatChip
                      label="Req / Minute"
                      value={data.requests.perMinute}
                      icon={Activity}
                      color="#a855f7"
                    />
                    <StatChip
                      label="Total Errors"
                      value={data.requests.errors}
                      icon={XCircle}
                      color={data.requests.errors > 0 ? "#f43f5e" : "#34d399"}
                    />
                    <StatChip
                      label="Error Rate"
                      value={`${data.requests.errorRate}%`}
                      icon={AlertTriangle}
                      color={data.requests.errorRate >= 5 ? "#f43f5e" : data.requests.errorRate >= 1 ? "#f59e0b" : "#34d399"}
                    />
                    <StatChip
                      label="SSE Connections"
                      value={data.requests.sseConnections}
                      icon={Wifi}
                      color="#34d399"
                    />
                  </div>
                </GlassCard>

                {/* Database */}
                <GlassCard className="p-6">
                  <div className="flex items-center gap-2 mb-5">
                    <Database className="w-5 h-5 text-emerald-400" />
                    <h2 className="font-semibold text-white">Database</h2>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <StatChip
                      label="Active Connections"
                      value={data.database.activeConnections}
                      icon={Wifi}
                      color={data.database.activeConnections > 50 ? "#f43f5e" : "#00c8ff"}
                    />
                    <StatChip
                      label="Avg Query Time"
                      value={data.database.avgQueryMs > 0 ? `${data.database.avgQueryMs}ms` : "< 1ms"}
                      icon={Activity}
                      color={data.database.avgQueryMs > 1000 ? "#f43f5e" : "#34d399"}
                    />
                    <StatChip
                      label="DB Size"
                      value={data.database.dbSize}
                      icon={Database}
                      color="#a855f7"
                    />
                    <StatChip
                      label="Today's Txns"
                      value={data.database.todayTransactions.toLocaleString()}
                      icon={ArrowLeftRight}
                      color="#f59e0b"
                    />
                    <StatChip
                      label="Total Txns"
                      value={data.database.totalTransactions.toLocaleString()}
                      icon={ArrowLeftRight}
                      color="#00c8ff"
                    />
                    <StatChip
                      label="Student Balances"
                      value={`UGX ${(data.database.totalStudentBalance / 1000).toFixed(0)}K`}
                      icon={Zap}
                      color="#34d399"
                    />
                  </div>
                </GlassCard>
              </div>

              {/* Data Retention */}
              <GlassCard className="p-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-5">
                  <div className="flex items-center gap-2">
                    <Trash2 className="w-5 h-5 text-rose-400" />
                    <h2 className="font-semibold text-white">Data Retention</h2>
                  </div>
                  <div className="sm:ml-auto flex items-center gap-3">
                    {cleanupMsg && (
                      <span className={`text-xs font-medium ${cleanupMsg.ok ? "text-emerald-400" : "text-rose-400"}`}>
                        {cleanupMsg.ok ? <CheckCircle2 className="inline w-3.5 h-3.5 mr-1" /> : <XCircle className="inline w-3.5 h-3.5 mr-1" />}
                        {cleanupMsg.text}
                      </span>
                    )}
                    <button
                      onClick={runCleanup}
                      disabled={cleaning}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-rose-500/30 text-rose-300 hover:bg-rose-500/10 disabled:opacity-50 transition-colors"
                    >
                      <Trash2 className={`w-4 h-4 ${cleaning ? "animate-pulse" : ""}`} />
                      {cleaning ? "Cleaning..." : "Run Cleanup Now"}
                    </button>
                  </div>
                </div>

                {/* Policy legend */}
                <div className="mb-5 p-3 rounded-xl bg-white/[0.02] border border-white/5 text-xs text-slate-400 space-y-1">
                  <p><span className="text-rose-400 font-semibold">System Logs</span> — purged after <span className="text-white">90 days</span>. Runs automatically every morning at 06:00 EAT.</p>
                  <p><span className="text-amber-400 font-semibold">Resolved Requests</span> — parent top-ups &amp; withdrawal requests purged after <span className="text-white">180 days</span>. Pending ones are kept indefinitely.</p>
                  <p><span className="text-emerald-400 font-semibold">Transactions</span> — <span className="text-white">never deleted</span>. Financial records are permanent.</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white/[0.03] rounded-xl p-4 border border-white/5 space-y-1">
                    <p className="text-xs text-slate-400">System Logs Total</p>
                    <p className="text-xl font-bold font-mono text-white">{data.database.retention.systemLogCount.toLocaleString()}</p>
                  </div>
                  <div className={`rounded-xl p-4 border space-y-1 ${data.database.retention.systemLogsPurgeable > 0 ? "border-rose-500/20 bg-rose-500/5" : "border-white/5 bg-white/[0.03]"}`}>
                    <p className="text-xs text-slate-400">Logs Ready to Purge</p>
                    <p className={`text-xl font-bold font-mono ${data.database.retention.systemLogsPurgeable > 0 ? "text-rose-400" : "text-emerald-400"}`}>
                      {data.database.retention.systemLogsPurgeable.toLocaleString()}
                    </p>
                  </div>
                  <div className={`rounded-xl p-4 border space-y-1 ${data.database.retention.topupsPurgeable > 0 ? "border-amber-500/20 bg-amber-500/5" : "border-white/5 bg-white/[0.03]"}`}>
                    <p className="text-xs text-slate-400">Top-ups to Archive</p>
                    <p className={`text-xl font-bold font-mono ${data.database.retention.topupsPurgeable > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                      {data.database.retention.topupsPurgeable.toLocaleString()}
                    </p>
                  </div>
                  <div className={`rounded-xl p-4 border space-y-1 ${data.database.retention.withdrawalsPurgeable > 0 ? "border-amber-500/20 bg-amber-500/5" : "border-white/5 bg-white/[0.03]"}`}>
                    <p className="text-xs text-slate-400">Withdrawals to Archive</p>
                    <p className={`text-xl font-bold font-mono ${data.database.retention.withdrawalsPurgeable > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                      {data.database.retention.withdrawalsPurgeable.toLocaleString()}
                    </p>
                  </div>
                </div>
              </GlassCard>

              {/* Server Info */}
              <GlassCard className="p-6">
                <div className="flex items-center gap-2 mb-5">
                  <Server className="w-5 h-5 text-sky-400" />
                  <h2 className="font-semibold text-white">Server Info</h2>
                </div>
                {/* Cluster mode badge */}
                <div className={`mb-4 flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold w-fit ${
                  data.uptime.clusterMode
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                    : "border-slate-600/40 bg-white/[0.03] text-slate-400"
                }`}>
                  <Cpu className="w-3.5 h-3.5" />
                  {data.uptime.clusterMode
                    ? `Cluster Mode — ${data.uptime.totalWorkers} workers (all cores active)`
                    : "Single-process Mode (development)"}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  <StatChip
                    label="Server Uptime"
                    value={fmtUptime(data.uptime.server)}
                    icon={Clock}
                    color="#00c8ff"
                  />
                  <StatChip
                    label="System Uptime"
                    value={fmtUptime(data.uptime.system)}
                    icon={Clock}
                    color="#a855f7"
                  />
                  <StatChip
                    label="Node.js"
                    value={data.uptime.node}
                    icon={Server}
                    color="#34d399"
                  />
                  <StatChip
                    label="Platform"
                    value={data.uptime.platform}
                    icon={Cpu}
                    color="#f59e0b"
                  />
                  <StatChip
                    label={data.uptime.clusterMode ? "Worker ID" : "Process ID"}
                    value={data.uptime.clusterMode && data.uptime.workerId ? `Worker #${data.uptime.workerId}` : data.uptime.pid}
                    icon={Activity}
                    color="#6366f1"
                  />
                </div>
              </GlassCard>
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </SidebarLayout>
  );
}
