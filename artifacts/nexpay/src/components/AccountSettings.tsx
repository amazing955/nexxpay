import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Lock,
  Eye,
  EyeOff,
  Sun,
  Moon,
  CheckCircle2,
  AlertCircle,
  Settings,
  Monitor,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";

interface AccountSettingsProps {
  open: boolean;
  onClose: () => void;
}

type PasswordState = "idle" | "loading" | "success" | "error";

export function AccountSettings({ open, onClose }: AccountSettingsProps) {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();

  // Password form state
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwStatus, setPwStatus] = useState<PasswordState>("idle");
  const [pwMessage, setPwMessage] = useState("");

  const resetForm = () => {
    setOldPw("");
    setNewPw("");
    setConfirmPw("");
    setPwStatus("idle");
    setPwMessage("");
    setShowOld(false);
    setShowNew(false);
    setShowConfirm(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPw || !newPw || !confirmPw) {
      setPwStatus("error");
      setPwMessage("All fields are required");
      return;
    }
    if (newPw.length < 6) {
      setPwStatus("error");
      setPwMessage("New password must be at least 6 characters");
      return;
    }
    if (newPw !== confirmPw) {
      setPwStatus("error");
      setPwMessage("New passwords do not match");
      return;
    }
    if (newPw === oldPw) {
      setPwStatus("error");
      setPwMessage("New password must be different from current password");
      return;
    }

    setPwStatus("loading");
    setPwMessage("");

    try {
      const token = localStorage.getItem("nexpay_token");
      const res = await fetch("/api/auth/change-password", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ oldPassword: oldPw, newPassword: newPw }),
      });

      const data = await res.json();
      if (res.ok) {
        setPwStatus("success");
        setPwMessage("Password changed successfully!");
        setOldPw("");
        setNewPw("");
        setConfirmPw("");
      } else {
        setPwStatus("error");
        setPwMessage(data.message || "Failed to change password");
      }
    } catch {
      setPwStatus("error");
      setPwMessage("Network error. Please try again.");
    }
  };

  const themes: { id: "dark" | "light"; label: string; icon: typeof Moon; desc: string }[] = [
    { id: "dark", label: "Dark", icon: Moon, desc: "Deep navy — easier on the eyes at night" },
    { id: "light", label: "Light", icon: Sun, desc: "Clean & bright — great in daylight" },
  ];

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            key="settings-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={handleClose}
          />

          {/* Drawer */}
          <motion.div
            key="settings-drawer"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 260 }}
            className="fixed top-0 right-0 h-full w-full max-w-sm z-50 flex flex-col overflow-hidden"
            style={{
              background: "var(--color-card, hsl(222 54% 8%))",
              borderLeft: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            {/* Header */}
            <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10 flex-shrink-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ background: "rgba(0,200,255,0.1)", border: "1px solid rgba(0,200,255,0.2)" }}>
                <Settings size={18} className="text-primary" />
              </div>
              <div className="flex-1">
                <h2 className="text-sm font-bold text-foreground">Account Settings</h2>
                <p className="text-xs text-muted-foreground">{user?.fullName} · {user?.role}</p>
              </div>
              <button
                onClick={handleClose}
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:text-foreground hover:bg-white/10"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-6">

              {/* Theme Section */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <Monitor size={15} className="text-primary" />
                  <h3 className="text-xs font-bold tracking-widest text-muted-foreground uppercase">Appearance</h3>
                </div>
                <div className="flex flex-col gap-2">
                  {themes.map(({ id, label, icon: Icon, desc }) => {
                    const active = theme === id;
                    return (
                      <button
                        key={id}
                        onClick={() => setTheme(id)}
                        className="flex items-center gap-3 w-full rounded-xl px-4 py-3 text-left transition-all"
                        style={{
                          background: active ? "rgba(0,200,255,0.1)" : "rgba(255,255,255,0.03)",
                          border: active ? "1px solid rgba(0,200,255,0.35)" : "1px solid rgba(255,255,255,0.06)",
                          boxShadow: active ? "0 0 16px rgba(0,200,255,0.12)" : "none",
                        }}
                      >
                        <div className={`flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${active ? "text-primary" : "text-muted-foreground"}`}
                          style={{ background: active ? "rgba(0,200,255,0.15)" : "rgba(255,255,255,0.05)" }}>
                          <Icon size={16} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-semibold ${active ? "text-foreground" : "text-muted-foreground"}`}>{label}</p>
                          <p className="text-xs text-muted-foreground leading-tight">{desc}</p>
                        </div>
                        {active && (
                          <div className="h-2 w-2 rounded-full bg-primary shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Divider */}
              <div className="border-t border-white/8" />

              {/* Change Password Section */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <Lock size={15} className="text-primary" />
                  <h3 className="text-xs font-bold tracking-widest text-muted-foreground uppercase">Change Password</h3>
                </div>

                <form onSubmit={handleChangePassword} className="flex flex-col gap-3">
                  {/* Old Password */}
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Current Password</label>
                    <div className="relative">
                      <input
                        type={showOld ? "text" : "password"}
                        value={oldPw}
                        onChange={e => setOldPw(e.target.value)}
                        placeholder="Enter current password"
                        autoComplete="current-password"
                        className="w-full rounded-xl px-4 py-2.5 text-sm text-foreground pr-10 outline-none transition focus:ring-1 focus:ring-primary"
                        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}
                        disabled={pwStatus === "loading"}
                      />
                      <button
                        type="button"
                        onClick={() => setShowOld(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition"
                        tabIndex={-1}
                      >
                        {showOld ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">New Password</label>
                    <div className="relative">
                      <input
                        type={showNew ? "text" : "password"}
                        value={newPw}
                        onChange={e => setNewPw(e.target.value)}
                        placeholder="At least 6 characters"
                        autoComplete="new-password"
                        className="w-full rounded-xl px-4 py-2.5 text-sm text-foreground pr-10 outline-none transition focus:ring-1 focus:ring-primary"
                        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}
                        disabled={pwStatus === "loading"}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition"
                        tabIndex={-1}
                      >
                        {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* Confirm New Password */}
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">Confirm New Password</label>
                    <div className="relative">
                      <input
                        type={showConfirm ? "text" : "password"}
                        value={confirmPw}
                        onChange={e => setConfirmPw(e.target.value)}
                        placeholder="Re-enter new password"
                        autoComplete="new-password"
                        className="w-full rounded-xl px-4 py-2.5 text-sm text-foreground pr-10 outline-none transition focus:ring-1 focus:ring-primary"
                        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}
                        disabled={pwStatus === "loading"}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition"
                        tabIndex={-1}
                      >
                        {showConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* Status message */}
                  <AnimatePresence mode="wait">
                    {pwMessage && (
                      <motion.div
                        key={pwStatus}
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium"
                        style={{
                          background: pwStatus === "success" ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
                          border: pwStatus === "success" ? "1px solid rgba(16,185,129,0.3)" : "1px solid rgba(239,68,68,0.3)",
                          color: pwStatus === "success" ? "#34d399" : "#f87171",
                        }}
                      >
                        {pwStatus === "success" ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                        {pwMessage}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <button
                    type="submit"
                    disabled={pwStatus === "loading"}
                    className="w-full rounded-xl py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed mt-1"
                    style={{ background: "linear-gradient(90deg, #00c8ff, #0066ff)" }}
                  >
                    {pwStatus === "loading" ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                        Changing password…
                      </span>
                    ) : "Update Password"}
                  </button>
                </form>
              </section>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
