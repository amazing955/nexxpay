import { useEffect, useState, useRef } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useGetStudentByQr, useMakePayment, useCreateWithdrawalRequest, useListWithdrawalRequests } from "@workspace/api-client-react";
import { GlassCard, NeonButton, NeonInput, MoneyDisplay } from "@/components/ui/FuturisticElements";
import { Html5QrcodeScanner } from "html5-qrcode";
import { formatCurrency } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, ScanLine, Wallet, ArrowUpFromLine, Clock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

export default function SellerPOS() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [scannedQR, setScannedQR] = useState<string | null>(null);
  const [amount, setAmount] = useState<number | "">("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<number | "">("");
  const [withdrawNote, setWithdrawNote] = useState("");
  const [withdrawPin, setWithdrawPin] = useState("");
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  const { toast } = useToast();

  const { data: student, isError, remove } = useGetStudentByQr(scannedQR || "", {
    query: { enabled: !!scannedQR, retry: false }
  });

  const payment = useMakePayment();
  const createWithdrawal = useCreateWithdrawalRequest();
  const { data: myRequests } = useListWithdrawalRequests();
  const pendingRequests = myRequests?.filter(r => r.status === "pending") ?? [];

  useEffect(() => {
    if (!scannedQR) {
      scannerRef.current = new Html5QrcodeScanner(
        "reader",
        { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1.0 },
        false
      );
      scannerRef.current.render(
        (decodedText) => {
          scannerRef.current?.pause(true);
          setScannedQR(decodedText);
        },
        () => {}
      );
    }
    return () => {
      if (scannerRef.current) {
        try { scannerRef.current.clear(); } catch {}
      }
    };
  }, [scannedQR]);

  useEffect(() => {
    if (isError) {
      toast({ variant: "destructive", title: "Invalid Card", description: "This QR code is not recognized by NexPay." });
      handleReset();
    }
  }, [isError]);

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || !amount) return;
    try {
      await payment.mutateAsync({ data: { studentId: student.id, amount: Number(amount) } });
      setIsSuccess(true);
      toast({ title: "Payment Successful", description: `${formatCurrency(Number(amount))} received.` });
      setTimeout(() => { handleReset(); }, 3000);
    } catch (err: any) {
      toast({ variant: "destructive", title: "Payment Failed", description: err.message });
    }
  };

  const handleReset = () => {
    setScannedQR(null);
    setAmount("");
    setIsSuccess(false);
    remove();
  };

  const handleWithdrawalRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!withdrawAmount || Number(withdrawAmount) <= 0) return;
    try {
      await createWithdrawal.mutateAsync({ data: { amount: Number(withdrawAmount), note: withdrawNote || undefined, pin: withdrawPin } });
      toast({ title: "Withdrawal Requested", description: "Your request has been submitted. Admin will review and approve shortly." });
      setWithdrawOpen(false);
      setWithdrawAmount("");
      setWithdrawNote("");
      setWithdrawPin("");
      queryClient.invalidateQueries({ queryKey: ["/api/withdrawal-requests"] });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Request Failed", description: err.message });
    }
  };

  const sellerBalance = user?.balance ?? 0;

  return (
    <SidebarLayout role="seller">
      <div className="max-w-5xl mx-auto flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Point of Sale</h1>
            <p className="text-muted-foreground mt-1">Scan student card and enter amount.</p>
          </div>
          <div className="flex flex-col gap-3 items-end">
            <GlassCard className="p-4 border-emerald-500/20 flex items-center gap-3 min-w-56">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center flex-shrink-0">
                <Wallet className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <p className="text-xs text-slate-400">My Earnings</p>
                <MoneyDisplay amount={sellerBalance} className="text-emerald-400" />
              </div>
            </GlassCard>
            <NeonButton
              className="bg-amber-600/80 border-amber-500 hover:bg-amber-500/80 flex items-center gap-2 w-full"
              onClick={() => setWithdrawOpen(true)}
            >
              <ArrowUpFromLine className="w-4 h-4" /> Request Withdrawal
            </NeonButton>
            {pendingRequests.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-amber-400">
                <Clock className="w-3 h-3" />
                <span>{pendingRequests.length} pending request(s)</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Scanner Side */}
          <GlassCard className="flex-1 flex flex-col p-6 min-h-[400px]">
            <h2 className="text-xl font-display font-semibold mb-4 text-white flex items-center gap-2">
              <ScanLine className="text-primary" /> Camera Scanner
            </h2>
            <div className="flex-1 bg-black/50 rounded-xl overflow-hidden border border-white/5 relative flex items-center justify-center">
              {!scannedQR ? (
                <div id="reader" className="w-full h-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover" />
              ) : (
                <div className="text-center p-6">
                  <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-500/50">
                    <CheckCircle2 className="w-10 h-10 text-emerald-400" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">Scan Captured</h3>
                  <NeonButton variant="ghost" onClick={handleReset} className="mt-4">Rescan</NeonButton>
                </div>
              )}
            </div>
          </GlassCard>

          {/* Payment Side */}
          <GlassCard className="flex-1 p-6 flex flex-col">
            <h2 className="text-xl font-display font-semibold mb-4 text-white">Transaction Details</h2>
            <AnimatePresence mode="wait">
              {!student && !scannedQR && (
                <motion.div
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="flex-1 flex flex-col items-center justify-center text-muted-foreground border-2 border-dashed border-white/10 rounded-xl"
                >
                  <ScanLine className="w-16 h-16 mb-4 opacity-50" />
                  <p className="text-lg">Waiting for card scan...</p>
                </motion.div>
              )}
              {student && !isSuccess && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                  className="flex-1 flex flex-col"
                >
                  <div className="bg-primary/10 border border-primary/20 rounded-xl p-5 mb-6">
                    <p className="text-sm text-primary mb-1">Student Identified</p>
                    <p className="text-2xl font-display font-bold text-white">{student.fullName}</p>
                    <p className="text-sm text-slate-400 font-mono mt-1">ID: {student.studentId}</p>
                    <div className="mt-4 pt-4 border-t border-primary/20 flex justify-between items-end">
                      <div>
                        <p className="text-xs text-slate-400 mb-1">Available Balance</p>
                        <MoneyDisplay amount={student.balance} className="text-emerald-400" />
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-400 mb-1">Remaining Daily Limit</p>
                        <MoneyDisplay amount={student.dailyLimit - student.dailySpent} className="text-white" />
                      </div>
                    </div>
                  </div>
                  <form onSubmit={handlePayment} className="mt-auto space-y-6">
                    <div>
                      <label className="text-sm font-semibold text-slate-300 block mb-2">Purchase Amount (UGX)</label>
                      <NeonInput
                        type="number" step="1" min="1" required value={amount}
                        onChange={(e) => setAmount(Number(e.target.value))}
                        className="text-2xl font-display font-bold" placeholder="0"
                      />
                    </div>
                    <NeonButton
                      type="submit" className="w-full py-4 text-lg" isLoading={payment.isPending}
                      disabled={!amount || Number(amount) > student.balance || Number(amount) > (student.dailyLimit - student.dailySpent)}
                    >
                      Complete Payment
                    </NeonButton>
                  </form>
                </motion.div>
              )}
              {isSuccess && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                  className="flex-1 flex flex-col items-center justify-center text-center space-y-4"
                >
                  <div className="w-24 h-24 bg-emerald-500/20 rounded-full flex items-center justify-center border-2 border-emerald-500 glow-cyan">
                    <CheckCircle2 className="w-12 h-12 text-emerald-400" />
                  </div>
                  <h3 className="text-3xl font-display font-bold text-white">Payment Success</h3>
                  <p className="text-muted-foreground text-lg">Received {formatCurrency(Number(amount))}.</p>
                  <p className="text-xs text-slate-600 mt-2">Ready for next scan...</p>
                </motion.div>
              )}
            </AnimatePresence>
          </GlassCard>
        </div>

        {/* My Requests History */}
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
                    <p className="text-xs text-slate-500">{format(new Date(req.createdAt), "MMM d, yyyy • h:mm a")}</p>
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

      {/* Withdrawal Request Dialog */}
      <Dialog open={withdrawOpen} onOpenChange={setWithdrawOpen}>
        <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-amber-400 flex items-center gap-2">
              <ArrowUpFromLine className="w-5 h-5" /> Request Withdrawal
            </DialogTitle>
          </DialogHeader>
          <div className="mt-2 mb-4 p-3 bg-white/5 rounded-xl border border-white/10">
            <p className="text-xs text-slate-400 mb-1">Available Balance</p>
            <MoneyDisplay amount={sellerBalance} className="text-emerald-400" />
          </div>
          <form onSubmit={handleWithdrawalRequest} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-400 mb-1 block">Amount to Withdraw (UGX)</label>
              <NeonInput
                type="number" required min={1} max={sellerBalance} step="1"
                value={withdrawAmount} onChange={e => setWithdrawAmount(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 mb-1 block">Note <span className="text-slate-500">(optional)</span></label>
              <NeonInput placeholder="e.g. Weekly earnings" value={withdrawNote} onChange={e => setWithdrawNote(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 mb-1 block">Your PIN</label>
              <NeonInput type="password" required maxLength={6} placeholder="••••" value={withdrawPin} onChange={e => setWithdrawPin(e.target.value)} />
            </div>
            <div className="pt-2 flex gap-3">
              <button type="button" onClick={() => setWithdrawOpen(false)} className="flex-1 px-4 py-3 rounded-xl border border-white/10 text-slate-400 hover:bg-white/5 transition-colors text-sm">Cancel</button>
              <NeonButton type="submit" className="flex-1 bg-amber-600/80 border-amber-500" isLoading={createWithdrawal.isPending}>Submit Request</NeonButton>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </SidebarLayout>
  );
}
