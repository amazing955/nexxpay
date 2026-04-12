import { useState, useEffect, useRef } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import {
  useListWithdrawalRequests,
  useApproveWithdrawalRequest,
  useRejectWithdrawalRequest,
} from "@workspace/api-client-react";
import { GlassCard, Badge, NeonButton, MoneyDisplay } from "@/components/ui/FuturisticElements";
import { CheckCircle, XCircle, Clock, Bell, Phone } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

function playNotificationSound() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.4, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
  } catch {}
}

export default function AdminWithdrawals() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const prevPendingCount = useRef<number | null>(null);

  const { data: requests, isLoading } = useListWithdrawalRequests({
    query: { refetchInterval: 8000 },
  });

  const approve = useApproveWithdrawalRequest();
  const reject = useRejectWithdrawalRequest();

  const pending = requests?.filter((r) => r.status === "pending") ?? [];
  const processed = requests?.filter((r) => r.status !== "pending") ?? [];

  useEffect(() => {
    if (!requests) return;
    const count = pending.length;
    if (prevPendingCount.current !== null && count > prevPendingCount.current) {
      playNotificationSound();
      toast({
        title: "New Withdrawal Request",
        description: `${count - prevPendingCount.current} new withdrawal request(s) awaiting approval.`,
      });
    }
    prevPendingCount.current = count;
  }, [pending.length]);

  const handleApprove = async (id: number) => {
    try {
      await approve.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: ["/api/withdrawal-requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      toast({ title: "Approved", description: "Withdrawal approved. Funds transferred to your account." });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  const handleReject = async (id: number) => {
    try {
      await reject.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: ["/api/withdrawal-requests"] });
      toast({ title: "Rejected", description: "Withdrawal request has been rejected." });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  return (
    <SidebarLayout role="admin">
      <div className="space-y-8">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Withdrawal Requests</h1>
            <p className="text-muted-foreground mt-1">Approve or reject agent and seller withdrawal requests.</p>
          </div>
          {pending.length > 0 && (
            <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border border-amber-500/30 rounded-xl animate-pulse">
              <Bell className="w-4 h-4 text-amber-400" />
              <span className="text-amber-400 font-semibold text-sm">{pending.length} pending</span>
            </div>
          )}
        </div>

        {/* Pending Requests */}
        <div>
          <h2 className="text-lg font-display font-semibold text-white mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-400" /> Pending Approval
          </h2>
          {isLoading ? (
            <div className="py-8 flex justify-center"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>
          ) : pending.length === 0 ? (
            <GlassCard className="p-8 text-center text-muted-foreground">No pending withdrawal requests.</GlassCard>
          ) : (
            <div className="space-y-4">
              {pending.map((req) => (
                <GlassCard key={req.id} className="p-5 border-amber-500/20">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1">
                        <p className="font-bold text-white text-lg">{req.userName ?? "Unknown"}</p>
                        <Badge variant="warning">Pending</Badge>
                      </div>
                      {(req as any).userPhone && (
                        <p className="text-sm text-primary flex items-center gap-1.5 mb-1 font-mono">
                          <Phone className="w-3.5 h-3.5" /> {(req as any).userPhone}
                        </p>
                      )}
                      <MoneyDisplay amount={req.amount} className="text-amber-400" />
                      {req.note && <p className="text-sm text-slate-400 mt-1">Note: {req.note}</p>}
                      <p className="text-xs text-slate-500 mt-1">{format(new Date(req.createdAt), "MMM d, yyyy • h:mm a")}</p>
                    </div>
                    <div className="flex gap-3">
                      <NeonButton
                        className="bg-emerald-600/80 border-emerald-500 hover:bg-emerald-500/80 flex items-center gap-2"
                        onClick={() => handleApprove(req.id)}
                        isLoading={approve.isPending}
                      >
                        <CheckCircle className="w-4 h-4" /> Approve
                      </NeonButton>
                      <NeonButton
                        variant="danger"
                        className="flex items-center gap-2"
                        onClick={() => handleReject(req.id)}
                        isLoading={reject.isPending}
                      >
                        <XCircle className="w-4 h-4" /> Reject
                      </NeonButton>
                    </div>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </div>

        {/* Processed Requests */}
        {processed.length > 0 && (
          <div>
            <h2 className="text-lg font-display font-semibold text-white mb-4">Processed Requests</h2>
            <GlassCard className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-muted-foreground border-b border-white/5 text-xs uppercase tracking-wider font-semibold">
                      <th className="pb-3 pt-4 pl-5">Requester</th>
                      <th className="pb-3 pt-4">Phone</th>
                      <th className="pb-3 pt-4">Amount</th>
                      <th className="pb-3 pt-4">Status</th>
                      <th className="pb-3 pt-4">Processed By</th>
                      <th className="pb-3 pt-4 pr-5">Date</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm divide-y divide-white/5">
                    {processed.map((req) => (
                      <tr key={req.id} className="hover:bg-white/5 transition-colors">
                        <td className="py-3 pl-5 font-semibold text-white">{req.userName ?? "—"}</td>
                        <td className="py-3 text-primary font-mono text-xs">
                          {(req as any).userPhone ? (
                            <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{(req as any).userPhone}</span>
                          ) : "—"}
                        </td>
                        <td className="py-3 font-mono font-bold text-white">{formatCurrency(req.amount)}</td>
                        <td className="py-3">
                          <Badge variant={req.status === "approved" ? "success" : "danger"}>
                            {req.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-slate-400">{req.processedByName ?? "—"}</td>
                        <td className="py-3 pr-5 text-slate-400 text-xs">
                          {req.processedAt ? format(new Date(req.processedAt), "MMM d, yyyy • h:mm a") : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          </div>
        )}
      </div>
    </SidebarLayout>
  );
}
