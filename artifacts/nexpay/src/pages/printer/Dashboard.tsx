import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Printer, CheckCircle2, XCircle, RefreshCw, Wifi, WifiOff, Clock, CreditCard, LogOut, Settings } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "@/hooks/use-auth";
import { useRealtime } from "@/hooks/use-realtime";
import { AccountSettings } from "@/components/AccountSettings";

interface PrintStudent {
  id: number;
  studentId: string;
  fullName: string;
  phone: string;
  schoolName: string;
  qrCode: string;
  balance: number;
  status: string;
  cardPrinted: boolean;
  registeredByName: string;
  createdAt: string;
}

type SideStatus = "idle" | "printing" | "confirming" | "done" | "error";

interface CardState {
  front: SideStatus;
  back: SideStatus;
}

// ─── Generate printable HTML for a card side ──────────────────────────────────
function buildPrintHTML(student: PrintStudent, side: "front" | "back"): string {
  const qrSvgContainer = `<div id="qr-placeholder" style="width:68px;height:68px;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:4px;padding:3px;"></div>`;

  const front = `
    <div class="card">
      <div class="card-front">
        <div class="top-row">
          <div class="brand">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <polygon points="12,2 22,8 22,16 12,22 2,16 2,8" fill="#00c8ff" opacity="0.9"/>
            </svg>
            <span>NEXPAY</span>
          </div>
          <div class="school-tag">${student.schoolName}</div>
        </div>
        <div class="mid-row">
          <div class="student-info">
            <div class="student-name">${student.fullName}</div>
            <div class="student-id">${student.studentId}</div>
            <div class="student-phone">${student.phone}</div>
            <div class="wallet-label">SCHOOL WALLET</div>
          </div>
        </div>
        <div class="bottom-row">
          <div class="card-type">CASHLESS PAYMENT CARD</div>
          <div class="valid">Valid while enrolled</div>
        </div>
      </div>
    </div>`;

  const back = `
    <div class="card">
      <div class="card-back">
        <div class="stripe"></div>
        <div class="back-content">
          <div class="back-main">
            <div class="qr-section">
              <div class="qr-label">SCAN TO PAY</div>
              ${qrSvgContainer}
            </div>
            <div class="back-right">
              <div class="back-brand">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                  <polygon points="12,2 22,8 22,16 12,22 2,16 2,8" fill="#0044cc" opacity="0.9"/>
                </svg>
                <span style="color:#0044cc;font-weight:700;font-size:9px;letter-spacing:1px;">NEXPAY</span>
              </div>
              <div class="instructions">
                <div class="inst-item">💳 Non-transferable</div>
                <div class="inst-item">🔒 Report loss immediately</div>
                <div class="inst-item">📞 Support: School Office</div>
              </div>
            </div>
          </div>
          <div class="back-footer">
            <div>Property of ${student.schoolName}</div>
            <div>Student ID: ${student.studentId}</div>
          </div>
        </div>
      </div>
    </div>`;

  const css = `
    @page { size: 85.6mm 54mm; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: 85.6mm; height: 54mm; font-family: 'Arial', sans-serif; }
    .card { width: 85.6mm; height: 54mm; overflow: hidden; }

    /* FRONT — no QR */
    .card-front {
      width: 100%; height: 100%;
      background: linear-gradient(135deg, #0a1540 0%, #0d2580 60%, #0099cc 100%);
      color: #fff;
      display: flex; flex-direction: column;
      padding: 5px 7px;
    }
    .top-row { display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; }
    .brand { display:flex; align-items:center; gap:4px; font-size:10px; font-weight:700; letter-spacing:2px; color:#00e5ff; }
    .school-tag { font-size:6.5px; background:rgba(255,255,255,0.15); padding:2px 5px; border-radius:3px; max-width:110px; text-align:right; line-height:1.3; }
    .mid-row { flex:1; display:flex; align-items:center; }
    .student-info { flex:1; }
    .student-name { font-size:13px; font-weight:700; letter-spacing:0.3px; line-height:1.2; margin-bottom:3px; }
    .student-id { font-size:9px; color:#7dd3fc; letter-spacing:1.5px; margin-bottom:2px; font-family:monospace; }
    .student-phone { font-size:7.5px; color:rgba(255,255,255,0.65); margin-bottom:4px; }
    .wallet-label { font-size:6.5px; letter-spacing:2.5px; color:rgba(255,255,255,0.45); text-transform:uppercase; }
    .bottom-row { display:flex; justify-content:space-between; align-items:flex-end; border-top:1px solid rgba(255,255,255,0.15); padding-top:3px; }
    .card-type { font-size:6px; letter-spacing:2px; color:rgba(255,255,255,0.6); }
    .valid { font-size:6px; color:rgba(255,255,255,0.4); }

    /* BACK — QR code */
    .card-back { width:100%; height:100%; background:#f8faff; display:flex; flex-direction:column; }
    .stripe { width:100%; height:9mm; background:#1a1a2e; }
    .back-content { padding:3px 6px 3px 4px; flex:1; display:flex; flex-direction:column; justify-content:space-between; }
    .back-main { display:flex; align-items:center; gap:5px; flex:1; }
    .qr-section { display:flex; flex-direction:column; align-items:center; gap:1px; }
    .qr-label { font-size:4.5px; font-weight:700; letter-spacing:1.5px; color:#0066cc; text-transform:uppercase; }
    .back-right { flex:1; display:flex; flex-direction:column; gap:3px; padding-left:3px; border-left:1px solid #dde; }
    .back-brand { display:flex; align-items:center; gap:3px; }
    .instructions { display:flex; flex-direction:column; gap:2px; }
    .inst-item { font-size:6px; color:#444; }
    .back-footer { display:flex; justify-content:space-between; font-size:5px; color:#999; border-top:1px solid #e0e0e0; padding-top:2px; }
  `;

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>${css}</style>
</head>
<body>
${side === "front" ? front : back}
<script>
  window.onload = function() {
    ${side === "back" ? `
    var qrDiv = document.getElementById('qr-placeholder');
    if(qrDiv) {
      var img = document.createElement('img');
      img.src = 'https://api.qrserver.com/v1/create-qr-code/?size=68x68&data=${encodeURIComponent(student.qrCode)}';
      img.style.width = '68px';
      img.style.height = '68px';
      img.style.borderRadius = '2px';
      img.onload = function() { window.print(); };
      img.onerror = function() { window.print(); };
      qrDiv.appendChild(img);
    }` : `window.print();`}
  };
  window.onafterprint = function() { window.close(); };
<\/script>
</body>
</html>`;
}

// ─── Print helper ─────────────────────────────────────────────────────────────
function printSide(student: PrintStudent, side: "front" | "back"): Window | null {
  const html = buildPrintHTML(student, side);
  const win = window.open("", "_blank", "width=400,height=300,menubar=no,toolbar=no,location=no,status=no");
  if (!win) return null;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return win;
}

// ─── Card component ───────────────────────────────────────────────────────────
function StudentCard({
  student,
  onMarkPrinted,
}: {
  student: PrintStudent;
  onMarkPrinted: (id: number) => void;
}) {
  const [cardState, setCardState] = useState<CardState>({ front: "idle", back: "idle" });
  const [confirmSide, setConfirmSide] = useState<"front" | "back" | null>(null);

  const handlePrint = (side: "front" | "back") => {
    setCardState(s => ({ ...s, [side]: "printing" }));
    const win = printSide(student, side);
    if (!win) {
      setCardState(s => ({ ...s, [side]: "error" }));
      return;
    }

    // Listen for afterprint on the popup to know when dialog is closed
    const afterPrint = () => {
      win.removeEventListener("afterprint", afterPrint);
      setCardState(s => ({ ...s, [side]: "confirming" }));
      setConfirmSide(side);
    };
    win.addEventListener("afterprint", afterPrint);

    // Fallback: if popup was closed externally (printer error / blocked)
    const checkClosed = setInterval(() => {
      if (win.closed) {
        clearInterval(checkClosed);
        win.removeEventListener("afterprint", afterPrint);
        // If still in "printing" state, the print dialog never fired → error
        setCardState(s => {
          if (s[side] === "printing") return { ...s, [side]: "error" };
          return s;
        });
      }
    }, 300);
  };

  const confirmPrint = (worked: boolean) => {
    const side = confirmSide!;
    setConfirmSide(null);
    if (worked) {
      setCardState(s => ({ ...s, [side]: "done" }));
      // Both sides done → mark in DB
      const newState = { ...cardState, [side]: "done" as SideStatus };
      if (newState.front === "done" && newState.back === "done") {
        onMarkPrinted(student.id);
      }
    } else {
      setCardState(s => ({ ...s, [side]: "error" }));
    }
  };

  const resetSide = (side: "front" | "back") => {
    setCardState(s => ({ ...s, [side]: "idle" }));
  };

  const frontDone = cardState.front === "done";
  const backDone = cardState.back === "done";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: -10 }}
      transition={{ duration: 0.35 }}
      className="rounded-2xl p-4 flex flex-col gap-4"
      style={{ background: "linear-gradient(160deg, #0d1a3a 0%, #071020 100%)", border: "1px solid rgba(0,200,255,0.12)" }}
    >
      {/* Student meta */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white shrink-0"
          style={{ background: "linear-gradient(135deg, #0099cc, #0044ff)" }}>
          {student.fullName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white truncate">{student.fullName}</p>
          <p className="text-xs text-cyan-400 font-mono">{student.studentId}</p>
          <p className="text-xs text-white/40">{student.schoolName}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-white/30">Registered by</p>
          <p className="text-xs text-white/50 truncate max-w-[80px]">{student.registeredByName}</p>
        </div>
      </div>

      {/* Two card sides */}
      <div className="grid grid-cols-2 gap-3">
        {/* FRONT */}
        <div className="flex flex-col gap-2">
          <CardFace student={student} side="front" />
          <PrintButton
            side="front"
            status={cardState.front}
            onPrint={() => handlePrint("front")}
            onReset={() => resetSide("front")}
          />
        </div>

        {/* BACK */}
        <div className="flex flex-col gap-2">
          <CardFace student={student} side="back" />
          <PrintButton
            side="back"
            status={cardState.back}
            onPrint={() => handlePrint("back")}
            onReset={() => resetSide("back")}
          />
        </div>
      </div>

      {/* Progress indicator */}
      <div className="flex items-center gap-2 text-xs text-white/40">
        <div className={`h-1.5 w-1.5 rounded-full ${frontDone ? "bg-emerald-400" : "bg-white/20"}`} />
        <span>Front {frontDone ? "printed" : "pending"}</span>
        <div className={`h-1.5 w-1.5 rounded-full ml-3 ${backDone ? "bg-emerald-400" : "bg-white/20"}`} />
        <span>Back {backDone ? "printed" : "pending"}</span>
      </div>

      {/* Confirmation dialog */}
      <AnimatePresence>
        {confirmSide && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="rounded-xl p-3 text-center"
            style={{ background: "rgba(0,200,255,0.08)", border: "1px solid rgba(0,200,255,0.25)" }}
          >
            <p className="text-sm text-white font-medium mb-2">
              Did the <span className="text-cyan-400 font-bold">{confirmSide}</span> side print correctly?
            </p>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() => confirmPrint(true)}
                className="flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-semibold text-white"
                style={{ background: "linear-gradient(90deg, #059669, #10b981)" }}
              >
                <CheckCircle2 size={14} /> Yes, printed
              </button>
              <button
                onClick={() => confirmPrint(false)}
                className="flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-semibold text-white/80"
                style={{ background: "rgba(239,68,68,0.2)", border: "1px solid rgba(239,68,68,0.4)" }}
              >
                <XCircle size={14} /> No, failed
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Card face preview ────────────────────────────────────────────────────────
function CardFace({ student, side }: { student: PrintStudent; side: "front" | "back" }) {
  if (side === "front") {
    return (
      <div className="rounded-xl overflow-hidden relative"
        style={{
          aspectRatio: "85.6/54",
          background: "linear-gradient(135deg, #0a1540 0%, #0d2580 60%, #0099cc 100%)",
          boxShadow: "0 4px 20px rgba(0,150,255,0.3)",
        }}>
        <div className="absolute inset-0 p-2 flex flex-col justify-between text-white">
          {/* Top: brand + school */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              <svg width="10" height="10" viewBox="0 0 24 24"><polygon points="12,2 22,8 22,16 12,22 2,16 2,8" fill="#00e5ff" opacity="0.9"/></svg>
              <span className="text-[7px] font-bold tracking-widest text-cyan-300">NEXPAY</span>
            </div>
            <span className="text-[5px] text-white/60 max-w-[70px] text-right leading-tight">{student.schoolName}</span>
          </div>
          {/* Mid: full student info, no QR */}
          <div className="flex-1 flex items-center">
            <div>
              <p className="text-[9px] font-bold leading-tight">{student.fullName}</p>
              <p className="text-[5.5px] text-cyan-300 font-mono mt-0.5">{student.studentId}</p>
              <p className="text-[4.5px] text-white/50 mt-0.5">{student.phone}</p>
              <p className="text-[4px] text-white/35 mt-1 tracking-widest">SCHOOL WALLET</p>
            </div>
          </div>
          {/* Bottom */}
          <div className="flex justify-between items-end border-t border-white/10 pt-1">
            <span className="text-[4.5px] tracking-widest text-white/40">CASHLESS PAYMENT CARD</span>
            <span className="text-[4.5px] text-white/30">Valid while enrolled</span>
          </div>
        </div>
      </div>
    );
  }

  // Back — QR code prominently displayed
  return (
    <div className="rounded-xl overflow-hidden relative"
      style={{ aspectRatio: "85.6/54", background: "#f8faff", boxShadow: "0 4px 20px rgba(0,0,0,0.2)" }}>
      {/* Magnetic stripe */}
      <div className="absolute top-0 left-0 right-0 h-[28%] bg-[#1a1a2e]" />
      <div className="absolute inset-0 pt-[30%] px-2 pb-1.5 flex flex-col justify-between">
        {/* Main area: QR left, info right */}
        <div className="flex items-center gap-2 flex-1">
          <div className="flex flex-col items-center gap-0.5 shrink-0">
            <span className="text-[3.5px] font-bold tracking-widest text-[#0055cc] uppercase">Scan to Pay</span>
            <div className="bg-white rounded-sm p-0.5 border border-blue-100">
              <QRCodeSVG value={student.qrCode} size={32} fgColor="#000000" bgColor="#ffffff" level="M" />
            </div>
          </div>
          <div className="flex flex-col gap-0.5 border-l border-gray-200 pl-2 flex-1">
            <div className="flex items-center gap-0.5 mb-0.5">
              <svg width="6" height="6" viewBox="0 0 24 24"><polygon points="12,2 22,8 22,16 12,22 2,16 2,8" fill="#0044cc" opacity="0.9"/></svg>
              <span className="text-[5px] font-bold tracking-wider text-[#0044cc]">NEXPAY</span>
            </div>
            <p className="text-[4.5px] text-gray-600">💳 Non-transferable</p>
            <p className="text-[4.5px] text-gray-600">🔒 Report loss immediately</p>
            <p className="text-[4.5px] text-gray-600">📞 Contact school office</p>
          </div>
        </div>
        {/* Footer */}
        <div className="flex justify-between border-t border-gray-200 pt-0.5">
          <p className="text-[3.5px] text-gray-400">Property of {student.schoolName}</p>
          <p className="text-[3.5px] text-gray-400">ID: {student.studentId}</p>
        </div>
      </div>
    </div>
  );
}

// ─── Print button ─────────────────────────────────────────────────────────────
function PrintButton({
  side,
  status,
  onPrint,
  onReset,
}: {
  side: "front" | "back";
  status: SideStatus;
  onPrint: () => void;
  onReset: () => void;
}) {
  if (status === "done") return null;

  if (status === "error") {
    return (
      <button
        onClick={onReset}
        className="flex items-center justify-center gap-1.5 w-full rounded-lg py-1.5 text-xs font-semibold"
        style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.4)", color: "#f87171" }}
      >
        <XCircle size={12} /> Printer error — retry
      </button>
    );
  }

  if (status === "printing" || status === "confirming") {
    return (
      <div className="flex items-center justify-center gap-1.5 w-full rounded-lg py-1.5 text-xs text-white/40"
        style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
        <div className="h-2.5 w-2.5 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
        {status === "printing" ? "Sending to printer…" : "Waiting…"}
      </div>
    );
  }

  return (
    <button
      onClick={onPrint}
      className="flex items-center justify-center gap-1.5 w-full rounded-lg py-1.5 text-xs font-semibold text-white transition hover:opacity-90 active:scale-95"
      style={{
        background: side === "front"
          ? "linear-gradient(90deg, #0055cc, #0099ff)"
          : "linear-gradient(90deg, #1e3a5f, #2d5a8e)",
        boxShadow: side === "front" ? "0 0 12px rgba(0,150,255,0.3)" : "none",
      }}
    >
      <Printer size={12} />
      Print {side === "front" ? "Front" : "Back"}
    </button>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function PrinterDashboard() {
  const { user, logout } = useAuth();
  const [students, setStudents] = useState<PrintStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [connected, setConnected] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useRealtime();

  const fetchStudents = async () => {
    const token = localStorage.getItem("nexpay_token");
    const url = showAll
      ? "/api/printer/students/all"
      : "/api/printer/students";
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) {
      const data = await res.json();
      setStudents(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchStudents();
  }, [showAll]);

  // Re-fetch on real-time STUDENT events
  useEffect(() => {
    const handler = () => fetchStudents();
    window.addEventListener("nexpay:student", handler);
    return () => window.removeEventListener("nexpay:student", handler);
  }, [showAll]);

  // SSE connection status
  useEffect(() => {
    const online = () => setConnected(true);
    const offline = () => setConnected(false);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => { window.removeEventListener("online", online); window.removeEventListener("offline", offline); };
  }, []);

  const markPrinted = async (id: number) => {
    const token = localStorage.getItem("nexpay_token");
    await fetch(`/api/printer/students/${id}/mark-printed`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });
    setStudents(prev => prev.filter(s => s.id !== id));
  };

  const pending = students.filter(s => !s.cardPrinted);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "linear-gradient(160deg, #070d1f 0%, #040810 100%)" }}>
      <AccountSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      {/* Header */}
      <div className="sticky top-0 z-50 px-6 py-4 flex items-center justify-between"
        style={{ background: "rgba(7,13,31,0.95)", backdropFilter: "blur(12px)", borderBottom: "1px solid rgba(0,200,255,0.1)" }}>
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{ background: "linear-gradient(135deg, #00c8ff22, #0044ff22)", border: "1px solid rgba(0,200,255,0.3)" }}>
            <Printer size={18} className="text-cyan-400" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white">NexPay Card Printer</h1>
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-4 rounded-full overflow-hidden flex items-center justify-center text-[8px] font-bold text-white flex-shrink-0"
                style={{ background: user?.avatarUrl ? "transparent" : "linear-gradient(135deg, #00c8ff, #0066ff)" }}>
                {user?.avatarUrl
                  ? <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
                  : user?.fullName?.charAt(0)
                }
              </div>
              <p className="text-xs text-white/40">{user?.fullName}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Connection status */}
          <div className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${connected ? "text-emerald-400" : "text-red-400"}`}
            style={{ background: connected ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)" }}>
            {connected ? <Wifi size={11} /> : <WifiOff size={11} />}
            {connected ? "Live" : "Offline"}
          </div>

          {/* Queue count */}
          <div className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-cyan-300"
            style={{ background: "rgba(0,200,255,0.1)", border: "1px solid rgba(0,200,255,0.2)" }}>
            <Clock size={11} />
            {pending.length} in queue
          </div>

          {/* Toggle all */}
          <button
            onClick={() => setShowAll(v => !v)}
            className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-white/50 transition hover:text-white"
            style={{ border: "1px solid rgba(255,255,255,0.1)" }}
          >
            <CreditCard size={11} />
            {showAll ? "Queue only" : "Show all"}
          </button>

          <button
            onClick={() => fetchStudents()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-white/40 transition hover:text-white hover:bg-white/10"
            title="Refresh"
          >
            <RefreshCw size={14} />
          </button>

          <button
            onClick={() => setSettingsOpen(true)}
            className="flex h-8 w-8 items-center justify-center rounded-full text-white/40 transition hover:text-cyan-400 hover:bg-cyan-400/10"
            title="Account Settings"
          >
            <Settings size={14} />
          </button>

          <button
            onClick={logout}
            className="flex h-8 w-8 items-center justify-center rounded-full text-white/40 transition hover:text-red-400 hover:bg-red-400/10"
            title="Sign Out"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 px-6 py-6">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="h-8 w-8 rounded-full border-4 border-cyan-400 border-t-transparent animate-spin" />
          </div>
        ) : students.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center h-64 text-center"
          >
            <CheckCircle2 size={48} className="text-emerald-400 mb-4" />
            <h2 className="text-lg font-semibold text-white mb-1">All cards printed!</h2>
            <p className="text-sm text-white/40">No students in the print queue. New registrations will appear here in real time.</p>
          </motion.div>
        ) : (
          <>
            {showAll && students.some(s => s.cardPrinted) && (
              <p className="text-xs text-white/30 mb-4 flex items-center gap-1.5">
                <CheckCircle2 size={11} className="text-emerald-500" />
                Showing printed cards too. Switch to "Queue only" to hide them.
              </p>
            )}
            <motion.div layout className="grid gap-5 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
              <AnimatePresence mode="popLayout">
                {students.map(student => (
                  student.cardPrinted && !showAll ? null : (
                    <StudentCard
                      key={student.id}
                      student={student}
                      onMarkPrinted={markPrinted}
                    />
                  )
                ))}
              </AnimatePresence>
            </motion.div>
          </>
        )}
      </div>
    </div>
  );
}
