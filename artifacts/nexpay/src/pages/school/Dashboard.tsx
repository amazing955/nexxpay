import { useState } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useListStudents } from "@workspace/api-client-react";
import { GlassCard, Badge } from "@/components/ui/FuturisticElements";
import { formatCurrency } from "@/lib/utils";
import { Search, GraduationCap } from "lucide-react";

export default function SchoolDashboard() {
  const [search, setSearch] = useState("");

  const { data: students, isLoading } = useListStudents({ search });

  const total = students?.length ?? 0;
  const active = students?.filter((s) => s.status === "active").length ?? 0;
  const blocked = students?.filter((s) => s.status === "blocked").length ?? 0;
  const totalBalance = students?.reduce((s, st) => s + st.balance, 0) ?? 0;

  return (
    <SidebarLayout role="school">
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">School Dashboard</h1>
          <p className="text-muted-foreground mt-1">Monitor student wallets and activity at your school.</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Total Students", value: total, color: "text-primary" },
            { label: "Active Cards", value: active, color: "text-emerald-400" },
            { label: "Blocked Cards", value: blocked, color: "text-rose-400" },
            { label: "Total Balance", value: formatCurrency(totalBalance), color: "text-amber-400" },
          ].map((stat) => (
            <GlassCard key={stat.label} className="p-5">
              <p className="text-xs text-slate-400 mb-1">{stat.label}</p>
              <p className={`text-2xl font-display font-black ${stat.color}`}>{stat.value}</p>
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
                    </tr>
                  ))}
                  {(!students || students.length === 0) && (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-muted-foreground">No students found.</td>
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
