import { useState } from "react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { NeonButton, GlassCard, Badge } from "@/components/ui/FuturisticElements";
import {
  Hexagon, Phone, Search, ArrowRight, ShoppingCart,
  TrendingUp, Wallet, AlertCircle, ChevronDown, ChevronUp,
  ArrowDownLeft, ArrowUpRight, CreditCard, Plus, X, CheckCircle2, Copy, Hash
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const TOPUP_PHONE = "0700355037";
const TOPUP_NAME = "CLINTON ATULINDE";

function formatUGX(amount: string | number) {
  const n = parseFloat(String(amount));
  return `UGX ${n.toLocaleString("en-UG", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function formatDate(d: string | Date) {
  return new Date(d).toLocaleString("en-UG", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}

type Transaction = {
  id: number;
  type: "deposit" | "withdraw" | "payment";
  amount: string;
  balanceAfter: string;
  note: string | null;
  createdAt: string;
  performedByName: string;
};

type StudentResult = {
  id: number;
  studentId: string;
  fullName: string;
  schoolName: string;
  balance: string;
  dailySpent: string;
  dailyLimit: string;
  status: "active" | "blocked";
  recentTransactions: Transaction[];
};

const txIcon = (type: string) => {
  if (type === "deposit") return <ArrowDownLeft className="w-4 h-4 text-emerald-400" />;
  if (type === "withdraw") return <ArrowUpRight className="w-4 h-4 text-rose-400" />;
  return <ShoppingCart className="w-4 h-4 text-sky-400" />;
};

const txColor = (type: string) => {
  if (type === "deposit") return "text-emerald-400";
  if (type === "withdraw") return "text-rose-400";
  return "text-sky-400";
};

function TopupForm({ student, parentPhone, onClose }: { student: StudentResult; parentPhone: string; onClose: () => void }) {
  const [ref, setRef] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyPhone = () => {
    navigator.clipboard.writeText(TOPUP_PHONE).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ref.trim()) { setErr("Please enter the transaction ID from your mobile money receipt"); return; }
    setLoading(true); setErr("");
    try {
      const res = await fetch(`${BASE}/api/parent/topup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: student.id, transactionRef: ref.trim(), parentPhone }),
      });
      const data = await res.json();
      if (res.ok) { setDone(true); }
      else { setErr(data.message || "Submission failed. Please try again."); }
    } catch { setErr("Could not reach the server."); }
    finally { setLoading(false); }
  };

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="mt-4 pt-4 border-t border-white/10">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold text-white flex items-center gap-2">
            <Wallet className="w-4 h-4 text-primary" />
            Top Up — {student.fullName}
          </p>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {done ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center gap-3 py-4 text-center"
          >
            <div className="w-12 h-12 rounded-full flex items-center justify-center"
              style={{ background: "rgba(16,185,129,0.15)", border: "1px solid rgba(16,185,129,0.4)" }}>
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
            </div>
            <p className="text-sm font-semibold text-white">Request Submitted!</p>
            <p className="text-xs text-muted-foreground max-w-xs">
              Admin will verify your mobile money transaction and credit {student.fullName}'s wallet shortly.
            </p>
            <button onClick={onClose}
              className="mt-1 text-xs text-primary hover:underline transition-colors">
              Close
            </button>
          </motion.div>
        ) : (
          <>
            {/* Payment instructions */}
            <div className="rounded-xl p-4 mb-4"
              style={{ background: "rgba(0,200,255,0.05)", border: "1px solid rgba(0,200,255,0.2)" }}>
              <p className="text-xs text-primary font-semibold uppercase tracking-wider mb-2">Step 1 — Send Mobile Money</p>
              <p className="text-xs text-muted-foreground mb-3">
                Use MTN Mobile Money or Airtel Money to send the top-up amount to:
              </p>
              <div className="flex items-center justify-between rounded-lg px-3 py-2 mb-2"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
                <div>
                  <p className="text-xs text-muted-foreground">Number</p>
                  <p className="text-base font-mono font-bold text-white">{TOPUP_PHONE}</p>
                </div>
                <button onClick={copyPhone}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all"
                  style={{
                    background: copied ? "rgba(16,185,129,0.15)" : "rgba(255,255,255,0.06)",
                    border: copied ? "1px solid rgba(16,185,129,0.4)" : "1px solid rgba(255,255,255,0.1)",
                    color: copied ? "#34d399" : "rgba(255,255,255,0.5)",
                  }}>
                  <Copy className="w-3 h-3" />
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>
              <div className="rounded-lg px-3 py-2"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
                <p className="text-xs text-muted-foreground">Name</p>
                <p className="text-sm font-semibold text-white">{TOPUP_NAME}</p>
              </div>
            </div>

            {/* Reference submission */}
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground block mb-1.5 flex items-center gap-1.5">
                  <Hash className="w-3 h-3" />
                  Step 2 — Enter Transaction ID from Receipt
                </label>
                <input
                  type="text"
                  value={ref}
                  onChange={(e) => setRef(e.target.value)}
                  placeholder="e.g. 1234567890"
                  className="w-full rounded-xl px-4 py-3 text-white text-sm font-mono outline-none focus:ring-1 focus:ring-primary transition-all"
                  style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)" }}
                />
              </div>

              {err && (
                <div className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-rose-400"
                  style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  {err}
                </div>
              )}

              <button type="submit" disabled={loading || !ref.trim()}
                className="w-full rounded-xl py-3 text-sm font-semibold text-white transition-all hover:opacity-90 disabled:opacity-40"
                style={{ background: "linear-gradient(90deg, #0066ff, #00c8ff)" }}>
                {loading
                  ? <span className="flex items-center justify-center gap-2">
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Submitting…
                  </span>
                  : "Submit Top-Up Request"}
              </button>
              <p className="text-xs text-muted-foreground text-center">
                Admin will verify and credit the wallet within minutes.
              </p>
            </form>
          </>
        )}
      </div>
    </motion.div>
  );
}

