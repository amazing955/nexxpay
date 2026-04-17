import { useState, useEffect, useRef } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useCreateStudent, useDepositFunds, useWithdrawFunds, useWithdrawSellerFunds, useListUsers, useCreateWithdrawalRequest, useListWithdrawalRequests } from "@workspace/api-client-react";
import { GlassCard, NeonButton, NeonInput, MoneyDisplay } from "@/components/ui/FuturisticElements";
import { PlusCircle, ScanLine, Wallet, Store, AlertTriangle, GraduationCap, ArrowUpFromLine, Clock } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { Html5Qrcode } from "html5-qrcode";

type TransactionMode = "deposit" | "withdraw";
type SellerInfo = { id: number; fullName: string; username: string; balance: number };

function QRScanModal({
  open,
  onClose,
  mode,
  onQrDetected,
}: {
  open: boolean;
  onClose: () => void;
  mode: TransactionMode;
  onQrDetected: (qrCode: string) => void;
}) {
  const qrRef = useRef<Html5Qrcode | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    if (!open) {
      stopScanner();
      setError("");
      return;
    }
    setTimeout(startScanner, 300);
  }, [open]);

  const startScanner = async () => {
    if (qrRef.current || scanning) return;
    const el = document.getElementById("qr-reader-agent");
    if (!el) return;
    try {
      const scanner = new Html5Qrcode("qr-reader-agent");
      qrRef.current = scanner;
      setScanning(true);
      setError("");
      await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 220, height: 220 } }, (decodedText) => onQrDetected(decodedText), () => {});
    } catch {
      setError("Camera not available. Ask a student to present the card again.");
      setScanning(false);
      toast({ variant: "destructive", title: "Camera unavailable", description: "Use the card again or try another device." });
    }
  };

  const stopScanner = async () => {
    if (qrRef.current) {
      try { await qrRef.current.stop(); } catch {}
      qrRef.current = null;
      setScanning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle className={`font-display text-xl flex items-center gap-2 ${mode === 'deposit' ? 'text-emerald-400' : 'text-orange-400'}`}>
            <ScanLine className="w-5 h-5" />
            Scan Card to {mode === 'deposit' ? 'Deposit' : 'Withdraw'}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-slate-400 mt-1 mb-4">Point camera at the student card QR code.</p>
        <div id="qr-reader-agent" className="rounded-xl overflow-hidden bg-black/50 w-full" style={{ minHeight: 240 }} />
        {error && <p className="text-rose-400 text-sm text-center mt-2">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}

export default function AgentDashboard() {
  const { user } = useAuth();
  const [activeModal, setActiveModal] = useState<"scan-deposit" | "scan-withdraw" | "confirm-deposit" | "confirm-withdraw" | "seller-withdraw" | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<{ id: number; fullName: string; studentId: string; balance: number; status: string } | null>(null);
  const [selectedSeller, setSelectedSeller] = useState<SellerInfo | null>(null);
  const [sellerSearch, setSellerSearch] = useState("");
  const [regData, setRegData] = useState({ fullName: "", studentId: "", phone: "", schoolName: "", dailyLimit: 50000, pin: "" });
  const [transData, setTransData] = useState({ amount: 0, pin: "" });
  const [sellerWithdrawData, setSellerWithdrawData] = useState({ amount: 0, pin: "" });

  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: allUsers } = useListUsers({ role: "seller" });
  const sellers = allUsers?.filter(u => u.role === "seller") ?? [];
  const filteredSellers = sellerSearch ? sellers.filter(s => s.fullName.toLowerCase().includes(sellerSearch.toLowerCase())) : sellers;

  const [withdrawReqOpen, setWithdrawReqOpen] = useState(false);
  const [withdrawReqAmount, setWithdrawReqAmount] = useState<number>(0);
  const [withdrawReqNote, setWithdrawReqNote] = useState("");
  const [withdrawReqPin, setWithdrawReqPin] = useState("");

  const createStudent = useCreateStudent();
  const deposit = useDepositFunds();
  const withdraw = useWithdrawFunds();
  const withdrawSeller = useWithdrawSellerFunds();
  const createWithdrawal = useCreateWithdrawalRequest();
  const { data: myRequests } = useListWithdrawalRequests();

  const agentBalance = user?.balance ?? 0;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regData.pin || regData.pin.length < 4) {
      toast({ variant: "destructive", title: "PIN Required", description: "Please set a 4-digit PIN for the student." });
      return;
    }
    try {
      await createStudent.mutateAsync({ data: regData });
      toast({ title: "Success", description: "Student registered successfully." });
      setRegData({ fullName: "", studentId: "", phone: "", schoolName: "", dailyLimit: 50000, pin: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  const handleQrDetected = async (qrCode: string) => {
    try {
      const res = await fetch(`/api/students/qr/${encodeURIComponent(qrCode)}`);
      if (!res.ok) throw new Error("Student not found");
      const student = await res.json();
      setSelectedStudent(student);
      setTransData({ amount: 0, pin: "" });
      setActiveModal(activeModal === "scan-deposit" ? "confirm-deposit" : "confirm-withdraw");
    } catch (e: any) {
      toast({ variant: "destructive", title: "Invalid Card", description: e.message });
    }
  };

  const handleTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    const isDeposit = activeModal === "confirm-deposit";
    try {
      if (isDeposit) {
        await deposit.mutateAsync({ data: { studentId: selectedStudent.id, amount: transData.amount, pin: transData.pin } });
        toast({ title: "Deposit Successful", description: `Added ${formatCurrency(transData.amount)} to the student account.` });
      } else {
        await withdraw.mutateAsync({ data: { studentId: selectedStudent.id, amount: transData.amount, pin: transData.pin } });
        toast({ title: "Withdrawal Successful", description: `Withdrew ${formatCurrency(transData.amount)} from the student account.` });
      }
      setActiveModal(null);
      setSelectedStudent(null);
      setTransData({ amount: 0, pin: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Transaction Failed", description: e.message });
    }
  };

  const handleSellerWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSeller) return;
    try {
      await withdrawSeller.mutateAsync({ data: { sellerId: selectedSeller.id, amount: sellerWithdrawData.amount, pin: sellerWithdrawData.pin } });
      toast({ title: "Withdrawal Successful", description: `Withdrew ${formatCurrency(sellerWithdrawData.amount)} from ${selectedSeller.fullName}.` });
      setActiveModal(null);
      setSelectedSeller(null);
      setSellerWithdrawData({ amount: 0, pin: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Withdrawal Failed", description: e.message });
    }
  };

  const depositInsufficient = activeModal === "confirm-deposit" && transData.amount > 0 && transData.amount > agentBalance;

  return (
    <SidebarLayout role="agent">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Agent Operations</h1>
            <p className="text-muted-foreground mt-1">Register students and scan cards for wallet actions.</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <NeonButton variant="secondary" onClick={() => setActiveModal("scan-deposit")}>Scan & Deposit</NeonButton>
            <NeonButton variant="danger" className="bg-orange-600/80 border-orange-500" onClick={() => setActiveModal("scan-withdraw")}>Scan & Withdraw</NeonButton>
            <NeonButton className="bg-purple-600/80 border-purple-500 hover:bg-purple-500/80" onClick={() => { setSelectedSeller(null); setSellerSearch(""); setSellerWithdrawData({ amount: 0, pin: "" }); setActiveModal("seller-withdraw"); }}>Seller Withdraw</NeonButton>
            <NeonButton className="bg-amber-600/80 border-amber-500 hover:bg-amber-500/80 flex items-center gap-2" onClick={() => setWithdrawReqOpen(true)}>
              <ArrowUpFromLine className="w-4 h-4" /> Request Withdrawal
            </NeonButton>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <GlassCard className="p-6 border-emerald-500/20 lg:col-span-1">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center flex-shrink-0">
                <Wallet className="w-7 h-7 text-emerald-400" />
              </div>
              <div className="flex-1">
                <p className="text-sm text-slate-400 mb-1">Your Agent Wallet Balance</p>
                <MoneyDisplay amount={agentBalance} className="text-emerald-400" />
                <p className="text-xs text-slate-500 mt-1">Deposits are limited by this balance.</p>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-6 lg:col-span-2">
            <div className="flex items-start gap-4 mb-5">
              <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h2 className="text-xl font-display font-bold text-white">Register Student</h2>
                <p className="text-sm text-slate-400">Add a student using their name, parent contact, and school.</p>
              </div>
            </div>
            <form onSubmit={handleRegister} className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Student Name</label>
                <NeonInput required value={regData.fullName} onChange={(e) => setRegData({ ...regData, fullName: e.target.value })} placeholder="Full name" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Student ID</label>
                <NeonInput required value={regData.studentId} onChange={(e) => setRegData({ ...regData, studentId: e.target.value })} placeholder="Unique student ID" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Parent Contact</label>
                <NeonInput required value={regData.phone} onChange={(e) => setRegData({ ...regData, phone: e.target.value })} placeholder="Parent phone number" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">School</label>
                <NeonInput required value={regData.schoolName} onChange={(e) => setRegData({ ...regData, schoolName: e.target.value })} placeholder="School name" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Daily Limit (UGX)</label>
                <NeonInput type="number" min={1} step="1" value={regData.dailyLimit} onChange={(e) => setRegData({ ...regData, dailyLimit: Number(e.target.value) })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Student PIN <span className="text-slate-500 font-normal">(4 digits)</span></label>
                <NeonInput type="password" required maxLength={6} placeholder="e.g. 1234" value={regData.pin} onChange={(e) => setRegData({ ...regData, pin: e.target.value })} />
              </div>
              <div className="flex items-end">
                <NeonButton type="submit" className="w-full" isLoading={createStudent.isPending}><PlusCircle className="w-4 h-4" /> Register Student</NeonButton>
              </div>
            </form>
          </GlassCard>
        </div>

        <GlassCard className="p-6 text-center">
          <p className="text-slate-300 text-lg">Student lookup is disabled for agents.</p>
          <p className="text-slate-500 text-sm mt-2">Use Scan & Deposit or Scan & Withdraw to process a card.</p>
        </GlassCard>

        <Dialog open={activeModal === "scan-deposit" || activeModal === "scan-withdraw"} onOpenChange={(open) => { if (!open) setActiveModal(null); }}>
          <QRScanModal
            open={activeModal === "scan-deposit" || activeModal === "scan-withdraw"}
            onClose={() => setActiveModal(null)}
            mode={activeModal === "scan-deposit" ? "deposit" : "withdraw"}
            onQrDetected={handleQrDetected}
          />
        </Dialog>

        <Dialog open={activeModal === "confirm-deposit" || activeModal === "confirm-withdraw"} onOpenChange={(open) => { if (!open) { setActiveModal(null); setSelectedStudent(null); } }}>
          <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
            <DialogHeader>
              <DialogTitle className={`font-display text-xl ${activeModal === 'confirm-deposit' ? 'text-emerald-400' : 'text-orange-400'}`}>
                {activeModal === 'confirm-deposit' ? 'Deposit Funds' : 'Withdraw Funds'}
              </DialogTitle>
            </DialogHeader>
            {selectedStudent && (
              <div className="my-3 p-4 bg-white/5 rounded-xl border border-white/10">
                <p className="font-bold text-white">{selectedStudent.fullName}</p>
                <p className="text-xs text-slate-400 font-mono">ID: {selectedStudent.studentId}</p>
                <p className="text-sm font-semibold text-emerald-400 mt-0.5">Balance: {formatCurrency(selectedStudent.balance)}</p>
              </div>
            )}
            <form onSubmit={handleTransaction} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Amount (UGX)</label>
                <NeonInput type="number" required min={1} step="1" value={transData.amount || ''} onChange={e => setTransData({...transData, amount: Number(e.target.value)})} />
                {depositInsufficient && <div className="flex items-center gap-2 mt-2 text-amber-400 text-xs"><AlertTriangle className="w-3 h-3" /> Amount exceeds your wallet balance.</div>}
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">
                  {activeModal === "confirm-deposit" ? "Your Agent PIN" : "Student's PIN"}
                </label>
                <p className="text-xs text-slate-500 mb-2">
                  {activeModal === "confirm-deposit"
                    ? "Enter your agent PIN to authorise this deposit."
                    : "Hand the device to the student to enter their card PIN."}
                </p>
                <NeonInput type="password" required maxLength={6} placeholder="••••" value={transData.pin} onChange={e => setTransData({...transData, pin: e.target.value})} />
              </div>
              <div className="pt-4 flex gap-3">
                <button type="button" onClick={() => { setActiveModal(null); setSelectedStudent(null); }} className="flex-1 px-4 py-3 rounded-xl border border-white/10 text-slate-400 hover:bg-white/5 transition-colors text-sm">Cancel</button>
                <NeonButton type="submit" className="flex-1" variant={activeModal === "confirm-deposit" ? "primary" : "danger"} disabled={depositInsufficient} isLoading={activeModal === "confirm-deposit" ? deposit.isPending : withdraw.isPending}>Confirm {activeModal === "confirm-deposit" ? "Deposit" : "Withdrawal"}</NeonButton>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog open={activeModal === "seller-withdraw"} onOpenChange={(open) => { if (!open) { setActiveModal(null); setSelectedSeller(null); } }}>
          <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
            <DialogHeader><DialogTitle className="font-display text-xl text-purple-400 flex items-center gap-2"><Store className="w-5 h-5" /> Seller Withdrawal</DialogTitle></DialogHeader>
            {!selectedSeller ? (
              <div className="space-y-3">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search seller by name..."
                    value={sellerSearch}
                    onChange={(e) => setSellerSearch(e.target.value)}
                    className="w-full bg-input border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-primary transition-all"
                  />
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {filteredSellers.map(seller => (
                    <button key={seller.id} onClick={() => { setSelectedSeller(seller as any); setSellerWithdrawData({ amount: 0, pin: "" }); }} className="w-full text-left p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-colors border border-white/5 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-white">{seller.fullName}</p>
                        <p className="text-xs text-slate-400 font-mono">@{seller.username}</p>
                      </div>
                      <p className="text-sm font-bold text-emerald-400">{formatCurrency(seller.balance ?? 0)}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSellerWithdraw} className="space-y-4">
                <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                  <p className="font-bold text-white">{selectedSeller.fullName}</p>
                  <p className="text-xs text-slate-400 font-mono">@{selectedSeller.username}</p>
                  <p className="text-sm font-semibold text-emerald-400 mt-1">Balance: {formatCurrency(selectedSeller.balance ?? 0)}</p>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Amount to Withdraw (UGX)</label>
                  <NeonInput type="number" required min={1} step="1" value={sellerWithdrawData.amount || ""} onChange={e => setSellerWithdrawData({...sellerWithdrawData, amount: Number(e.target.value)})} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Your Agent PIN</label>
                  <NeonInput type="password" required maxLength={4} placeholder="****" value={sellerWithdrawData.pin} onChange={e => setSellerWithdrawData({...sellerWithdrawData, pin: e.target.value})} />
                </div>
                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setSelectedSeller(null)} className="flex-1 px-4 py-3 rounded-xl border border-white/10 text-slate-400 hover:bg-white/5 transition-colors text-sm">Back</button>
                  <NeonButton type="submit" className="flex-1 bg-purple-600/80 border-purple-500 hover:bg-purple-500/80" isLoading={withdrawSeller.isPending}>Confirm Withdrawal</NeonButton>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>

        {/* Withdrawal Request Dialog */}
        <Dialog open={withdrawReqOpen} onOpenChange={setWithdrawReqOpen}>
          <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-xl text-amber-400 flex items-center gap-2">
                <ArrowUpFromLine className="w-5 h-5" /> Request Withdrawal
              </DialogTitle>
            </DialogHeader>
            <div className="mt-2 mb-4 p-3 bg-white/5 rounded-xl border border-white/10">
              <p className="text-xs text-slate-400 mb-1">Your Agent Balance</p>
              <MoneyDisplay amount={agentBalance} className="text-emerald-400" />
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (!withdrawReqAmount || withdrawReqAmount <= 0) return;
              try {
                await createWithdrawal.mutateAsync({ data: { amount: withdrawReqAmount, note: withdrawReqNote || undefined, pin: withdrawReqPin } });
                toast({ title: "Withdrawal Requested", description: "Your request has been submitted. Admin will review and approve shortly." });
                setWithdrawReqOpen(false);
                setWithdrawReqAmount(0);
                setWithdrawReqNote("");
                setWithdrawReqPin("");
                queryClient.invalidateQueries({ queryKey: ["/api/withdrawal-requests"] });
              } catch (err: any) {
                toast({ variant: "destructive", title: "Request Failed", description: err.message });
              }
            }} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Amount to Withdraw (UGX)</label>
                <NeonInput
                  type="number" required min={1} max={agentBalance} step="1"
                  value={withdrawReqAmount || ""}
                  onChange={e => setWithdrawReqAmount(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Note <span className="text-slate-500">(optional)</span></label>
                <NeonInput placeholder="e.g. Agent payout" value={withdrawReqNote} onChange={e => setWithdrawReqNote(e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Your PIN</label>
                <NeonInput type="password" required maxLength={6} placeholder="••••" value={withdrawReqPin} onChange={e => setWithdrawReqPin(e.target.value)} />
              </div>
              <div className="pt-2 flex gap-3">
                <button type="button" onClick={() => setWithdrawReqOpen(false)} className="flex-1 px-4 py-3 rounded-xl border border-white/10 text-slate-400 hover:bg-white/5 transition-colors text-sm">Cancel</button>
                <NeonButton type="submit" className="flex-1 bg-amber-600/80 border-amber-500" isLoading={createWithdrawal.isPending}>Submit Request</NeonButton>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {myRequests && myRequests.length > 0 && (
          <GlassCard className="p-6">
            <h2 className="text-lg font-display font-semibold text-white mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-400" /> My Withdrawal Requests
            </h2>
            <div className="space-y-3">
              {myRequests.slice(0, 5).map(req => (
                <div key={req.id} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
                  <div>
                    <p className="font-bold text-white">{formatCurrency(req.amount)}</p>
                    {req.note && <p className="text-xs text-slate-400">{req.note}</p>}
                  </div>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                    req.status === "pending" ? "bg-amber-500/10 text-amber-400" :
                    req.status === "approved" ? "bg-emerald-500/10 text-emerald-400" :
                    "bg-rose-500/10 text-rose-400"
                  }`}>{req.status}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        )}
      </div>
    </SidebarLayout>
  );
}
