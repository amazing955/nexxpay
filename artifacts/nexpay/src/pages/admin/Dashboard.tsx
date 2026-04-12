import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { GlassCard, MoneyDisplay } from "@/components/ui/FuturisticElements";
import { Users, GraduationCap, ArrowLeftRight, Banknote, Wallet } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import { useAuth } from "@/hooks/use-auth";

export default function AdminDashboard() {
  const { data: stats, isLoading } = useGetDashboardStats();
  const { user } = useAuth();

  if (isLoading || !stats) {
    return (
      <SidebarLayout role="admin">
        <div className="h-full flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </SidebarLayout>
    );
  }

  const statCards = [
    { label: "Total Balance", amount: stats.totalBalance, icon: Banknote, color: "text-emerald-400" },
    { label: "Today's Volume", amount: stats.todayVolume, icon: ArrowLeftRight, color: "text-primary" },
    { label: "Total Students", value: stats.totalStudents, icon: GraduationCap, color: "text-secondary" },
    { label: "Total Staff", value: stats.totalUsers, icon: Users, color: "text-amber-400" },
  ];

  return (
    <SidebarLayout role="admin">
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Overview</h1>
          <p className="text-muted-foreground mt-1">System-wide metrics and real-time statistics.</p>
        </div>

        {/* Admin Wallet Balance */}
        <GlassCard className="p-5 border-amber-500/20 bg-gradient-to-r from-amber-500/5 to-transparent">
          <div className="flex items-center gap-5">
            <div className="w-14 h-14 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center flex-shrink-0">
              <Wallet className="w-7 h-7 text-amber-400" />
            </div>
            <div>
              <p className="text-sm text-slate-400 mb-0.5">Your Admin Wallet — Funds collected from approved withdrawals</p>
              <MoneyDisplay amount={user?.balance ?? 0} className="text-amber-400" />
            </div>
          </div>
        </GlassCard>

        {/* Top Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {statCards.map((stat, idx) => (
            <GlassCard key={idx} className="p-6">
              <div className="flex justify-between items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                  {"amount" in stat ? (
                    <MoneyDisplay amount={stat.amount as number} className={`mt-2 ${stat.color}`} />
                  ) : (
                    <p className={`text-3xl font-display font-bold mt-2 ${stat.color}`}>{stat.value}</p>
                  )}
                </div>
                <div className={`p-3 rounded-xl bg-white/5 border border-white/10 flex-shrink-0 ${stat.color}`}>
                  <stat.icon size={24} />
                </div>
              </div>
            </GlassCard>
          ))}
        </div>

        {/* Recent Transactions */}
        <GlassCard className="p-6">
          <h2 className="text-xl font-display font-semibold mb-6 text-white border-b border-white/10 pb-4">Recent Transactions</h2>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-muted-foreground border-b border-white/5 text-sm uppercase tracking-wider font-semibold">
                  <th className="pb-4 pl-4">Date</th>
                  <th className="pb-4">Student</th>
                  <th className="pb-4">Type</th>
                  <th className="pb-4 text-right pr-4">Amount</th>
                </tr>
              </thead>
              <tbody className="text-sm divide-y divide-white/5">
                {stats.recentTransactions.slice(0, 10).map((tx) => (
                  <tr key={tx.id} className="hover:bg-white/5 transition-colors">
                    <td className="py-4 pl-4 text-slate-300">{format(new Date(tx.createdAt), 'MMM d, h:mm a')}</td>
                    <td className="py-4">
                      <p className="font-semibold text-white">{tx.studentName}</p>
                      <p className="text-xs text-muted-foreground">{tx.studentCode}</p>
                    </td>
                    <td className="py-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize
                        ${tx.type === 'deposit' ? 'bg-emerald-500/10 text-emerald-400' : 
                          tx.type === 'withdraw' ? 'bg-rose-500/10 text-rose-400' : 
                          'bg-primary/10 text-primary'}`}
                      >
                        {tx.type}
                      </span>
                    </td>
                    <td className={`py-4 text-right pr-4 font-mono font-bold ${tx.type === 'deposit' ? 'text-emerald-400' : 'text-white'}`}>
                      {tx.type === 'deposit' ? '+' : '-'}{formatCurrency(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {stats.recentTransactions.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">No recent transactions.</div>
            )}
          </div>
        </GlassCard>
      </div>
    </SidebarLayout>
  );
}