function StudentCard({ student, parentPhone }: { student: StudentResult; parentPhone: string }) {
  const [showAll, setShowAll] = useState(false);
  const [topupOpen, setTopupOpen] = useState(false);
  const balance = parseFloat(student.balance);
  const spent = parseFloat(student.dailySpent);
  const limit = parseFloat(student.dailyLimit);
  const pct = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
  const txList = showAll ? student.recentTransactions : student.recentTransactions.slice(0, 5);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 80 }}
    >
      <GlassCard className="p-0 overflow-hidden border border-white/10">
        {/* Card header strip */}
        <div className="relative bg-gradient-to-r from-primary/30 via-secondary/20 to-primary/10 px-6 pt-6 pb-4">
          <div className="absolute inset-0 bg-[url('/images/hero-bg.png')] bg-cover bg-center opacity-10 mix-blend-screen" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Student</p>
              <h2 className="text-xl font-display font-bold text-white">{student.fullName}</h2>
              <p className="text-sm text-muted-foreground mt-0.5">{student.schoolName}</p>
              <p className="text-xs text-muted-foreground mt-0.5 font-mono">{student.studentId}</p>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="text-xs text-muted-foreground uppercase tracking-widest mb-1">Balance</p>
              <p className={`text-2xl font-display font-black ${student.status === "blocked" ? "text-rose-400" : "text-gradient"}`}>
                {formatUGX(balance)}
              </p>
              <div className="mt-1">
                <Badge variant={student.status === "active" ? "success" : "danger"}>
                  {student.status === "active" ? "Active" : "Blocked"}
                </Badge>
              </div>
            </div>
          </div>

          {/* Daily limit progress */}
          <div className="relative mt-4">
            <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
              <span className="flex items-center gap-1"><TrendingUp className="w-3 h-3" /> Daily Spent</span>
              <span>{formatUGX(spent)} / {formatUGX(limit)}</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className={`h-full rounded-full ${pct >= 90 ? "bg-rose-500" : pct >= 60 ? "bg-amber-400" : "bg-primary"}`}
              />
            </div>
            <p className="text-right text-xs text-muted-foreground mt-1">
              {formatUGX(limit - spent)} remaining today
            </p>
          </div>

          {/* Top Up button */}
          <div className="relative mt-4">
            <button
              onClick={() => setTopupOpen((v) => !v)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all hover:opacity-90"
              style={{
                background: topupOpen ? "rgba(0,200,255,0.08)" : "linear-gradient(90deg, rgba(0,102,255,0.8), rgba(0,200,255,0.8))",
                border: topupOpen ? "1px solid rgba(0,200,255,0.4)" : "none",
                color: topupOpen ? "#00c8ff" : "#fff",
              }}
            >
              {topupOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {topupOpen ? "Cancel" : "Top Up Wallet"}
            </button>
          </div>
        </div>

        {/* Top up form */}
        <AnimatePresence>
          {topupOpen && (
            <div className="px-6">
              <TopupForm student={student} parentPhone={parentPhone} onClose={() => setTopupOpen(false)} />
            </div>
          )}
        </AnimatePresence>

        {/* Transactions */}
        <div className="px-6 py-4">
          <p className="text-xs text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-2">
            <CreditCard className="w-3.5 h-3.5" /> Recent Transactions
          </p>
          {student.recentTransactions.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No transactions yet</p>
          ) : (
            <div className="space-y-2">
              {txList.map((tx) => (
                <motion.div
                  key={tx.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-white/5 border border-white/5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
                      {txIcon(tx.type)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm text-white capitalize">{tx.type}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {tx.note || tx.performedByName} · {formatDate(tx.createdAt)}
                      </p>
                    </div>
                  </div>
                  <p className={`text-sm font-mono font-semibold flex-shrink-0 ${txColor(tx.type)}`}>
                    {tx.type === "deposit" ? "+" : "-"}{formatUGX(tx.amount)}
                  </p>
                </motion.div>
              ))}
            </div>
          )}

          {student.recentTransactions.length > 5 && (
            <button
              onClick={() => setShowAll((v) => !v)}
              className="mt-3 w-full text-xs text-muted-foreground hover:text-primary flex items-center justify-center gap-1 transition-colors"
            >
              {showAll ? <><ChevronUp className="w-3 h-3" /> Show less</> : <><ChevronDown className="w-3 h-3" /> Show all {student.recentTransactions.length} transactions</>}
            </button>
          )}
        </div>
      </GlassCard>
    </motion.div>
  );
}

export default function Welcome() {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<StudentResult[] | null>(null);
  const [searchedPhone, setSearchedPhone] = useState("");

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!phone.trim()) return;
    setLoading(true);
    setError(null);
    setResults(null);
    try {
      const res = await fetch(`${BASE}/api/parent/lookup?phone=${encodeURIComponent(phone.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Something went wrong. Please try again.");
        return;
      }
      setSearchedPhone(phone.trim());
      setResults(data.students);
    } catch {
      setError("Could not reach the server. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setResults(null);
    setError(null);
    setPhone("");
    setSearchedPhone("");
  }

  return (
    <div className="min-h-screen bg-background flex flex-col relative overflow-hidden">
      {/* Background FX */}
      <div className="absolute inset-0 bg-[url('/images/hero-bg.png')] bg-cover bg-center opacity-20 mix-blend-screen pointer-events-none" />
      <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-transparent to-background/95 pointer-events-none" />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-secondary/10 rounded-full blur-[100px] pointer-events-none" />

      {/* Navbar */}
      <nav className="relative z-10 w-full p-5 flex justify-between items-center max-w-4xl mx-auto w-full">
        <div className="flex items-center gap-2">
          <Hexagon className="w-7 h-7 text-primary animate-pulse" />
          <span className="font-display font-bold text-xl text-gradient">NEXPAY</span>
        </div>
        <Link href="/login">
          <NeonButton variant="ghost" className="text-sm px-4 py-2">
            Staff Login
          </NeonButton>
        </Link>
      </nav>

      {/* Main content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-start px-4 pb-16 max-w-2xl mx-auto w-full">
        <AnimatePresence mode="wait">
          {!results ? (
            <motion.div
              key="form"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.5 }}
              className="w-full"
            >
              {/* Hero text */}
              <div className="text-center mt-10 mb-10">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.1, duration: 0.6 }}
                  className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/20 border border-primary/30 mb-6"
                >
                  <Wallet className="w-8 h-8 text-primary" />
                </motion.div>
                <h1 className="text-4xl md:text-5xl font-display font-black text-white leading-tight">
                  Parent <span className="text-gradient">Portal</span>
                </h1>
                <p className="mt-4 text-muted-foreground text-lg max-w-md mx-auto">
                  Enter your registered phone number to view your child's wallet balance and spending activity.
                </p>
              </div>

              {/* Phone lookup form */}
              <GlassCard className="p-8">
                <form onSubmit={handleLookup} className="space-y-5">
                  <div>
                    <label className="block text-sm text-muted-foreground mb-2 flex items-center gap-2">
                      <Phone className="w-4 h-4" /> Parent / Guardian Phone Number
                    </label>
                    <div className="relative">
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. 0700123456"
                        autoFocus
                        className="w-full bg-white/5 border border-white/15 rounded-xl px-4 py-3.5 text-white placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all text-lg font-mono"
                      />
                    </div>
                  </div>

                  <NeonButton
                    type="submit"
                    disabled={loading || !phone.trim()}
                    className="w-full py-3.5 text-base flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <><Search className="w-4 h-4" /> Check Wallet</>
                    )}
                  </NeonButton>

                  <AnimatePresence>
                    {error && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="flex items-center gap-3 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm"
                      >
                        <AlertCircle className="w-4 h-4 flex-shrink-0" />
                        {error}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </form>
              </GlassCard>

              {/* Info strip */}
              <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Real-time balance
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                  Spending history
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
                  Top-up wallet
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="w-full mt-8"
            >
              {/* Result header */}
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-lg font-display font-bold text-white">
                    {results.length === 1 ? "Student Wallet" : `${results.length} Students Found`}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-0.5 font-mono">{searchedPhone}</p>
                </div>
                <button
                  onClick={handleReset}
                  className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  <ArrowRight className="w-4 h-4 rotate-180" /> New Search
                </button>
              </div>

              <div className="space-y-5">
                {results.map((student) => (
                  <StudentCard key={student.id} student={student} parentPhone={searchedPhone} />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
