import { useState } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useListTransactions, ListTransactionsType } from "@workspace/api-client-react";
import { GlassCard, Badge } from "@/components/ui/FuturisticElements";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";

type Period = "all" | "today" | "week" | "month";

const PERIOD_TABS: { value: Period; label: string }[] = [
  { value: "all", label: "All Time" },
  { value: "today", label: "Today" },
  { value: "week", label: "Last 7 Days" },
  { value: "month", label: "Last 30 Days" },
];

export default function Transactions() {
  const [filterType, setFilterType] = useState<ListTransactionsType | "all">("all");
  const [period, setPeriod] = useState<Period>("all");

  const { data: transactions, isLoading } = useListTransactions({
    type: filterType === "all" ? undefined : filterType,
    period: period === "all" ? undefined : period,
    limit: 500,
  });

  const totals = transactions?.reduce(
    (acc, tx) => {
      if (tx.type === "deposit") acc.deposits += tx.amount;
      else if (tx.type === "withdraw") acc.withdrawals += tx.amount;
      else if (tx.type === "payment") acc.payments += tx.amount;
      return acc;
    },
    { deposits: 0, withdrawals: 0, payments: 0 }
  ) ?? { deposits: 0, withdrawals: 0, payments: 0 };

  return (
    <SidebarLayout role="admin">
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">All Transactions</h1>
          <p className="text-muted-foreground mt-1">View and filter global system transactions.</p>
        </div>

        {/* Period Tabs */}
        <div className="flex flex-wrap gap-2">
          {PERIOD_TABS.map(tab => (
            <button
              key={tab.value}
              onClick={() => setPeriod(tab.value)}
              className={`px-5 py-2.5 rounded-xl text-sm font-semibold border transition-all ${
                period === tab.value
                  ? "bg-primary/15 border-primary/40 text-primary shadow-[0_0_16px_rgba(0,200,255,0.15)]"
                  : "border-white/10 text-slate-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-3 gap-4">
          <GlassCard className="p-4 text-center">
            <p className="text-xs text-emerald-400 uppercase tracking-widest font-semibold mb-1">Deposits</p>
            <p className="text-xl font-display font-black text-emerald-400">{formatCurrency(totals.deposits)}</p>
          </GlassCard>
          <GlassCard className="p-4 text-center">
            <p className="text-xs text-orange-400 uppercase tracking-widest font-semibold mb-1">Withdrawals</p>
            <p className="text-xl font-display font-black text-orange-400">{formatCurrency(totals.withdrawals)}</p>
          </GlassCard>
          <GlassCard className="p-4 text-center">
            <p className="text-xs text-violet-400 uppercase tracking-widest font-semibold mb-1">Payments</p>
            <p className="text-xl font-display font-black text-violet-400">{formatCurrency(totals.payments)}</p>
          </GlassCard>
        </div>

        <GlassCard className="p-6">
          <div className="flex gap-4 mb-6 pb-6 border-b border-white/10">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as any)}
              className="bg-input/50 border border-white/10 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-primary"
            >
              <option value="all">All Types</option>
              <option value="deposit">Deposits Only</option>
              <option value="payment">Payments Only</option>
              <option value="withdraw">Withdrawals Only</option>
            </select>
            <div className="ml-auto text-sm text-slate-400 flex items-center">
              {transactions?.length ?? 0} transactions
            </div>
          </div>

          {isLoading ? (
            <div className="py-12 flex justify-center">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-muted-foreground border-b border-white/5 text-sm uppercase tracking-wider font-semibold">
                    <th className="pb-4 pl-4">ID / Date</th>
                    <th className="pb-4">Student</th>
                    <th className="pb-4">Type</th>
                    <th className="pb-4">Agent/Seller</th>
                    <th className="pb-4 text-right pr-4">Amount</th>
                  </tr>
                </thead>
                <tbody className="text-sm divide-y divide-white/5">
                  {transactions?.map((tx) => (
                    <tr key={tx.id} className="hover:bg-white/5 transition-colors">
                      <td className="py-4 pl-4">
                        <p className="text-white font-mono text-xs mb-1">#{tx.id}</p>
                        <p className="text-slate-400">{format(new Date(tx.createdAt), 'MMM d, yyyy HH:mm')}</p>
                      </td>
                      <td className="py-4">
                        <p className="font-semibold text-white">{tx.studentName}</p>
                        <p className="text-xs text-muted-foreground font-mono">{tx.studentCode}</p>
                      </td>
                      <td className="py-4">
                        <Badge variant={tx.type === 'deposit' ? 'success' : tx.type === 'withdraw' ? 'danger' : 'neutral'}>
                          {tx.type}
                        </Badge>
                      </td>
                      <td className="py-4 text-slate-300">
                        {tx.performedByName}
                      </td>
                      <td className={`py-4 text-right pr-4 font-mono font-bold ${tx.type === 'deposit' ? 'text-emerald-400' : tx.type === 'withdraw' ? 'text-orange-400' : 'text-white'}`}>
                        {tx.type === 'deposit' ? '+' : '-'}{formatCurrency(tx.amount)}
                      </td>
                    </tr>
                  ))}
                  {(!transactions || transactions.length === 0) && (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-muted-foreground">No transactions found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>
    </SidebarLayout>
  );
}
