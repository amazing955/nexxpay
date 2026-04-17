import { useState } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useListTransactions, useReverseTransaction, ListTransactionsType } from "@workspace/api-client-react";
import { GlassCard, Badge, MoneyDisplay } from "@/components/ui/FuturisticElements";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

type Period = "all" | "today" | "week" | "month";

const PERIOD_TABS: { value: Period; label: string }[] = [
  { value: "all", label: "All Time" },
  { value: "today", label: "Today" },
  { value: "week", label: "Last 7 Days" },
  { value: "month", label: "Last 30 Days" },
];

interface ReversalModalProps {
  txId: number;
  txAmount: number;
  txType: string;
  studentName: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  isPending: boolean;
}

function ReversalModal({ txId, txAmount, txType, studentName, onClose, onConfirm, isPending }: ReversalModalProps) {
  const [reason, setReason] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.92 }}
        className="w-full max-w-md"
      >
        <GlassCard className="p-6 border border-orange-500/30">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-full bg-orange-500/20 flex items-center justify-center">
              <svg className="w-5 h-5 text-orange-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Reverse Transaction</h2>
              <p className="text-xs text-slate-400">This action cannot be undone</p>
            </div>
          </div>

          <div className="bg-white/5 rounded-xl p-4 mb-5 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-400">Transaction ID</span>
              <span className="text-white font-mono font-bold">#{txId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Student</span>
              <span className="text-white font-semibold">{studentName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Original Type</span>
              <span className="text-white capitalize">{txType}</span>
            </div>
            <div className="flex justify-between border-t border-white/10 pt-2 mt-2">
              <span className="text-slate-400">Amount to Reverse</span>
              <span className="text-orange-400 font-mono font-bold">{formatCurrency(txAmount)}</span>
            </div>
          </div>

          <div className="mb-5">
            <label className="block text-xs text-slate-400 uppercase tracking-wider mb-2">Reason (optional)</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Duplicate charge, system error..."
              className="w-full bg-input/50 border border-white/10 rounded-xl px-4 py-3 text-white text-sm resize-none focus:outline-none focus:border-orange-400/50 placeholder-slate-500"
              rows={3}
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={isPending}
              className="flex-1 py-3 rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 transition-all text-sm font-semibold disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={() => onConfirm(reason)}
              disabled={isPending}
              className="flex-1 py-3 rounded-xl bg-orange-500/20 border border-orange-500/40 text-orange-300 hover:bg-orange-500/30 transition-all text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isPending ? (
                <div className="w-4 h-4 border-2 border-orange-300 border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                  </svg>
                  Confirm Reversal
                </>
              )}
            </button>
          </div>
        </GlassCard>
      </motion.div>
    </div>
  );
}

