import { useEffect, useState, useRef } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useGetStudentByQr, useMakePayment } from "@workspace/api-client-react";
import { GlassCard, NeonButton, NeonInput } from "@/components/ui/FuturisticElements";
import { Html5QrcodeScanner } from "html5-qrcode";
import { formatCurrency } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, AlertCircle, ScanLine } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function SellerPOS() {
  const [scannedQR, setScannedQR] = useState<string | null>(null);
  const [amount, setAmount] = useState<number | "">("");
  const [isSuccess, setIsSuccess] = useState(false);
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  const { toast } = useToast();
  
  // Only query student when we have a scanned QR
  const { data: student, isError, error, remove } = useGetStudentByQr(scannedQR || "", { 
    query: { enabled: !!scannedQR, retry: false } 
  });
  
  const payment = useMakePayment();

  useEffect(() => {
    if (!scannedQR) {
      scannerRef.current = new Html5QrcodeScanner(
        "reader",
        { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1.0 },
        false
      );

      scannerRef.current.render(
        (decodedText) => {
          // Pause scanning on successful read
          scannerRef.current?.pause(true);
          setScannedQR(decodedText);
        },
        (error) => { /* ignore minor read errors */ }
      );
    }

    return () => {
      if (scannerRef.current) {
        try {
          scannerRef.current.clear();
        } catch (e) {
          // ignore cleanup errors if unmounted abruptly
        }
      }
    };
  }, [scannedQR]);

  // Handle student fetch error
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
      toast({ title: "Payment Successful", description: "Transaction completed." });
      
      // Auto-reset after 3 seconds
      setTimeout(() => {
        handleReset();
      }, 3000);
    } catch (err: any) {
      toast({ variant: "destructive", title: "Payment Failed", description: err.message });
    }
  };

  const handleReset = () => {
    setScannedQR(null);
    setAmount("");
    setIsSuccess(false);
    remove(); // clear cached student query
  };

  return (
    <SidebarLayout role="seller">
      <div className="max-w-5xl mx-auto h-[calc(100vh-8rem)] flex flex-col">
        <div className="mb-6">
          <h1 className="text-3xl font-display font-bold text-white">Point of Sale</h1>
          <p className="text-muted-foreground mt-1">Scan student card and enter amount.</p>
        </div>

        <div className="flex-1 flex flex-col lg:flex-row gap-6">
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
                        <p className="text-xl font-bold text-emerald-400">{formatCurrency(student.balance)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-400 mb-1">Remaining Daily Limit</p>
                        <p className="text-lg font-bold text-white">{formatCurrency(student.dailyLimit - student.dailySpent)}</p>
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handlePayment} className="mt-auto space-y-6">
                    <div>
                      <label className="text-sm font-semibold text-slate-300 block mb-2">Purchase Amount</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-display text-muted-foreground">$</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          value={amount}
                          onChange={(e) => setAmount(Number(e.target.value))}
                          className="w-full bg-input/80 border border-white/20 rounded-xl pl-10 pr-4 py-4 text-3xl font-display font-bold text-white focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/50 transition-all"
                          placeholder="0.00"
                        />
                      </div>
                    </div>
                    <NeonButton 
                      type="submit" 
                      className="w-full py-4 text-lg" 
                      isLoading={payment.isPending}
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
                  <p className="text-muted-foreground text-lg">Transaction completed for {formatCurrency(Number(amount))}.</p>
                  <p className="text-sm text-slate-500">Ready for next scan...</p>
                </motion.div>
              )}
            </AnimatePresence>
          </GlassCard>
        </div>
      </div>
    </SidebarLayout>
  );
}
