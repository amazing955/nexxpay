import { useState } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useGetSystemLogs } from "@workspace/api-client-react";
import { GlassCard } from "@/components/ui/FuturisticElements";
import { format } from "date-fns";
import { ScrollText, RefreshCw, ChevronDown, ChevronUp } from "lucide-react";

const ACTION_COLORS: Record<string, string> = {
  LOGIN: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  LOGIN_FAILED: "text-rose-400 bg-rose-500/10 border-rose-500/20",
  DEPOSIT: "text-sky-400 bg-sky-500/10 border-sky-500/20",
  WITHDRAW: "text-orange-400 bg-orange-500/10 border-orange-500/20",
  PAYMENT: "text-violet-400 bg-violet-500/10 border-violet-500/20",
  USER_CREATED: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  USER_DELETED: "text-rose-400 bg-rose-500/10 border-rose-500/20",
  CREDENTIALS_RESET: "text-amber-400 bg-amber-500/10 border-amber-500/20",
};

const ALL_ACTIONS = ["LOGIN", "LOGIN_FAILED", "DEPOSIT", "WITHDRAW", "PAYMENT", "USER_CREATED", "USER_DELETED", "CREDENTIALS_RESET"];

function parseDetails(details: string | null | undefined) {
  if (!details) return null;
  try { return JSON.parse(details); } catch { return null; }
}

export default function SystemLogs() {
  const [filterAction, setFilterAction] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const { data: logs, isLoading, refetch, isFetching } = useGetSystemLogs({
    limit: 200,
    action: filterAction || undefined,
  });

  return (
    <SidebarLayout role="admin">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white flex items-center gap-3">
              <ScrollText className="w-8 h-8 text-primary" /> System Logs
            </h1>
            <p className="text-muted-foreground mt-1">Audit trail of all system activity.</p>
          </div>
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 text-sm text-slate-300 hover:bg-white/5 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <GlassCard className="p-6">
          <div className="flex flex-wrap gap-2 mb-6 pb-6 border-b border-white/10">
            <button
              onClick={() => setFilterAction("")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${!filterAction ? "bg-primary/20 border-primary/40 text-primary" : "border-white/10 text-slate-400 hover:bg-white/5"}`}
            >
              All Events
            </button>
            {ALL_ACTIONS.map(action => (
              <button
                key={action}
                onClick={() => setFilterAction(filterAction === action ? "" : action)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${filterAction === action ? "bg-primary/20 border-primary/40 text-primary" : "border-white/10 text-slate-400 hover:bg-white/5"}`}
              >
                {action}
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="py-12 flex justify-center">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="space-y-2">
              {logs?.length === 0 && (
                <p className="text-center text-muted-foreground py-12">No log entries found.</p>
              )}
              {logs?.map((log) => {
                const colorClass = ACTION_COLORS[log.action] || "text-slate-300 bg-white/5 border-white/10";
                const isExpanded = expandedId === log.id;
                const details = parseDetails(log.details);
                return (
                  <div
                    key={log.id}
                    className="rounded-xl border border-white/5 bg-white/[0.03] overflow-hidden"
                  >
                    <button
                      className="w-full flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 p-4 text-left hover:bg-white/5 transition-colors"
                      onClick={() => setExpandedId(isExpanded ? null : log.id)}
                    >
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-md border w-fit flex-shrink-0 ${colorClass}`}>
                        {log.action}
                      </span>
                      <span className="text-sm text-white font-medium flex-1 min-w-0">
                        {log.performedByName || "System"}
                        {log.target && <span className="text-slate-400 font-normal"> → {log.target}</span>}
                      </span>
                      <div className="flex items-center gap-3 flex-shrink-0 ml-auto">
                        <span className="text-xs text-slate-500 font-mono">
                          {format(new Date(log.createdAt), "MMM d, HH:mm:ss")}
                        </span>
                        {details && (
                          isExpanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />
                        )}
                      </div>
                    </button>
                    {isExpanded && details && (
                      <div className="px-4 pb-4 border-t border-white/5 pt-3">
                        <pre className="text-xs text-slate-300 bg-black/30 rounded-lg p-3 overflow-x-auto font-mono">
                          {JSON.stringify(details, null, 2)}
                        </pre>
                        {log.ipAddress && (
                          <p className="text-xs text-slate-500 mt-2 font-mono">IP: {log.ipAddress}</p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>
      </div>
    </SidebarLayout>
  );
}
