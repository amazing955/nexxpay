import { useState } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useListStudents, useUpdateStudentStatus } from "@workspace/api-client-react";
import { GlassCard, Badge, MoneyDisplay } from "@/components/ui/FuturisticElements";
import { formatCurrency } from "@/lib/utils";
import { Search, GraduationCap, ShieldOff, ShieldCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export default function SchoolDashboard() {
  const [search, setSearch] = useState("");
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: students, isLoading } = useListStudents({ search });
  const updateStatus = useUpdateStudentStatus();

  const total = students?.length ?? 0;
  const active = students?.filter((s) => s.status === "active").length ?? 0;
  const blocked = students?.filter((s) => s.status === "blocked").length ?? 0;
  const totalBalance = students?.reduce((s, st) => s + st.balance, 0) ?? 0;

  const handleToggleStatus = async (studentId: number, current: string) => {
    const next = current === "active" ? "blocked" : "active";
    setLoadingId(studentId);
    try {
      await updateStatus.mutateAsync({ id: studentId, data: { status: next } });
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
      toast({
        title: next === "blocked" ? "Card Blocked" : "Card Activated",
        description: `Student card has been ${next === "blocked" ? "blocked" : "unblocked"} successfully.`,
      });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Error", description: err.message });
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <SidebarLayout role="school">
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">School Dashboard</h1>
          <p className="text-muted-foreground mt-1">Monitor and manage student wallet cards at your school.</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Total Students", value: total, color: "text-primary" },
            { label: "Active Cards", value: active, color: "text-emerald-400" },
            { label: "Blocked Cards", value: blocked, color: "text-rose-400" },
            { label: "Total Balance", amount: totalBalance, color: "text-amber-400" },
          ].map((stat) => (
            <GlassCard key={stat.label} className="p-5">
              <p className="text-xs text-slate-400 mb-1">{stat.label}</p>
              {"amount" in stat ? (
                <MoneyDisplay amount={stat.amount as number} className={stat.color} />
              ) : (
                <p className={`text-2xl font-display font-black ${stat.color}`}>{stat.value}</p>
              )}
            </GlassCard>
          ))}
        </div>

        <GlassCard className="p-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5">
            <h2 className="text-xl font-display font-semibold text-white flex items-center gap-2">
              <GraduationCap className="text-primary" /> Students
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <input
                type="text"
                placeholder="Search by name or ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-input/50 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-white text-sm focus:outline-none focus:border-primary"
              />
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
                  <tr className="text-muted-foreground border-b border-white/5 text-xs uppercase tracking-wider font-semibold">
                    <th className="pb-4 pl-4">Student</th>
                    <th className="pb-4">Balance</th>
                    <th className="pb-4">Daily Spent</th>
                    <th className="pb-4">Daily Limit</th>
                    <th className="pb-4">Card Status</th>
                    <th className="pb-4 pr-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="text-sm divide-y divide-white/5">
                  {students?.map((student) => (
                    <tr key={student.id} className="hover:bg-white/5 transition-colors">
                      <td className="py-4 pl-4">
                        <p className="font-semibold text-white">{student.fullName}</p>
                        <p className="text-xs text-muted-foreground font-mono">{student.studentId} • {student.phone}</p>
                      </td>
                      <td className="py-4 font-mono font-bold text-emerald-400">{formatCurrency(student.balance)}</td>
                      <td className="py-4 text-slate-300">{formatCurrency(student.dailySpent)}</td>
                      <td className="py-4 text-slate-300">{formatCurrency(student.dailyLimit)}</td>
                      <td className="py-4">
                        <Badge variant={student.status === "active" ? "success" : "danger"}>
                          {student.status}
                        </Badge>
                      </td>
                      <td className="py-4 pr-4 text-right">
                        <button
                          onClick={() => handleToggleStatus(student.id, student.status)}
                          disabled={loadingId === student.id}
                          className={`flex items-center gap-1.5 ml-auto px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-200 disabled:opacity-50 ${
                            student.status === "active"
                              ? "border-rose-500/40 text-rose-400 bg-rose-500/10 hover:bg-rose-500/20"
                              : "border-emerald-500/40 text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20"
                          }`}
                        >
                          {loadingId === student.id ? (
                            <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          ) : student.status === "active" ? (
                            <><ShieldOff className="w-3 h-3" /> Block</>
                          ) : (
                            <><ShieldCheck className="w-3 h-3" /> Unblock</>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {(!students || students.length === 0) && (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-muted-foreground">No students found.</td>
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
