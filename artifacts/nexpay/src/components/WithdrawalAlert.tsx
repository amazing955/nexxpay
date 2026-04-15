import { motion, AnimatePresence } from "framer-motion";
import { BellRing, BellOff, ArrowUpFromLine, X } from "lucide-react";
import { Link } from "wouter";
import { useWithdrawalAlert } from "@/hooks/use-withdrawal-alert";
import { formatCurrency } from "@/lib/utils";

function timeAgo(iso: string) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export function WithdrawalAlert({ enabled }: { enabled: boolean }) {
  const { ringing, muteRequest } = useWithdrawalAlert(enabled);

  return (
    <div className="fixed bottom-4 right-4 z-[200] flex flex-col gap-2 max-w-xs w-full pointer-events-none">
      <AnimatePresence mode="popLayout">
        {ringing.map((req) => (
          <motion.div
            key={req.id}
            layout
            initial={{ opacity: 0, x: 80, scale: 0.92 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 80, scale: 0.9 }}
            transition={{ type: "spring", damping: 22, stiffness: 260 }}
            className="pointer-events-auto rounded-2xl overflow-hidden"
            style={{
              background: "linear-gradient(135deg, #0d1a3a 0%, #071020 100%)",
              border: "1px solid rgba(251,191,36,0.4)",
              boxShadow: "0 0 32px rgba(251,191,36,0.2), 0 8px 32px rgba(0,0,0,0.5)",
            }}
          >
            {/* Animated top glow bar */}
            <div
              className="h-0.5 w-full"
              style={{
                background: "linear-gradient(90deg, transparent, #f59e0b, transparent)",
                animation: "shimmer 1.5s infinite",
              }}
            />

            <div className="p-4">
              {/* Header */}
              <div className="flex items-start gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    background: "rgba(251,191,36,0.15)",
                    border: "1px solid rgba(251,191,36,0.35)",
                  }}
                >
                  <motion.div
                    animate={{ rotate: [0, -12, 12, -8, 8, 0] }}
                    transition={{ repeat: Infinity, duration: 1.2, repeatDelay: 0.6 }}
                  >
                    <BellRing size={18} className="text-amber-400" />
                  </motion.div>
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-amber-400 tracking-wide uppercase mb-0.5">
                    Withdrawal Request
                  </p>
                  <p className="text-sm font-semibold text-white leading-tight truncate">
                    {req.userName}
                  </p>
                  <p className="text-xs text-white/50 mt-0.5">{timeAgo(req.createdAt)}</p>
                </div>

                <button
                  onClick={() => muteRequest(req.id)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white/30 transition hover:text-white/70 hover:bg-white/10"
                  title="Dismiss"
                >
                  <X size={14} />
                </button>
              </div>

              {/* Amount */}
              <div
                className="my-3 rounded-xl px-4 py-2.5 text-center"
                style={{ background: "rgba(251,191,36,0.08)", border: "1px solid rgba(251,191,36,0.15)" }}
              >
                <p className="text-xs text-amber-400/70 uppercase tracking-widest mb-0.5">Amount Requested</p>
                <p className="text-lg font-bold text-white font-mono">{formatCurrency(req.amount)}</p>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <Link
                  href="/admin/withdrawals"
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold text-white transition hover:opacity-90"
                  style={{ background: "linear-gradient(90deg, #d97706, #f59e0b)" }}
                >
                  <ArrowUpFromLine size={12} />
                  Review Now
                </Link>
                <button
                  onClick={() => muteRequest(req.id)}
                  className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white/50 transition hover:text-white hover:bg-white/10"
                  style={{ border: "1px solid rgba(255,255,255,0.1)" }}
                  title="Mute this alert — only silences this request"
                >
                  <BellOff size={12} />
                  Mute
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