export default function Transactions() {
  const [filterType, setFilterType] = useState<ListTransactionsType | "all">("all");
  const [period, setPeriod] = useState<Period>("all");
  const [reversalTarget, setReversalTarget] = useState<{ id: number; amount: number; type: string; studentName: string } | null>(null);
  const [toast, setToast] = useState<{ message: string; error?: boolean } | null>(null);
  const queryClient = useQueryClient();

  const { data: transactions, isLoading } = useListTransactions({
    type: filterType === "all" ? undefined : filterType,
    period: period === "all" ? undefined : period,
    limit: 500,
  });

  const { mutate: reverse, isPending: isReversing } = useReverseTransaction({
    mutation: {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
        setReversalTarget(null);
        showToast(data.message);
      },
      onError: (err: any) => {
        const msg = err?.message || "Reversal failed";
        showToast(msg, true);
      },
    },
  });

  function showToast(message: string, error = false) {
    setToast({ message, error });
    setTimeout(() => setToast(null), 4000);
  }

  const totals = transactions?.reduce(
    (acc, tx) => {
      if (tx.reversed) return acc;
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
          <p className="text-muted-foreground mt-1">View, filter, and reverse system transactions.</p>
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
            <MoneyDisplay amount={totals.deposits} className="text-emerald-400" />
          </GlassCard>
          <GlassCard className="p-4 text-center">
            <p className="text-xs text-orange-400 uppercase tracking-widest font-semibold mb-1">Withdrawals</p>
            <MoneyDisplay amount={totals.withdrawals} className="text-orange-400" />
          </GlassCard>
          <GlassCard className="p-4 text-center">
            <p className="text-xs text-violet-400 uppercase tracking-widest font-semibold mb-1">Payments</p>
            <MoneyDisplay amount={totals.payments} className="text-violet-400" />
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
                    <th className="pb-4 text-right">Amount</th>
                    <th className="pb-4 text-right pr-4">Action</th>
                  </tr>
                </thead>
                <tbody className="text-sm divide-y divide-white/5">
                  {transactions?.map((tx) => (
                    <tr
                      key={tx.id}
                      className={`hover:bg-white/5 transition-colors ${tx.reversed ? "opacity-50" : ""}`}
                    >
                      <td className="py-4 pl-4">
                        <p className="text-white font-mono text-xs mb-1">#{tx.id}</p>
                        <p className="text-slate-400">{format(new Date(tx.createdAt), 'MMM d, yyyy HH:mm')}</p>
                        {tx.reversalOf && (
                          <p className="text-xs text-amber-400 mt-0.5">↩ reversal of #{tx.reversalOf}</p>
                        )}
                      </td>
                      <td className="py-4">
                        <p className="font-semibold text-white">{tx.studentName}</p>
                        <p className="text-xs text-muted-foreground font-mono">{tx.studentCode}</p>
                      </td>
                      <td className="py-4">
                        <div className="flex flex-col gap-1">
                          <Badge variant={tx.type === 'deposit' ? 'success' : tx.type === 'withdraw' ? 'danger' : 'neutral'}>
                            {tx.type}
                          </Badge>
                          {tx.reversed && (
                            <span className="text-[10px] font-bold text-red-400 uppercase tracking-wider">REVERSED</span>
                          )}
                          {tx.reversalOf && (
                            <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">REVERSAL</span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 text-slate-300">
                        {tx.performedByName}
                        {tx.note && (
                          <p className="text-xs text-slate-500 mt-0.5 max-w-[160px] truncate" title={tx.note}>{tx.note}</p>
                        )}
                      </td>
                      <td className={`py-4 text-right font-mono font-bold ${tx.type === 'deposit' ? 'text-emerald-400' : tx.type === 'withdraw' ? 'text-orange-400' : 'text-white'}`}>
                        {tx.type === 'deposit' ? '+' : '-'}{formatCurrency(tx.amount)}
                      </td>
                      <td className="py-4 text-right pr-4">
                        {!tx.reversed && !tx.reversalOf ? (
                          <button
                            onClick={() => setReversalTarget({ id: tx.id, amount: tx.amount, type: tx.type, studentName: tx.studentName })}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-orange-500/30 text-orange-400 hover:bg-orange-500/15 hover:border-orange-500/50 transition-all"
                          >
                            Reverse
                          </button>
                        ) : (
                          <span className="text-xs text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(!transactions || transactions.length === 0) && (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-muted-foreground">No transactions found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Reversal Confirmation Modal */}
      <AnimatePresence>
        {reversalTarget && (
          <ReversalModal
            txId={reversalTarget.id}
            txAmount={reversalTarget.amount}
            txType={reversalTarget.type}
            studentName={reversalTarget.studentName}
            isPending={isReversing}
            onClose={() => setReversalTarget(null)}
            onConfirm={(reason) =>
              reverse({ id: reversalTarget.id, data: { reason } })
            }
          />
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl text-sm font-semibold shadow-xl border ${
              toast.error
                ? "bg-red-900/80 border-red-500/40 text-red-200"
                : "bg-emerald-900/80 border-emerald-500/40 text-emerald-200"
            }`}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </SidebarLayout>
  );
}
