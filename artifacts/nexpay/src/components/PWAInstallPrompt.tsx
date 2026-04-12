import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Download, X, Smartphone, Zap, Wifi, Bell } from "lucide-react";
import { usePWAInstall } from "@/hooks/use-pwa-install";

const DISMISSED_KEY = "nexpay_pwa_dismissed_at";
const REDISPLAY_DAYS = 7;

export function PWAInstallPrompt() {
  const { canInstall, isInstalled, install } = usePWAInstall();
  const [visible, setVisible] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (isInstalled || !canInstall) return;

    const raw = localStorage.getItem(DISMISSED_KEY);
    if (raw) {
      const dismissedAt = Number(raw);
      const daysSince = (Date.now() - dismissedAt) / (1000 * 60 * 60 * 24);
      if (daysSince < REDISPLAY_DAYS) return;
    }

    // Small delay so the page finishes loading before the prompt slides in
    const t = setTimeout(() => setVisible(true), 1800);
    return () => clearTimeout(t);
  }, [canInstall, isInstalled]);

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setVisible(false);
  };

  const handleInstall = async () => {
    setInstalling(true);
    const outcome = await install();
    setInstalling(false);
    if (outcome === "accepted") {
      setVisible(false);
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm"
            onClick={dismiss}
          />

          {/* Bottom sheet */}
          <motion.div
            key="sheet"
            initial={{ y: "100%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="fixed bottom-0 left-0 right-0 z-[91] mx-auto max-w-lg"
          >
            {/* Glow border top */}
            <div className="h-px bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />

            <div
              className="relative rounded-t-3xl px-6 pb-10 pt-6"
              style={{
                background:
                  "linear-gradient(160deg, #0d1a3a 0%, #071020 100%)",
                boxShadow: "0 -8px 40px rgba(0,200,255,0.15)",
              }}
            >
              {/* Drag handle */}
              <div className="mx-auto mb-6 h-1 w-10 rounded-full bg-white/20" />

              {/* Dismiss button */}
              <button
                onClick={dismiss}
                className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/60 transition hover:bg-white/20 hover:text-white"
              >
                <X size={16} />
              </button>

              {/* App icon + heading */}
              <div className="mb-5 flex items-center gap-4">
                <div
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl"
                  style={{
                    background:
                      "linear-gradient(135deg, #00c8ff22 0%, #0044ff22 100%)",
                    border: "1.5px solid rgba(0,200,255,0.35)",
                    boxShadow: "0 0 18px rgba(0,200,255,0.2)",
                  }}
                >
                  <img
                    src={`${import.meta.env.BASE_URL}icon-192.png`}
                    alt="NexPay"
                    className="h-10 w-10 rounded-xl object-cover"
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
                    Install App
                  </p>
                  <h2 className="mt-0.5 text-xl font-bold text-white">
                    NexPay
                  </h2>
                  <p className="text-sm text-white/50">School Digital Wallet</p>
                </div>
              </div>

              {/* Feature pills */}
              <div className="mb-6 flex flex-wrap gap-2">
                {[
                  { icon: Zap, label: "Instant payments" },
                  { icon: Wifi, label: "Works offline" },
                  { icon: Bell, label: "Live alerts" },
                  { icon: Smartphone, label: "Native feel" },
                ].map(({ icon: Icon, label }) => (
                  <span
                    key={label}
                    className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-cyan-300"
                    style={{
                      background: "rgba(0,200,255,0.08)",
                      border: "1px solid rgba(0,200,255,0.2)",
                    }}
                  >
                    <Icon size={11} className="text-cyan-400" />
                    {label}
                  </span>
                ))}
              </div>

              {/* CTA buttons */}
              <button
                onClick={handleInstall}
                disabled={installing}
                className="relative mb-3 flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl py-4 text-sm font-bold text-white transition disabled:opacity-70"
                style={{
                  background:
                    "linear-gradient(90deg, #0099cc 0%, #0055ff 100%)",
                  boxShadow: "0 0 24px rgba(0,150,255,0.4)",
                }}
              >
                {/* Shimmer */}
                <span
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.12) 50%, transparent 60%)",
                    animation: "shimmer 2.4s infinite",
                  }}
                />
                <Download size={16} />
                {installing ? "Installing…" : "Add to Home Screen"}
              </button>

              <button
                onClick={dismiss}
                className="w-full rounded-2xl py-3.5 text-sm font-medium text-white/50 transition hover:text-white/80"
              >
                Maybe later
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
