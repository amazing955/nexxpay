import { useState } from "react";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { useListUsers, useCreateUser, useDeleteUser, useResetCredentials, useFundAgent, useUpdateUserStatus, CreateUserRequestRole } from "@workspace/api-client-react";
import { GlassCard, Badge, NeonButton, NeonInput } from "@/components/ui/FuturisticElements";
import { UserPlus, Trash2, KeyRound, Wallet, Phone, ShieldOff, ShieldCheck } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils";

type ResetTarget = { id: number; fullName: string; role: string } | null;
type FundTarget = { id: number; fullName: string; balance: number } | null;

export default function Users() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<ResetTarget>(null);
  const [fundTarget, setFundTarget] = useState<FundTarget>(null);
  const [formData, setFormData] = useState({ username: "", password: "", fullName: "", role: "agent" as CreateUserRequestRole, pin: "", phone: "" });
  const [resetData, setResetData] = useState({ newPassword: "", newPin: "" });
  const [fundAmount, setFundAmount] = useState<number>(0);
  const [fundNote, setFundNote] = useState("");

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: users, isLoading } = useListUsers();
  const createUser = useCreateUser();
  const deleteUser = useDeleteUser();
  const resetCredentials = useResetCredentials();
  const fundAgent = useFundAgent();
  const updateStatus = useUpdateUserStatus();

  const handleToggleStatus = async (user: { id: number; fullName: string; status: string }) => {
    const next = user.status === 'active' ? 'suspended' : 'active';
    const verb = next === 'suspended' ? 'block' : 'unblock';
    if (!confirm(`Are you sure you want to ${verb} ${user.fullName}?`)) return;
    try {
      await updateStatus.mutateAsync({ id: user.id, data: { status: next } });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: next === 'suspended' ? 'User Blocked' : 'User Unblocked', description: `${user.fullName} has been ${next === 'suspended' ? 'blocked' : 'unblocked'}.` });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createUser.mutateAsync({ data: formData });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Success", description: "Staff user created successfully." });
      setIsCreateOpen(false);
      setFormData({ username: "", password: "", fullName: "", role: "agent", pin: "", phone: "" });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this user?")) return;
    try {
      await deleteUser.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "Deleted", description: "User deleted successfully." });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    const hasPinRole = resetTarget.role === 'agent' || resetTarget.role === 'seller';
    if (!resetData.newPassword && !(hasPinRole && resetData.newPin)) {
      toast({ variant: "destructive", title: "Error", description: hasPinRole ? "Enter a new password and/or PIN." : "Enter a new password." });
      return;
    }
    try {
      await resetCredentials.mutateAsync({
        id: resetTarget.id,
        data: {
          newPassword: resetData.newPassword || undefined,
          newPin: resetData.newPin || undefined,
        },
      });
      toast({ title: "Credentials Reset", description: `Credentials updated for ${resetTarget.fullName}.` });
      setResetTarget(null);
      setResetData({ newPassword: "", newPin: "" });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  const handleFundAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fundTarget || !fundAmount || fundAmount <= 0) {
      toast({ variant: "destructive", title: "Error", description: "Enter a valid amount." });
      return;
    }
    try {
      await fundAgent.mutateAsync({ data: { agentId: fundTarget.id, amount: fundAmount, note: fundNote || undefined } });
      toast({ title: "Agent Funded", description: `Added ${formatCurrency(fundAmount)} to ${fundTarget.fullName}'s wallet.` });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      setFundTarget(null);
      setFundAmount(0);
      setFundNote("");
    } catch (e: any) {
      toast({ variant: "destructive", title: "Error", description: e.message });
    }
  };

  return (
    <SidebarLayout role="admin">
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Staff Management</h1>
            <p className="text-muted-foreground mt-1">Manage admin, agent, and seller accounts.</p>
          </div>
          <NeonButton onClick={() => setIsCreateOpen(true)}>
            <UserPlus size={18} /> New Staff
          </NeonButton>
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
                    <th className="pb-4 pl-4">Name</th>
                    <th className="pb-4">Username</th>
                    <th className="pb-4">Phone</th>
                    <th className="pb-4">Role</th>
                    <th className="pb-4">Wallet Balance</th>
                    <th className="pb-4">Status</th>
                    <th className="pb-4 text-right pr-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-sm divide-y divide-white/5">
                  {users?.map((user) => (
                    <tr key={user.id} className="hover:bg-white/5 transition-colors">
                      <td className="py-4 pl-4 font-semibold text-white">{user.fullName}</td>
                      <td className="py-4 text-slate-300 font-mono">{user.username}</td>
                      <td className="py-4">
                        {(user as any).phone ? (
                          <span className="flex items-center gap-1.5 text-slate-300 font-mono text-xs">
                            <Phone className="w-3 h-3 text-primary" />
                            {(user as any).phone}
                          </span>
                        ) : (
                          <span className="text-slate-600 text-xs">—</span>
                        )}
                      </td>
                      <td className="py-4">
                        <Badge variant={user.role === 'admin' ? 'warning' : user.role === 'agent' ? 'success' : 'neutral'}>
                          {user.role}
                        </Badge>
                      </td>
                      <td className="py-4">
                        {user.role !== 'admin' ? (
                          <span className={`font-bold font-mono ${(user.balance ?? 0) > 0 ? 'text-emerald-400' : 'text-slate-500'}`}>
                            {formatCurrency(user.balance ?? 0)}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-4">
                        <span className={`text-xs ${user.status === 'active' ? 'text-emerald-400' : 'text-rose-400'}`}>
                          • {user.status}
                        </span>
                      </td>
                      <td className="py-4 text-right pr-4 flex items-center justify-end gap-2">
                        {user.role === 'agent' && (
                          <button
                            onClick={() => { setFundTarget({ id: user.id, fullName: user.fullName, balance: user.balance ?? 0 }); setFundAmount(0); setFundNote(""); }}
                            className="p-2 bg-emerald-500/10 hover:bg-emerald-500/20 rounded-lg text-emerald-400 transition-colors"
                            title="Fund Agent Wallet"
                          >
                            <Wallet className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => { setResetTarget(user); setResetData({ newPassword: "", newPin: "" }); }}
                          className="p-2 bg-amber-500/10 hover:bg-amber-500/20 rounded-lg text-amber-400 transition-colors"
                          title="Reset Password / PIN"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(user)}
                          className={`p-2 rounded-lg transition-colors ${user.status === 'active' ? 'bg-orange-500/10 hover:bg-orange-500/20 text-orange-400' : 'bg-sky-500/10 hover:bg-sky-500/20 text-sky-400'}`}
                          title={user.status === 'active' ? 'Block User' : 'Unblock User'}
                        >
                          {user.status === 'active' ? <ShieldOff className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => handleDelete(user.id)}
                          className="p-2 bg-rose-500/10 hover:bg-rose-500/20 rounded-lg text-rose-400 transition-colors"
                          title="Delete User"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        {/* Fund Agent Dialog */}
        <Dialog open={!!fundTarget} onOpenChange={(open) => !open && setFundTarget(null)}>
          <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-xl text-emerald-400 flex items-center gap-2">
                <Wallet className="w-5 h-5" /> Fund Agent Wallet
              </DialogTitle>
            </DialogHeader>
            {fundTarget && (
              <div className="mt-2 mb-4 p-3 bg-white/5 rounded-xl border border-white/10">
                <p className="font-semibold text-white">{fundTarget.fullName}</p>
                <p className="text-xs text-slate-400">Current balance: <span className="text-emerald-400 font-bold">{formatCurrency(fundTarget.balance)}</span></p>
              </div>
            )}
            <form onSubmit={handleFundAgent} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Amount to Add (UGX)</label>
                <NeonInput
                  type="number"
                  required
                  min={1}
                  placeholder="Enter amount..."
                  value={fundAmount || ""}
                  onChange={(e) => setFundAmount(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Note <span className="text-slate-500">(optional)</span></label>
                <NeonInput
                  placeholder="e.g. Weekly float..."
                  value={fundNote}
                  onChange={(e) => setFundNote(e.target.value)}
                />
              </div>
              <div className="pt-2">
                <NeonButton
                  type="submit"
                  className="w-full bg-emerald-600/80 border-emerald-500 hover:bg-emerald-500/80"
                  isLoading={fundAgent.isPending}
                >
                  Add Funds to Wallet
                </NeonButton>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Create Dialog */}
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-xl text-white">Create Staff Account</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 mt-4">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Full Name</label>
                <NeonInput required value={formData.fullName} onChange={(e) => setFormData({...formData, fullName: e.target.value})} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Username</label>
                <NeonInput required value={formData.username} onChange={(e) => setFormData({...formData, username: e.target.value})} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Role</label>
                <select
                  className="w-full bg-input/50 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-primary"
                  value={formData.role}
                  onChange={(e) => setFormData({...formData, role: e.target.value as any})}
                >
                  <option value="admin">Admin (Full Access)</option>
                  <option value="agent">Agent (Manage Funds)</option>
                  <option value="seller">Seller (POS System)</option>
                  <option value="school">School (Monitor Students)</option>
                  <option value="printer">Printer (Card Printing)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">Password</label>
                <NeonInput type="password" required value={formData.password} onChange={(e) => setFormData({...formData, password: e.target.value})} />
              </div>
              {(formData.role === 'agent' || formData.role === 'seller') && (
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">
                    Phone Number <span className="text-rose-400">*</span>
                  </label>
                  <NeonInput
                    type="tel"
                    required
                    placeholder="e.g. 0700123456"
                    value={formData.phone}
                    onChange={(e) => setFormData({...formData, phone: e.target.value})}
                  />
                </div>
              )}
              {formData.role === 'agent' && (
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">Agent PIN (Required for Withdrawals)</label>
                  <NeonInput type="password" required={formData.role === 'agent'} maxLength={4} placeholder="4 Digit PIN" value={formData.pin} onChange={(e) => setFormData({...formData, pin: e.target.value})} />
                </div>
              )}
              <div className="pt-4">
                <NeonButton type="submit" className="w-full" isLoading={createUser.isPending}>Create User</NeonButton>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Reset Credentials Dialog */}
        <Dialog open={!!resetTarget} onOpenChange={(open) => !open && setResetTarget(null)}>
          <DialogContent className="bg-[#0A1128] border-white/10 text-white sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-xl text-amber-400 flex items-center gap-2">
                <KeyRound className="w-5 h-5" /> Reset Credentials
              </DialogTitle>
            </DialogHeader>
            {resetTarget && (
              <div className="mt-2 mb-4 p-3 bg-white/5 rounded-xl border border-white/10">
                <p className="font-semibold text-white">{resetTarget.fullName}</p>
                <p className="text-xs text-slate-400 capitalize">{resetTarget.role}</p>
              </div>
            )}
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-400 mb-1 block">
                  New Password{' '}
                  {(resetTarget?.role === 'agent' || resetTarget?.role === 'seller')
                    ? <span className="text-slate-500">(leave blank to keep current)</span>
                    : <span className="text-rose-400">*</span>}
                </label>
                <NeonInput
                  type="password"
                  required={resetTarget?.role !== 'agent' && resetTarget?.role !== 'seller'}
                  placeholder="Enter new password..."
                  value={resetData.newPassword}
                  onChange={(e) => setResetData({...resetData, newPassword: e.target.value})}
                />
              </div>
              {(resetTarget?.role === 'agent' || resetTarget?.role === 'seller') && (
                <div>
                  <label className="text-xs font-semibold text-slate-400 mb-1 block">New PIN <span className="text-slate-500">(leave blank to keep current)</span></label>
                  <NeonInput
                    type="password"
                    maxLength={4}
                    placeholder="4 digit PIN"
                    value={resetData.newPin}
                    onChange={(e) => setResetData({...resetData, newPin: e.target.value})}
                  />
                </div>
              )}
              <div className="pt-2">
                <NeonButton
                  type="submit"
                  className="w-full bg-amber-600/80 border-amber-500 hover:bg-amber-500/80"
                  isLoading={resetCredentials.isPending}
                >
                  Apply Changes
                </NeonButton>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </SidebarLayout>
  );
}
