import { useState, useEffect, useRef } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useCreateStudent, useDepositFunds, useWithdrawFunds, useWithdrawSellerFunds, useListStudents, useListUsers } from "@workspace/api-client-react";
import { GlassCard, NeonButton, NeonInput } from "@/components/ui/FuturisticElements";
import { PlusCircle, ArrowDownCircle, ArrowUpCircle, Search, ScanLine, User, Wallet, Store, AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { Html5Qrcode } from "html5-qrcode";

type TransactionMode = "deposit" | "withdraw";
type StudentInfo = { id: number; fullName: string; studentId: string; balance: number; status: string; dailyLimit: number };
type SellerInfo = { id: number; fullName: string; username: string; balance: number };

function QRScanModal({
  open,
  onClose,
  onStudentFound,
  mode,
}: {
  open: boolean;
  onClose: () => void;
  onStudentFound: (student: StudentInfo) => void;
  mode: TransactionMode;
}) {
  const qrRef = useRef<Html5Qrcode | null>(null);
  const [scanning, setScanning] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [error, setError] = useState("");
  const { data: searchResults } = useListStudents({ search: searchInput || undefined });
  const { toast } = useToast();

  useEffect(() => {
    if (!open) {
      stopScanner();
      setError("");
      setSearchInput("");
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
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => { handleQrCode(decodedText); },
        () => {}
      );
    } catch {
      setError("Camera not available. Search for a student manually below.");
      setScanning(false);
    }
  };

  const stopScanner = async () => {
    if (qrRef.current) {
      try { await qrRef.current.stop(); } catch {}
      qrRef.current = null;
      setScanning(false);
    }
  };

  const handleQrCode = async (qrCode: string) => {
    await stopScanner();
    try {
      const res = await fetch(`/api/students/qr/${encodeURIComponent(qrCode)}`);
      if (!res.ok) {
        const err = await res.json();
        setError(err.message || "Student not found");
        setTimeout(startScanner, 1500);
        return;
      }
      const student = await res.json();
      onStudentFound(student);
    } catch {
      setError("Failed to look up student. Try again.");
      setTimeout(startScanner, 1500);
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
        <p className="text-sm text-slate-400 mt-1 mb-4">Point camera at student's card QR code, or search below.</p>

        <div id="qr-reader-agent" className="rounded-xl overflow-hidden bg-black/50 w-full" style={{ minHeight: 200 }} />

        {error && (
          <p className="text-rose-400 text-sm text-center mt-2">{error}</p>
        )}

        <div className="mt-4 border-t border-white/10 pt-4">
          <p className="text-xs text-slate-500 uppercase tracking-widest mb-2">Or search by name / ID</p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <input
              type="text"
              placeholder="Student name or ID..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full bg-input border border-white/10 rounded-xl pl-10 pr-4 py-3 text-white text-sm focus:outline-none focus:border-primary transition-all"
            />
          </div>
          {searchInput && searchResults && searchResults.length > 0 && (
            <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
              {searchResults.slice(0, 5).map(s => (
                <button
                  key={s.id}
                  onClick={() => { stopScanner(); onStudentFound(s as any); }}
                  className="w-full text-left p-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors flex items-center gap-3"
                >
                  <User className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-white">{s.fullName}</p>
                    <p className="text-xs text-slate-400 font-mono">{s.studentId} · {formatCurrency(s.balance)}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
          {searchInput && searchResults?.length === 0 && (
            <p className="text-xs text-slate-500 mt-2 text-center">No students found.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function AgentDashboard() {
  const { user } = useAuth();
  const [activeModal, setActiveModal] = useState<"register" | "scan-deposit" | "scan-withdraw" | "confirm-deposit" | "confirm-withdraw" | "seller-withdraw" | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<StudentInfo | null>(null);
  const [selectedSeller, setSelectedSeller] = useState<SellerInfo | null>(null);
  const [search, setSearch] = useState("");
  const [sellerSearch, setSellerSearch] = useState("");
  const [regData, setRegData] = useState({ fullName: "", studentId: "", phone: "", dailyLimit: 50000 });
  const [transData, setTransData] = useState({ amount: 0, pin: "" });
  const [sellerWithdrawData, setSellerWithdrawData] = useState({ amount: 0, pin: "" });

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: students } = useListStudents({ search: search || undefined });
  const { data: allUsers } = useListUsers({ role: "seller" });
  const sellers = allUsers?.filter(u => u.role === "seller") ?? [];
  const filteredSellers = sellerSearch
    ? sellers.filter(s => s.fullName.toLowerCase().includes(sellerSearch.toLowerCase()))
    : sellers;

  const createStudent = useCreateStudent();
  const deposit = useDepositFunds();
  const withdraw = useWithdrawFunds();
  const withdrawSeller = useWithdrawSellerFunds();

  const agentBalance = user?.balance ?? 0;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createStudent.mutateAsync({ data: regData });
      toast({ title: "Success", description: "Student registered successfully." });
      setActiveModal(null);
      setRegData({ fullName: "", studentId: "", phone: "", dailyLimit: 50000 });
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  const handleStudentFoundForScan = (student: StudentInfo, mode: TransactionMode) => {
    setSelectedStudent(student);
    setTransData({ amount: 0, pin: "" });
    setActiveModal(mode === "deposit" ? "confirm-deposit" : "confirm-withdraw");
  };

  const handleTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) return;
    const isDeposit = activeModal === "confirm-deposit";
    try {
      if (isDeposit) {
        await deposit.mutateAsync({ data: { studentId: selectedStudent.id, amount: transData.amount } });
        toast({ title: "Deposit Successful", description: `Added ${formatCurrency(transData.amount)} to ${selectedStudent.fullName}'s account.` });
      } else {
        await withdraw.mutateAsync({ data: { studentId: selectedStudent.id, amount: transData.amount, pin: transData.pin } });
        toast({ title: "Withdrawal Successful", description: `Deducted ${formatCurrency(transData.amount)} from ${selectedStudent.fullName}'s account.` });
      }
      setActiveModal(null);
      setSelectedStudent(null);
      setTransData({ amount: 0, pin: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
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
      toast({ title: "Withdrawal Successful", description: `Withdrew ${formatCurrency(sellerWithdrawData.amount)} from ${selectedSeller.fullName}'s account.` });
      setActiveModal(null);
      setSelectedSeller(null);
      setSellerWithdrawData({ amount: 0, pin: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Withdrawal Failed", description: e.message });
    }
  };

  const openTransFromCard = (mode: TransactionMode, student: StudentInfo) => {
    setSelectedStudent(student);
    setTransData({ amount: 0, pin: "" });
    setActiveModal(mode === "deposit" ? "confirm-deposit" : "confirm-withdraw");
  };

  const depositInsufficient = activeModal === "confirm-deposit" && transData.amount > 0 && transData.amount > agentBalance;

  return (
    <SidebarLayout role="agent">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Agent Operations</h1>
            <p className="text-muted-foreground mt-1">Scan a student's card or search to process funds.</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <NeonButton variant="secondary" onClick={() => setActiveModal("scan-deposit")}>
              <ScanLine size={18} /> Scan & Deposit
            </NeonButton>
            <NeonButton variant="danger" className="bg-orange-600/80 border-orange-500" onClick={() => setActiveModal("scan-withdraw")}>
              <ScanLine size={18} /> Scan & Withdraw
            </NeonButton>
            <NeonButton className="bg-purple-600/80 border-purple-500 hover:bg-purple-500/80" onClick={() => { setSelectedSeller(null); setSellerSearch(""); setSellerWithdrawData({ amount: 0, pin: "" }); setActiveModal("seller-withdraw"); }}>
              <Store size={18} /> Seller Withdraw
            </NeonButton>
            <NeonButton onClick={() => setActiveModal("register")}>
              <PlusCircle size={18} /> Register
            </NeonButton>
          </div>
        </div>

        {/* Agent Wallet Balance Card */}
        <GlassCard className="p-6 border-emerald-500/20">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center flex-shrink-0">
              <Wallet className="w-7 h-7 text-emerald-400" />
            </div>
            <div className="flex-1">
              <p className="text-sm text-slate-400 mb-1">Your Agent Wallet Balance</p>
              <p className="text-3xl font-display font-black text-emerald-400">{formatCurrency(agentBalance)}</p>
              <p className="text-xs text-slate-500 mt-1">This balance is used when depositing funds into student accounts. Contact admin to top up.</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="mb-6 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
            <input
              type="text"
              placeholder="Search by name, ID or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-input border border-white/10 rounded-xl pl-11 pr-4 py-4 text-white text-lg focus:outline-none focus:border-primary transition-all"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {students?.map(student => (
              <GlassCard key={student.id} className="p-5 flex flex-col bg-white/5 hover:bg-white/10 transition-colors">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-lg text-white">{student.fullName}</h3>
                    <p className="text-xs text-muted-foreground font-mono mt-1">ID: {student.studentId}</p>
                  </div>
                  <div className={`px-2 py-1 rounded text-xs font-bold ${student.status === 'active' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                    {student.status}
                  </div>
                </div>

                <div className="py-4 my-2 border-y border-white/10">
                  <p className="text-sm text-slate-400">Current Balance</p>
                  <p className="text-2xl font-display font-black text-emerald-400">{formatCurrency(student.balance)}</p>
                </div>

                <div className="flex gap-2 mt-auto pt-2">
                  <NeonButton
                    variant="secondary"
                    className="flex-1 px-2 py-2 text-sm"
                    disabled={student.status !== 'active'}
                    onClick={() => openTransFromCard("deposit", student as any)}
                  >
                    <ArrowDownCircle size={16} /> Deposit
                  </NeonButton>
                  <NeonButton
                    variant="danger"
                    className="flex-1 px-2 py-2 text-sm bg-rose-600 border-rose-500 glow-none"
                    disabled={student.status !== 'active'}
                    onClick={() => openTransFromCard("withdraw", student as any)}
                  >
                    <ArrowUpCircle size={16} /> Withdraw
                  </NeonButton>
                </div>
              </GlassCard>
            ))}
            {students?.length === 0 && search && (
              <div className="col-span-full py-12 text-center text-muted-foreground">No students found matching your search.</div>
            )}
            {students?.length === 0 && !search && (
              <div className="col-span-full py-12 text-center text-muted-foreground">Search to find a student.</div>
            )}
          </div>
        </GlassCard>

        {/* QR Scan Modals */}
        <QRScanModal
          open={activeModal === "scan-deposit"}
          onClose={() => setActiveModal(null)}
          mode="deposit"
          onStudentFound={(s) => handleStudentFoundForScan(s, "deposit")}
        />
        <QRScanModal
          open={activeModal === "scan-withdraw"}
          onClose={() => setActiveModal(null)}
          mode="withdraw"
          onStudentFound={(s) => handleStudentFoundForScan(s, "withdraw")}
        />

        {/* Register Dialog */}
        <Dialog open={activeModal === "register"} onOpenChange={(open) => !open && setActiveModal(null)}>
          <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
            <DialogHeader><DialogTitle>Register New Student</DialogTitle></DialogHeader>
            <form onSubmit={handleRegister} className="space-y-4 mt-4">
              <NeonInput required placeholder="Full Name" value={regData.fullName} onChange={e => setRegData({...regData, fullName: e.target.value})} />
              <NeonInput required placeholder="Student ID (Roll No.)" value={regData.studentId} onChange={e => setRegData({...regData, studentId: e.target.value})} />
              <NeonInput required placeholder="Phone Number" value={regData.phone} onChange={e => setRegData({...regData, phone: e.target.value})} />
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Daily Spending Limit (UGX)</label>
                <NeonInput type="number" required min={1} value={regData.dailyLimit} onChange={e => setRegData({...regData, dailyLimit: Number(e.target.value)})} />
              </div>
              <NeonButton type="submit" className="w-full" isLoading={createStudent.isPending}>Register Card</NeonButton>
            </form>
          </DialogContent>
        </Dialog>

        {/* Confirm Deposit/Withdraw Dialog */}
        <Dialog
          open={activeModal === "confirm-deposit" || activeModal === "confirm-withdraw"}
          onOpenChange={(open) => { if (!open) { setActiveModal(null); setSelectedStudent(null); } }}
        >
          <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
            <DialogHeader>
              <DialogTitle className={`font-display text-xl ${activeModal === 'confirm-deposit' ? 'text-emerald-400' : 'text-orange-400'}`}>
                {activeModal === 'confirm-deposit' ? 'Deposit Funds' : 'Withdraw Funds'}
              </DialogTitle>
            </DialogHeader>

            {activeModal === 'confirm-deposit' && (
              <div className="flex items-center gap-2 text-sm text-slate-400 bg-white/5 rounded-lg px-3 py-2">
                <Wallet className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>Your wallet: <strong className="text-emerald-400">{formatCurrency(agentBalance)}</strong></span>
              </div>
            )}

            {selectedStudent && (
              <div className="my-3 p-4 bg-white/5 rounded-xl border border-white/10 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center font-bold text-white flex-shrink-0">
                  {selectedStudent.fullName.charAt(0)}
                </div>
                <div>
                  <p className="font-bold text-white">{selectedStudent.fullName}</p>
                  <p className="text-xs text-slate-400 font-mono">ID: {selectedStudent.studentId}</p>
                  <p className="text-sm font-semibold text-emerald-400 mt-0.5">Balance: {formatCurrency(selectedStudent.balance)}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleTransaction} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Amount (UGX)</label>
                <NeonInput type="number" required min={1} step="1" value={transData.amount || ''} onChange={e => setTransData({...transData, amount: Number(e.target.value)})} />
                {depositInsufficient && (
                  <div className="flex items-center gap-2 mt-2 text-amber-400 text-xs">
                    <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                    <span>Amount exceeds your wallet balance ({formatCurrency(agentBalance)}). Contact admin to top up.</span>
                  </div>
                )}
              </div>
              {activeModal === "confirm-withdraw" && (
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Your Agent PIN</label>
                  <NeonInput type="password" required maxLength={4} placeholder="****" value={transData.pin} onChange={e => setTransData({...transData, pin: e.target.value})} />
                </div>
              )}
              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => { setActiveModal(null); setSelectedStudent(null); }}
                  className="flex-1 px-4 py-3 rounded-xl border border-white/10 text-slate-400 hover:bg-white/5 transition-colors text-sm"
                >
                  Cancel
                </button>
                <NeonButton
                  type="submit"
                  className="flex-1"
                  variant={activeModal === "confirm-deposit" ? "primary" : "danger"}
                  disabled={depositInsufficient}
                  isLoading={activeModal === "confirm-deposit" ? deposit.isPending : withdraw.isPending}
                >
                  Confirm {activeModal === "confirm-deposit" ? "Deposit" : "Withdrawal"}
                </NeonButton>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Seller Withdraw Dialog */}
        <Dialog open={activeModal === "seller-withdraw"} onOpenChange={(open) => { if (!open) { setActiveModal(null); setSelectedSeller(null); } }}>
          <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-xl text-purple-400 flex items-center gap-2">
                <Store className="w-5 h-5" /> Seller Withdrawal
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-slate-400 mb-4">Withdraw earnings from a seller's account. Funds go to your wallet.</p>

            {!selectedSeller ? (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <input
                    type="text"
                    placeholder="Search seller by name..."
                    value={sellerSearch}
                    onChange={(e) => setSellerSearch(e.target.value)}
                    className="w-full bg-input border border-white/10 rounded-xl pl-10 pr-4 py-3 text-white text-sm focus:outline-none focus:border-primary transition-all"
                  />
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {filteredSellers.map(seller => (
                    <button
                      key={seller.id}
                      onClick={() => { setSelectedSeller(seller as any); setSellerWithdrawData({ amount: 0, pin: "" }); }}
                      className="w-full text-left p-4 rounded-xl bg-white/5 hover:bg-white/10 transition-colors border border-white/5 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-300 font-bold">
                          {seller.fullName.charAt(0)}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">{seller.fullName}</p>
                          <p className="text-xs text-slate-400 font-mono">@{seller.username}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-400">Balance</p>
                        <p className={`text-sm font-bold ${(seller.balance ?? 0) > 0 ? 'text-emerald-400' : 'text-slate-500'}`}>
                          {formatCurrency(seller.balance ?? 0)}
                        </p>
                      </div>
                    </button>
                  ))}
                  {filteredSellers.length === 0 && (
                    <p className="text-center text-slate-500 text-sm py-6">No sellers found.</p>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSellerWithdraw} className="space-y-4">
                <div className="p-4 bg-white/5 rounded-xl border border-white/10 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-white">{selectedSeller.fullName}</p>
                    <p className="text-xs text-slate-400 font-mono">@{selectedSeller.username}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">Available</p>
                    <p className="text-emerald-400 font-bold">{formatCurrency(selectedSeller.balance ?? 0)}</p>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Amount to Withdraw (UGX)</label>
                  <NeonInput
                    type="number"
                    required
                    min={1}
                    max={selectedSeller.balance}
                    step="1"
                    value={sellerWithdrawData.amount || ""}
                    onChange={e => setSellerWithdrawData({...sellerWithdrawData, amount: Number(e.target.value)})}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Your Agent PIN</label>
                  <NeonInput
                    type="password"
                    required
                    maxLength={4}
                    placeholder="****"
                    value={sellerWithdrawData.pin}
                    onChange={e => setSellerWithdrawData({...sellerWithdrawData, pin: e.target.value})}
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSeller(null)}
                    className="flex-1 px-4 py-3 rounded-xl border border-white/10 text-slate-400 hover:bg-white/5 transition-colors text-sm"
                  >
                    Back
                  </button>
                  <NeonButton
                    type="submit"
                    className="flex-1 bg-purple-600/80 border-purple-500 hover:bg-purple-500/80"
                    isLoading={withdrawSeller.isPending}
                  >
                    Confirm Withdrawal
                  </NeonButton>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </SidebarLayout>
  );
}
