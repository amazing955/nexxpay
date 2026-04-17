import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Lock,
  Hash,
  Eye,
  EyeOff,
  Sun,
  Moon,
  CheckCircle2,
  AlertCircle,
  Settings,
  Monitor,
  Camera,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/hooks/use-theme";
import { useQueryClient } from "@tanstack/react-query";

interface AccountSettingsProps {
  open: boolean;
  onClose: () => void;
}

type PasswordState = "idle" | "loading" | "success" | "error";
type PinState = "idle" | "loading" | "success" | "error";
type AvatarState = "idle" | "loading" | "success" | "error";

function compressImage(file: File, maxSizePx = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement("canvas");
      const size = Math.min(img.width, img.height, maxSizePx);
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d")!;
      const sx = (img.width - Math.min(img.width, img.height)) / 2;
      const sy = (img.height - Math.min(img.width, img.height)) / 2;
      const sSize = Math.min(img.width, img.height);
      ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, size, size);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = reject;
    img.src = url;
  });
}

export function AccountSettings({ open, onClose }: AccountSettingsProps) {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const queryClient = useQueryClient();

  // Password form state
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwStatus, setPwStatus] = useState<PasswordState>("idle");
  const [pwMessage, setPwMessage] = useState("");

  // PIN form state
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinStatus, setPinStatus] = useState<PinState>("idle");
  const [pinMessage, setPinMessage] = useState("");

  // Avatar state
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarStatus, setAvatarStatus] = useState<AvatarState>("idle");
  const [avatarMessage, setAvatarMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setOldPw("");
    setNewPw("");
    setConfirmPw("");
    setPwStatus("idle");
    setPwMessage("");
    setShowOld(false);
    setShowNew(false);
    setShowConfirm(false);
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
    setPinStatus("idle");
    setPinMessage("");
    setAvatarPreview(null);
    setAvatarStatus("idle");
    setAvatarMessage("");
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPin || !newPin || !confirmPin) {
      setPinStatus("error");
      setPinMessage("All fields are required");
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      setPinStatus("error");
      setPinMessage("New PIN must be exactly 4 digits");
      return;
    }
    if (newPin !== confirmPin) {
      setPinStatus("error");
      setPinMessage("New PINs do not match");
      return;
    }
    setPinStatus("loading");
    setPinMessage("");
    try {
      const token = localStorage.getItem("nexpay_token");
      const res = await fetch("/api/auth/change-pin", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPin, newPin }),
      });
      const data = await res.json();
      if (res.ok) {
        setPinStatus("success");
        setPinMessage("PIN changed successfully!");
        setCurrentPin("");
        setNewPin("");
        setConfirmPin("");
      } else {
        setPinStatus("error");
        setPinMessage(data.message || "Failed to change PIN");
      }
    } catch {
      setPinStatus("error");
      setPinMessage("Network error. Please try again.");
    }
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

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!fileInputRef.current) fileInputRef.current = e.target;
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setAvatarStatus("error");
      setAvatarMessage("Only image files are accepted");
      return;
    }
    try {
      const dataUrl = await compressImage(file);
      setAvatarPreview(dataUrl);
      setAvatarStatus("idle");
      setAvatarMessage("");
    } catch {
      setAvatarStatus("error");
      setAvatarMessage("Could not read that image — please try another.");
    }
  }, []);

  const handleAvatarUpload = async () => {
    if (!avatarPreview) return;
    setAvatarStatus("loading");
    setAvatarMessage("");
    try {
      const token = localStorage.getItem("nexpay_token");
      const res = await fetch("/api/auth/upload-avatar", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ avatarDataUrl: avatarPreview }),
      });
      const data = await res.json();
      if (res.ok) {
        setAvatarStatus("success");
        setAvatarMessage("Profile picture updated!");
        setAvatarPreview(null);
        queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      } else {
        setAvatarStatus("error");
        setAvatarMessage(data.message || "Upload failed");
      }
    } catch {
      setAvatarStatus("error");
      setAvatarMessage("Network error. Please try again.");
    }
  };

  const handleAvatarRemove = async () => {
    setAvatarStatus("loading");
    setAvatarMessage("");
    try {
      const token = localStorage.getItem("nexpay_token");
      const res = await fetch("/api/auth/avatar", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setAvatarStatus("success");
        setAvatarMessage("Profile picture removed.");
        setAvatarPreview(null);
        queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      } else {
        setAvatarStatus("error");
        setAvatarMessage("Could not remove avatar");
      }
    } catch {
      setAvatarStatus("error");
      setAvatarMessage("Network error. Please try again.");
    }
  };

  const currentAvatar = avatarPreview || user?.avatarUrl || null;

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

              {/* ── Profile Picture ── */}
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <Camera size={15} className="text-primary" />
                  <h3 className="text-xs font-bold tracking-widest text-muted-foreground uppercase">Profile Picture</h3>
                </div>

                {/* Avatar preview */}
                <div className="flex flex-col items-center gap-4">
                  <div className="relative group">
                    <div
                      className="w-24 h-24 rounded-full overflow-hidden flex items-center justify-center text-3xl font-bold cursor-pointer"
                      style={{
                        background: currentAvatar ? "transparent" : "linear-gradient(135deg, #00c8ff22, #0066ff33)",
                        border: "2px solid rgba(0,200,255,0.3)",
                        boxShadow: "0 0 24px rgba(0,200,255,0.15)",
                      }}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {currentAvatar ? (
                        <img
                          src={currentAvatar}
                          alt="Profile"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-primary/70">
                          {user?.fullName?.charAt(0)?.toUpperCase() || <User size={36} />}
                        </span>
                      )}
                    </div>
                    {/* Hover overlay */}
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute inset-0 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      style={{ background: "rgba(0,0,0,0.55)" }}
                      title="Change photo"
                    >
                      <Camera size={20} className="text-white" />
                    </button>
                  </div>

                  {/* Hidden file input */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileSelect}
                  />

                  {/* If preview is staged but not saved yet */}
                  {avatarPreview && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="w-full rounded-xl px-3 py-2.5 text-xs font-medium text-center"
                      style={{ background: "rgba(0,200,255,0.08)", border: "1px solid rgba(0,200,255,0.2)", color: "#7dd3fc" }}
                    >
                      New photo selected — tap "Save Photo" to apply
                    </motion.div>
                  )}

                  {/* Action buttons */}
                  <div className="flex gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={avatarStatus === "loading"}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition hover:opacity-80 disabled:opacity-50"
                      style={{ background: "rgba(0,200,255,0.1)", border: "1px solid rgba(0,200,255,0.25)", color: "#7dd3fc" }}
                    >
                      <Upload size={13} />
                      Choose Photo
                    </button>

                    {avatarPreview && (
                      <button
                        type="button"
                        onClick={handleAvatarUpload}
                        disabled={avatarStatus === "loading"}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                        style={{ background: "linear-gradient(90deg, #00c8ff, #0066ff)" }}
                      >
                        {avatarStatus === "loading" ? (
                          <span className="h-3 w-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
                        ) : (
                          <CheckCircle2 size={13} />
                        )}
                        Save Photo
                      </button>
                    )}

                    {!avatarPreview && user?.avatarUrl && (
                      <button
                        type="button"
                        onClick={handleAvatarRemove}
                        disabled={avatarStatus === "loading"}
                        className="flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition hover:opacity-80 disabled:opacity-50"
                        style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", color: "#f87171" }}
                      >
                        {avatarStatus === "loading" ? (
                          <span className="h-3 w-3 rounded-full border-2 border-red-400 border-t-transparent animate-spin" />
                        ) : (
                          <Trash2 size={13} />
                        )}
                        Remove
                      </button>
                    )}
                  </div>

                  {/* Avatar status message */}
                  <AnimatePresence mode="wait">
                    {avatarMessage && (
                      <motion.div
                        key={avatarStatus + avatarMessage}
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="w-full flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium"
                        style={{
                          background: avatarStatus === "success" ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
                          border: avatarStatus === "success" ? "1px solid rgba(16,185,129,0.3)" : "1px solid rgba(239,68,68,0.3)",
                          color: avatarStatus === "success" ? "#34d399" : "#f87171",
                        }}
                      >
                        {avatarStatus === "success" ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                        {avatarMessage}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </section>

              {/* Divider */}
              <div className="border-t border-white/8" />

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

              {/* Change PIN Section — agents and sellers only */}
              {(user?.role === "agent" || user?.role === "seller") && (
                <>
                  <div className="border-t border-white/8" />

                  <section>
                    <div className="flex items-center gap-2 mb-3">
                      <Hash size={15} className="text-primary" />
                      <h3 className="text-xs font-bold tracking-widest text-muted-foreground uppercase">Change PIN</h3>
                    </div>
                    <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
                      Your 4-digit PIN is used to authorize transactions. Enter your current PIN to set a new one.
                    </p>

                    <form onSubmit={handleChangePin} className="flex flex-col gap-3">
                      {/* Current PIN */}
                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-1">Current PIN</label>
                        <input
                          type="password"
                          inputMode="numeric"
                          pattern="\d*"
                          maxLength={4}
                          value={currentPin}
                          onChange={e => setCurrentPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                          placeholder="••••"
                          autoComplete="current-password"
                          className="w-full rounded-xl px-4 py-2.5 text-sm text-foreground outline-none transition focus:ring-1 focus:ring-primary tracking-widest"
                          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}
                          disabled={pinStatus === "loading"}
                        />
                      </div>

                      {/* New PIN */}
                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-1">New PIN</label>
                        <input
                          type="password"
                          inputMode="numeric"
                          pattern="\d*"
                          maxLength={4}
                          value={newPin}
                          onChange={e => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                          placeholder="••••"
                          autoComplete="new-password"
                          className="w-full rounded-xl px-4 py-2.5 text-sm text-foreground outline-none transition focus:ring-1 focus:ring-primary tracking-widest"
                          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}
                          disabled={pinStatus === "loading"}
                        />
                      </div>

                      {/* Confirm New PIN */}
                      <div>
                        <label className="block text-xs font-medium text-muted-foreground mb-1">Confirm New PIN</label>
                        <input
                          type="password"
                          inputMode="numeric"
                          pattern="\d*"
                          maxLength={4}
                          value={confirmPin}
                          onChange={e => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                          placeholder="••••"
                          autoComplete="new-password"
                          className="w-full rounded-xl px-4 py-2.5 text-sm text-foreground outline-none transition focus:ring-1 focus:ring-primary tracking-widest"
                          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}
                          disabled={pinStatus === "loading"}
                        />
                      </div>

                      {/* Status message */}
                      <AnimatePresence mode="wait">
                        {pinMessage && (
                          <motion.div
                            key={pinStatus}
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium"
                            style={{
                              background: pinStatus === "success" ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
                              border: pinStatus === "success" ? "1px solid rgba(16,185,129,0.3)" : "1px solid rgba(239,68,68,0.3)",
                              color: pinStatus === "success" ? "#34d399" : "#f87171",
                            }}
                          >
                            {pinStatus === "success" ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                            {pinMessage}
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <button
                        type="submit"
                        disabled={pinStatus === "loading"}
                        className="w-full rounded-xl py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed mt-1"
                        style={{ background: "linear-gradient(90deg, #00c8ff, #0066ff)" }}
                      >
                        {pinStatus === "loading" ? (
                          <span className="flex items-center justify-center gap-2">
                            <span className="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                            Changing PIN…
                          </span>
                        ) : "Update PIN"}
                      </button>
                    </form>
                  </section>
                </>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
