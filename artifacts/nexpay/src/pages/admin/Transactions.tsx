import { useState } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useListTransactions, ListTransactionsType } from "@workspace/api-client-react";
import { GlassCard, Badge } from "@/components/ui/FuturisticElements";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";

export default function Transactions() {
  const [filterType, setFilterType] = useState<ListTransactionsType | "all">("all");
  
  const { data: transactions, isLoading } = useListTransactions({
    type: filterType === "all" ? undefined : filterType,
    limit: 100
  });

  return (
    <SidebarLayout role="admin">
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">All Transactions</h1>
          <p className="text-muted-foreground mt-1">View and filter global system transactions.</p>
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
                      <td className={`py-4 text-right pr-4 font-mono font-bold ${tx.type === 'deposit' ? 'text-emerald-400' : 'text-white'}`}>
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
