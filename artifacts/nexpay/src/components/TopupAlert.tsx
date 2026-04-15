import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Wallet, X } from "lucide-react";
import { Link } from "wouter";

interface TopupAlertItem {
  id: number;
  studentName: string;
  transactionRef: string;
}

export function TopupAlert({ enabled }: { enabled: boolean }) {
  const [alerts, setAlerts] = useState<TopupAlertItem[]>([]);

  useEffect(() => {
    if (!enabled) return;

    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { studentName: string; transactionRef: string };
      setAlerts((prev) => [
        ...prev,
        { id: Date.now(), studentName: detail.studentName, transactionRef: detail.transactionRef },
      ]);
    };

    window.addEventListener("nexpay:topup-request", handler);
    return () => window.removeEventListener("nexpay:topup-request", handler);
  }, [enabled]);

  const dismiss = (id: number) => setAlerts((prev) => prev.filter((a) => a.id !== id));

  return (
    <div className="fixed bottom-4 left-4 z-[200] flex flex-col gap-2 max-w-xs w-full pointer-events-none">
      <AnimatePresence mode="popLayout">
        {alerts.map((alert) => (
          <motion.div
            key={alert.id}
            layout
            initial={{ opacity: 0, x: -80, scale: 0.92 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -80, scale: 0.9 }}
            transition={{ type: "spring", damping: 22, stiffness: 260 }}
            className="pointer-events-auto rounded-2xl overflow-hidden"
            style={{
              background: "linear-gradient(135deg, #071a20 0%, #071020 100%)",
              border: "1px solid rgba(0,200,255,0.4)",
              boxShadow: "0 0 32px rgba(0,200,255,0.15), 0 8px 32px rgba(0,0,0,0.5)",
            }}
          >
            <div className="h-0.5 w-full"
              style={{ background: "linear-gradient(90deg, transparent, #00c8ff, transparent)", animation: "shimmer 1.5s infinite" }} />

            <div className="p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: "rgba(0,200,255,0.15)", border: "1px solid rgba(0,200,255,0.35)" }}>
                  <motion.div
                    animate={{ scale: [1, 1.1, 1] }}
                    transition={{ repeat: Infinity, duration: 1.4, repeatDelay: 0.5 }}
                  >
                    <Wallet size={18} className="text-primary" />
                  </motion.div>
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-primary tracking-wide uppercase mb-0.5">
                    Top-Up Request
                  </p>
                  <p className="text-sm font-semibold text-white leading-tight truncate">
                    {alert.studentName}
                  </p>
                  <p className="text-xs text-white/50 mt-0.5 font-mono truncate">Ref: {alert.transactionRef}</p>
                </div>

                <button onClick={() => dismiss(alert.id)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white/30 transition hover:text-white/70 hover:bg-white/10"
                  title="Dismiss">
                  <X size={14} />
                </button>
              </div>

              <div className="mt-3 flex gap-2">
                <Link href="/admin/topups"
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold text-white transition hover:opacity-90"
                  style={{ background: "linear-gradient(90deg, #0066ff, #00c8ff)" }}
                  onClick={() => dismiss(alert.id)}>
                  <Wallet size={12} />
                  Review
                </Link>
                <button onClick={() => dismiss(alert.id)}
                  className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white/50 transition hover:text-white hover:bg-white/10"
                  style={{ border: "1px solid rgba(255,255,255,0.1)" }}>
                  Dismiss
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
