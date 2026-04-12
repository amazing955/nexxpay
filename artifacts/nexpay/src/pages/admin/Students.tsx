import { useState } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useListStudents, useUpdateStudentStatus } from "@workspace/api-client-react";
import { GlassCard, Badge, NeonButton, NeonInput } from "@/components/ui/FuturisticElements";
import { formatCurrency } from "@/lib/utils";
import { Search, Ban, CheckCircle, QrCode, Building2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function Students() {
  const [search, setSearch] = useState("");
  const [schoolFilter, setSchoolFilter] = useState("");
  const [selectedQR, setSelectedQR] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: students, isLoading } = useListStudents({ search, schoolName: schoolFilter || undefined });
  const updateStatus = useUpdateStudentStatus();

  const handleToggleStatus = async (id: number, currentStatus: "active" | "blocked") => {
    try {
      await updateStatus.mutateAsync({
        id,
        data: { status: currentStatus === "active" ? "blocked" : "active" }
      });
      queryClient.invalidateQueries({ queryKey: ["/api/students"] });
      toast({ title: "Status Updated", description: "Student card has been updated successfully." });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  return (
    <SidebarLayout role="admin">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Student Management</h1>
            <p className="text-muted-foreground mt-1">Monitor students by school and block cards when needed.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <input
                type="text"
                placeholder="Search students..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-input/50 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-white focus:outline-none focus:border-primary"
              />
            </div>
            <div className="relative w-full sm:w-72">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <NeonInput
                placeholder="Filter by school"
                value={schoolFilter}
                onChange={(e) => setSchoolFilter(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </div>

        <GlassCard className="p-6">
          {isLoading ? (
            <div className="py-12 flex justify-center">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-muted-foreground border-b border-white/5 text-sm uppercase tracking-wider font-semibold">
                    <th className="pb-4 pl-4">Student</th>
                    <th className="pb-4">School</th>
                    <th className="pb-4">Balance</th>
                    <th className="pb-4">Daily Limit</th>
                    <th className="pb-4">Status</th>
                    <th className="pb-4 text-right pr-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-sm divide-y divide-white/5">
                  {students?.map((student) => (
                    <tr key={student.id} className="hover:bg-white/5 transition-colors">
                      <td className="py-4 pl-4">
                        <p className="font-semibold text-white">{student.fullName}</p>
                        <p className="text-xs text-muted-foreground font-mono">{student.studentId} • {student.phone}</p>
                      </td>
                      <td className="py-4 text-slate-300">{student.schoolName}</td>
                      <td className="py-4 font-mono font-bold text-emerald-400">{formatCurrency(student.balance)}</td>
                      <td className="py-4">
                        <div className="w-32">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-muted-foreground">Spent: {formatCurrency(student.dailySpent)}</span>
                            <span className="text-white">{formatCurrency(student.dailyLimit)}</span>
                          </div>
                          <div className="w-full bg-white/10 rounded-full h-1.5">
                            <div 
                              className={`h-1.5 rounded-full ${student.dailySpent >= student.dailyLimit ? 'bg-rose-500' : 'bg-primary'}`} 
                              style={{ width: `${Math.min(100, (student.dailySpent / student.dailyLimit) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-4">
                        <Badge variant={student.status === 'active' ? 'success' : 'danger'}>
                          {student.status}
                        </Badge>
                      </td>
                      <td className="py-4 text-right pr-4 flex justify-end gap-2">
                        <button 
                          onClick={() => setSelectedQR(student.qrCode)}
                          className="p-2 bg-white/5 hover:bg-white/10 rounded-lg text-slate-300 transition-colors"
                          title="View QR Code"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleToggleStatus(student.id, student.status)}
                          className={`p-2 rounded-lg transition-colors ${
                            student.status === 'active' ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400' : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400'
                          }`}
                          title={student.status === 'active' ? 'Block Card' : 'Unblock Card'}
                        >
                          {student.status === 'active' ? <Ban className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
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

        <Dialog open={!!selectedQR} onOpenChange={(open) => !open && setSelectedQR(null)}>
          <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-center font-display text-xl text-white">Student QR Card</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col items-center justify-center p-8">
              <div className="bg-white p-4 rounded-xl shadow-[0_0_30px_rgba(0,229,255,0.2)]">
                {selectedQR && <QRCodeSVG value={selectedQR} size={200} />}
              </div>
              <p className="mt-6 text-sm text-muted-foreground text-center">This QR code uniquely identifies the student. Print it on a physical card for POS scanning.</p>
              <NeonButton onClick={() => setSelectedQR(null)} className="w-full mt-6">Close</NeonButton>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </SidebarLayout>
  );
}
