import { useState } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useGetReport } from "@workspace/api-client-react";
import { GlassCard } from "@/components/ui/FuturisticElements";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { formatCurrency } from "@/lib/utils";

export default function Reports() {
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily");
  const { data: report, isLoading } = useGetReport({ period });

  return (
    <SidebarLayout role="admin">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Financial Reports</h1>
            <p className="text-muted-foreground mt-1">Transaction volume analysis over time.</p>
          </div>
          
          <div className="flex bg-white/5 border border-white/10 rounded-lg p-1">
            {(["daily", "weekly", "monthly"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-4 py-2 rounded-md text-sm font-medium capitalize transition-all ${
                  period === p ? "bg-primary text-primary-foreground shadow-lg glow-cyan" : "text-muted-foreground hover:text-white"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {isLoading || !report ? (
          <div className="h-64 flex items-center justify-center">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <GlassCard className="p-6">
                <p className="text-sm font-medium text-muted-foreground">Total Deposits</p>
                <p className="text-3xl font-display font-bold text-emerald-400 mt-2">{formatCurrency(report.totalDeposits)}</p>
              </GlassCard>
              <GlassCard className="p-6">
                <p className="text-sm font-medium text-muted-foreground">Total Payments</p>
                <p className="text-3xl font-display font-bold text-primary mt-2">{formatCurrency(report.totalPayments)}</p>
              </GlassCard>
              <GlassCard className="p-6">
                <p className="text-sm font-medium text-muted-foreground">Total Withdrawals</p>
                <p className="text-3xl font-display font-bold text-rose-400 mt-2">{formatCurrency(report.totalWithdrawals)}</p>
              </GlassCard>
            </div>

            <GlassCard className="p-6 h-[500px]">
              <h2 className="text-xl font-display font-semibold mb-6 text-white border-b border-white/10 pb-4">Volume Over Time</h2>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={report.data} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorDeposits" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#34d399" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#34d399" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorPayments" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00E5FF" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#00E5FF" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="label" stroke="#64748b" tick={{fill: '#64748b'}} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748b" tick={{fill: '#64748b'}} tickLine={false} axisLine={false} tickFormatter={(val) => `UGX ${Number(val).toLocaleString()}`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(222, 54%, 8%)', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px' }}
                    itemStyle={{ color: '#fff' }}
                  />
                  <Area type="monotone" dataKey="deposits" stroke="#34d399" strokeWidth={3} fillOpacity={1} fill="url(#colorDeposits)" />
                  <Area type="monotone" dataKey="payments" stroke="#00E5FF" strokeWidth={3} fillOpacity={1} fill="url(#colorPayments)" />
                </AreaChart>
              </ResponsiveContainer>
            </GlassCard>
          </>
        )}
      </div>
    </SidebarLayout>
  );
}
