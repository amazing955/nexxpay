import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Wallet, CheckCircle2, XCircle, Clock, Phone,
  Hash, RefreshCw, AlertCircle, ChevronDown, User,
} from "lucide-react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { formatCurrency } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type TopupStatus = "pending" | "approved" | "rejected";

interface TopupRequest {
  id: number;
  studentId: number;
  studentName: string;
  parentPhone: string;
  transactionRef: string;
  status: TopupStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  reviewedByName: string | null;
}

function timeAgo(iso: string) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function StatusBadge({ status }: { status: TopupStatus }) {
  const map = {
    pending: { color: "text-amber-400", bg: "rgba(251,191,36,0.12)", border: "rgba(251,191,36,0.3)", label: "Pending" },
    approved: { color: "text-emerald-400", bg: "rgba(16,185,129,0.12)", border: "rgba(16,185,129,0.3)", label: "Approved" },
    rejected: { color: "text-rose-400", bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.3)", label: "Rejected" },
  };
  const s = map[status];
  return (
    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${s.color}`}
      style={{ background: s.bg, border: `1px solid ${s.border}` }}>
      {s.label}
    </span>
  );
}

function ApproveModal({
  request,
  onClose,
  onSuccess,
}: {
  request: TopupRequest;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const handleApprove = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { setErr("Enter a valid amount"); return; }
    setLoading(true); setErr("");
    try {
      const token = localStorage.getItem("nexpay_token");
      const res = await fetch(`${BASE}/api/parent/topup-requests/${request.id}/approve`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ amount: amt }),
      });
      const data = await res.json();
      if (res.ok) { onSuccess(); }
      else { setErr(data.message || "Failed"); }
    } catch { setErr("Network error"); }
    finally { setLoading(false); }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(6px)" }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl p-6 flex flex-col gap-4"
        style={{ background: "hsl(222 54% 8%)", border: "1px solid rgba(0,200,255,0.2)" }}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(16,185,129,0.15)", border: "1px solid rgba(16,185,129,0.3)" }}>
            <Wallet size={18} className="text-emerald-400" />
          </div>
          <div>
            <h3 className="font-bold text-white">Approve Top-Up</h3>
            <p className="text-xs text-muted-foreground">{request.studentName}</p>
          </div>
        </div>

        <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
          <p className="text-xs text-muted-foreground mb-0.5">Transaction Ref</p>
          <p className="font-mono text-primary text-xs">{request.transactionRef}</p>
        </div>

        <div>
          <label className="text-xs text-muted-foreground block mb-1.5">Amount to Credit (UGX)</label>
          <input
            type="number"
            min="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="e.g. 50000"
            autoFocus
            className="w-full rounded-xl px-4 py-3 text-white text-sm outline-none focus:ring-1 focus:ring-primary"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)" }}
          />
          {amount && !isNaN(parseFloat(amount)) && parseFloat(amount) > 0 && (
            <p className="text-xs text-emerald-400 mt-1.5 font-mono">{formatCurrency(parseFloat(amount))}</p>
          )}
        </div>

        {err && (
          <div className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-rose-400"
            style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
            <AlertCircle size={12} /> {err}
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <button onClick={onClose} className="flex-1 rounded-xl py-2.5 text-sm font-medium text-muted-foreground transition hover:text-foreground"
            style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            Cancel
          </button>
          <button onClick={handleApprove} disabled={loading}
            className="flex-1 rounded-xl py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
            style={{ background: "linear-gradient(90deg, #00c857, #00a844)" }}>
            {loading ? <span className="flex items-center justify-center gap-2"><span className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />Approving…</span> : "Approve & Credit"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function TopupRequests() {
  const [requests, setRequests] = useState<TopupRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetched, setFetched] = useState(false);
  const [filter, setFilter] = useState<TopupStatus | "all">("pending");
  const [approving, setApproving] = useState<TopupRequest | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [rejectLoading, setRejectLoading] = useState(false);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("nexpay_token");
      const res = await fetch(`${BASE}/api/parent/topup-requests`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) { setRequests(data.requests); setFetched(true); }
    } finally { setLoading(false); }
  };

  if (!fetched && !loading) fetchRequests();

  const handleReject = async (id: number) => {
    setRejectLoading(true);
    try {
      const token = localStorage.getItem("nexpay_token");
      const res = await fetch(`${BASE}/api/parent/topup-requests/${id}/reject`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ note: rejectNote }),
      });
      if (res.ok) {
        setRejectingId(null);
        setRejectNote("");
        fetchRequests();
      }
    } finally { setRejectLoading(false); }
  };

  const filtered = filter === "all" ? requests : requests.filter((r) => r.status === filter);
  const pendingCount = requests.filter((r) => r.status === "pending").length;

  return (
    <SidebarLayout role="admin">
      <AnimatePresence>
        {approving && (
          <ApproveModal
            request={approving}
            onClose={() => setApproving(null)}
            onSuccess={() => { setApproving(null); fetchRequests(); }}
          />
        )}
      </AnimatePresence>

      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-display font-bold text-white">Parent Top-Up Requests</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Review and approve mobile money top-up submissions from parents
              {pendingCount > 0 && <span className="ml-2 text-amber-400 font-semibold">· {pendingCount} pending</span>}
            </p>
          </div>
          <button onClick={fetchRequests} disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm text-muted-foreground transition hover:text-foreground hover:bg-white/5"
            style={{ border: "1px solid rgba(255,255,255,0.1)" }}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 mb-5">
          {(["all", "pending", "approved", "rejected"] as const).map((f) => {
            const count = f === "all" ? requests.length : requests.filter((r) => r.status === f).length;
            return (
              <button key={f} onClick={() => setFilter(f)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all"
                style={{
                  background: filter === f ? "rgba(0,200,255,0.15)" : "rgba(255,255,255,0.04)",
                  border: filter === f ? "1px solid rgba(0,200,255,0.4)" : "1px solid rgba(255,255,255,0.08)",
                  color: filter === f ? "#00c8ff" : "rgba(255,255,255,0.5)",
                }}>
                {f} {count > 0 && <span className="opacity-60">({count})</span>}
              </button>
            );
          })}
        </div>

        {/* List */}
        {loading && !fetched ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Wallet size={40} className="text-muted-foreground mb-4 opacity-40" />
            <p className="text-muted-foreground">No {filter === "all" ? "" : filter} top-up requests</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.map((req) => (
              <motion.div key={req.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl p-5"
                style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    {/* Student */}
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                        style={{ background: "linear-gradient(135deg, #00c8ff, #0066ff)" }}>
                        {req.studentName.charAt(0)}
                      </div>
                      <div>
                        <p className="font-semibold text-white text-sm">{req.studentName}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <Phone size={10} /> {req.parentPhone}
                        </p>
                      </div>
                    </div>

                    {/* Transaction ref */}
                    <div className="flex items-center gap-2 mb-1">
                      <Hash size={12} className="text-primary flex-shrink-0" />
                      <span className="text-sm font-mono text-primary">{req.transactionRef}</span>
                    </div>

                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock size={10} /> {timeAgo(req.createdAt)}
                      </span>
                      {req.reviewedByName && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <User size={10} /> {req.reviewedByName}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-3 flex-shrink-0">
                    <StatusBadge status={req.status as TopupStatus} />

                    {req.status === "pending" && (
                      <div className="flex gap-2">
                        <button onClick={() => setApproving(req)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-400 transition hover:opacity-80"
                          style={{ background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.3)" }}>
                          <CheckCircle2 size={12} /> Approve
                        </button>
                        <button onClick={() => { setRejectingId(req.id); setRejectNote(""); }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-400 transition hover:opacity-80"
                          style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)" }}>
                          <XCircle size={12} /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Reject form inline */}
                <AnimatePresence>
                  {rejectingId === req.id && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-3 pt-3 border-t border-white/8 flex gap-2">
                        <input
                          value={rejectNote}
                          onChange={(e) => setRejectNote(e.target.value)}
                          placeholder="Reason (optional)"
                          className="flex-1 rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:ring-1 focus:ring-rose-400"
                          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}
                        />
                        <button onClick={() => handleReject(req.id)} disabled={rejectLoading}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-400 transition hover:opacity-80 disabled:opacity-50"
                          style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)" }}>
                          {rejectLoading ? <span className="h-3 w-3 border border-rose-400 border-t-transparent rounded-full animate-spin inline-block" /> : "Confirm Reject"}
                        </button>
                        <button onClick={() => setRejectingId(null)} className="text-xs text-muted-foreground hover:text-foreground transition px-2">
                          Cancel
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {req.reviewNote && (
                  <p className="text-xs text-muted-foreground mt-2 italic">Note: {req.reviewNote}</p>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </SidebarLayout>
  );
}
