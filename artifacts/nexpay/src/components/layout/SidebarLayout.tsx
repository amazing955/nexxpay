import { ReactNode, useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useRealtime } from "@/hooks/use-realtime";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  ArrowLeftRight,
  BarChart3,
  Wallet,
  ScanLine,
  LogOut,
  Hexagon,
  Menu,
  X,
  ScrollText,
  ArrowUpFromLine,
  School,
  Settings,
  PlusCircle,
  Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useListWithdrawalRequests } from "@workspace/api-client-react";
import { AccountSettings } from "@/components/AccountSettings";
import { WithdrawalAlert } from "@/components/WithdrawalAlert";
import { TopupAlert } from "@/components/TopupAlert";

export function SidebarLayout({
  children,
  role,
}: {
  children: ReactNode;
  role: "admin" | "agent" | "seller" | "school";
}) {
  const [location] = useLocation();
  const { logout, user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useRealtime();

  const isAdmin = role === "admin";
  const { data: withdrawalRequests } = useListWithdrawalRequests({
    query: { enabled: isAdmin },
  });
  const pendingCount = withdrawalRequests?.filter(r => r.status === "pending").length ?? 0;

  const [pendingTopups, setPendingTopups] = useState(0);

  useEffect(() => {
    if (!isAdmin) return;
    const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
    const token = localStorage.getItem("nexpay_token");
    fetch(`${BASE}/api/parent/topup-requests`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => { if (data.requests) setPendingTopups(data.requests.filter((r: { status: string }) => r.status === "pending").length); })
      .catch(() => {});

    const handler = () => {
      fetch(`${BASE}/api/parent/topup-requests`, { headers: { Authorization: `Bearer ${token}` } })
        .then((r) => r.json())
        .then((data) => { if (data.requests) setPendingTopups(data.requests.filter((r: { status: string }) => r.status === "pending").length); })
        .catch(() => {});
    };
    window.addEventListener("nexpay:topup-request", handler);
    return () => window.removeEventListener("nexpay:topup-request", handler);
  }, [isAdmin]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location]);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const links = {
    admin: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/students", label: "Students", icon: GraduationCap },
      { href: "/admin/users", label: "Staff Users", icon: Users },
      { href: "/admin/transactions", label: "Transactions", icon: ArrowLeftRight },
      { href: "/admin/withdrawals", label: "Withdrawals", icon: ArrowUpFromLine, badge: pendingCount > 0 ? pendingCount : undefined },
      { href: "/admin/topups", label: "Top-Up Requests", icon: PlusCircle, badge: pendingTopups > 0 ? pendingTopups : undefined },
      { href: "/admin/reports", label: "Reports", icon: BarChart3 },
      { href: "/admin/logs", label: "System Logs", icon: ScrollText },
      { href: "/admin/monitor", label: "System Monitor", icon: Activity },
    ],
    agent: [
      { href: "/agent", label: "Dashboard", icon: Wallet },
    ],
    seller: [
      { href: "/seller", label: "Point of Sale", icon: ScanLine },
    ],
    school: [
      { href: "/school", label: "Students", icon: School },
    ],
  };

  const navLinks = links[role] || [];

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-5 flex items-center gap-3 border-b border-white/10">
        <Hexagon className="w-8 h-8 text-primary flex-shrink-0" />
        <span className="font-display font-bold text-xl tracking-wider text-gradient">
          NEXPAY
        </span>
        <button
          className="ml-auto lg:hidden text-muted-foreground hover:text-foreground"
          onClick={() => setMobileOpen(false)}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-5 px-3 flex flex-col gap-1">
        {navLinks.map((link) => {
          const isActive = location === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 font-medium",
                isActive
                  ? "bg-primary/10 text-primary border border-primary/20 glow-cyan"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/5"
              )}
            >
              <link.icon className="w-5 h-5 flex-shrink-0" />
              <span className="flex-1">{link.label}</span>
              {"badge" in link && link.badge ? (
                <span className="ml-auto bg-amber-500 text-black text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center animate-pulse">
                  {link.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>

      <div className="p-4 border-t border-white/10">
        <div className="bg-white/5 rounded-xl p-3 mb-3 flex items-center gap-3 border border-white/5">
          <div className="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 flex items-center justify-center font-bold text-white"
            style={{ background: user?.avatarUrl ? "transparent" : "linear-gradient(135deg, #00c8ff, #0066ff)" }}>
            {user?.avatarUrl
              ? <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
              : user?.fullName.charAt(0)
            }
          </div>
          <div className="overflow-hidden min-w-0 flex-1">
            <p className="text-sm font-semibold truncate">{user?.fullName}</p>
            <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
          </div>
          <button
            onClick={() => setSettingsOpen(true)}
            title="Account Settings"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors flex-shrink-0"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
        <button
          onClick={() => logout()}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors text-sm"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-background overflow-hidden text-foreground">
      <AccountSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <WithdrawalAlert enabled={isAdmin} />
      <TopupAlert enabled={isAdmin} />

      {/* Desktop Sidebar */}
      <motion.aside
        initial={{ x: -260 }}
        animate={{ x: 0 }}
        className="hidden lg:flex w-64 border-r border-white/10 bg-card/30 flex-col backdrop-blur-md relative z-10 flex-shrink-0"
      >
        <SidebarContent />
      </motion.aside>

      {/* Mobile Overlay Backdrop */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.aside
            key="drawer"
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="fixed top-0 left-0 h-full w-72 max-w-[80vw] z-50 bg-card/95 border-r border-white/10 backdrop-blur-xl lg:hidden flex flex-col"
          >
            <SidebarContent />
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">

        {/* Mobile Top Bar */}
        <header className="lg:hidden flex items-center gap-3 px-4 py-3 border-b border-white/10 bg-card/30 backdrop-blur-md flex-shrink-0">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Hexagon className="w-6 h-6 text-primary" />
          <span className="font-display font-bold text-lg tracking-wider text-gradient">
            NEXPAY
          </span>
          <div className="ml-auto flex items-center gap-2">
            {isAdmin && pendingCount > 0 && (
              <Link href="/admin/withdrawals" className="relative">
                <ArrowUpFromLine className="w-5 h-5 text-amber-400" />
                <span className="absolute -top-1 -right-1 bg-amber-500 text-black text-xs font-bold rounded-full w-4 h-4 flex items-center justify-center">
                  {pendingCount}
                </span>
              </Link>
            )}
            <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center font-bold text-white text-sm"
              style={{ background: user?.avatarUrl ? "transparent" : "linear-gradient(135deg, #00c8ff, #0066ff)" }}>
              {user?.avatarUrl
                ? <img src={user.avatarUrl} alt={user.fullName} className="w-full h-full object-cover" />
                : user?.fullName.charAt(0)
              }
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto relative">
          <div className="absolute inset-0 bg-[url('/images/hero-bg.png')] opacity-10 mix-blend-screen pointer-events-none bg-cover bg-center" />
          <div className="p-4 sm:p-6 lg:p-8 relative z-10 min-h-full">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              {children}
            </motion.div>
          </div>
        </main>
      </div>
    </div>
  );
}
