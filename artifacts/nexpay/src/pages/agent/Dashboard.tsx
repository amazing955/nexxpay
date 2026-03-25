import { useState } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useCreateStudent, useDepositFunds, useWithdrawFunds, useListStudents } from "@workspace/api-client-react";
import { GlassCard, NeonButton, NeonInput } from "@/components/ui/FuturisticElements";
import { PlusCircle, ArrowDownCircle, ArrowUpCircle, Search } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils";

export default function AgentDashboard() {
  const [activeModal, setActiveModal] = useState<"register" | "deposit" | "withdraw" | null>(null);
  const [search, setSearch] = useState("");
  
  // Forms state
  const [regData, setRegData] = useState({ fullName: "", studentId: "", phone: "", dailyLimit: 50 });
  const [transData, setTransData] = useState({ studentId: 0, amount: 0, pin: "" });

  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: students } = useListStudents({ search: search || undefined });
  const createStudent = useCreateStudent();
  const deposit = useDepositFunds();
  const withdraw = useWithdrawFunds();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createStudent.mutateAsync({ data: regData });
      toast({ title: "Success", description: "Student registered successfully." });
      setActiveModal(null);
      setRegData({ fullName: "", studentId: "", phone: "", dailyLimit: 50 });
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  const handleTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (activeModal === "deposit") {
        await deposit.mutateAsync({ data: { studentId: transData.studentId, amount: transData.amount } });
        toast({ title: "Deposit Successful", description: `Added $${transData.amount} to account.` });
      } else {
        await withdraw.mutateAsync({ data: { studentId: transData.studentId, amount: transData.amount, pin: transData.pin } });
        toast({ title: "Withdrawal Successful", description: `Deducted $${transData.amount} from account.` });
      }
      setActiveModal(null);
      setTransData({ studentId: 0, amount: 0, pin: "" });
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Transaction Failed", description: e.message });
    }
  };

  const openTransModal = (type: "deposit" | "withdraw", studentId: number) => {
    setTransData({ ...transData, studentId, amount: 0, pin: "" });
    setActiveModal(type);
  };

  return (
    <SidebarLayout role="agent">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Agent Operations</h1>
            <p className="text-muted-foreground mt-1">Manage student accounts and process manual funds.</p>
          </div>
          <NeonButton onClick={() => setActiveModal("register")}>
            <PlusCircle size={18} /> Register Student
          </NeonButton>
        </div>

        <GlassCard className="p-6">
          <div className="mb-6 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
            <input
              type="text"
              placeholder="Search by name, ID or phone to process transactions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-input border border-white/10 rounded-xl pl-11 pr-4 py-4 text-white text-lg focus:outline-none focus:border-primary transition-all glow-cyan focus:glow-cyan"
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
                    onClick={() => openTransModal("deposit", student.id)}
                  >
                    <ArrowDownCircle size={16} /> Deposit
                  </NeonButton>
                  <NeonButton 
                    variant="danger" 
                    className="flex-1 px-2 py-2 text-sm bg-rose-600 border-rose-500 glow-none" 
                    disabled={student.status !== 'active'}
                    onClick={() => openTransModal("withdraw", student.id)}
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

        {/* Register Dialog */}
        <Dialog open={activeModal === "register"} onOpenChange={(open) => !open && setActiveModal(null)}>
          <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
            <DialogHeader><DialogTitle>Register New Student</DialogTitle></DialogHeader>
            <form onSubmit={handleRegister} className="space-y-4 mt-4">
              <NeonInput required placeholder="Full Name" value={regData.fullName} onChange={e => setRegData({...regData, fullName: e.target.value})} />
              <NeonInput required placeholder="Student ID (Roll No.)" value={regData.studentId} onChange={e => setRegData({...regData, studentId: e.target.value})} />
              <NeonInput required placeholder="Phone Number" value={regData.phone} onChange={e => setRegData({...regData, phone: e.target.value})} />
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Daily Spending Limit ($)</label>
                <NeonInput type="number" required min={1} value={regData.dailyLimit} onChange={e => setRegData({...regData, dailyLimit: Number(e.target.value)})} />
              </div>
              <NeonButton type="submit" className="w-full" isLoading={createStudent.isPending}>Register Card</NeonButton>
            </form>
          </DialogContent>
        </Dialog>

        {/* Deposit/Withdraw Dialog */}
        <Dialog open={activeModal === "deposit" || activeModal === "withdraw"} onOpenChange={(open) => !open && setActiveModal(null)}>
          <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
            <DialogHeader>
              <DialogTitle className={`font-display text-xl ${activeModal === 'deposit' ? 'text-emerald-400' : 'text-rose-400'}`}>
                {activeModal === 'deposit' ? 'Deposit Funds' : 'Withdraw Funds'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleTransaction} className="space-y-4 mt-4">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Amount ($)</label>
                <NeonInput type="number" required min={1} step="0.01" value={transData.amount || ''} onChange={e => setTransData({...transData, amount: Number(e.target.value)})} />
              </div>
              {activeModal === "withdraw" && (
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Your Agent PIN</label>
                  <NeonInput type="password" required maxLength={4} placeholder="****" value={transData.pin} onChange={e => setTransData({...transData, pin: e.target.value})} />
                </div>
              )}
              <div className="pt-4">
                <NeonButton 
                  type="submit" 
                  className="w-full" 
                  variant={activeModal === "deposit" ? "primary" : "danger"}
                  isLoading={activeModal === "deposit" ? deposit.isPending : withdraw.isPending}
                >
                  Confirm {activeModal === "deposit" ? "Deposit" : "Withdrawal"}
                </NeonButton>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </SidebarLayout>
  );
}
