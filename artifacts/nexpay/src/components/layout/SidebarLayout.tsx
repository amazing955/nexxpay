import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { 
  LayoutDashboard, 
  Users, 
  GraduationCap, 
  ArrowLeftRight, 
  BarChart3,
  Wallet,
  ScanLine,
  LogOut,
  Hexagon
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

export function SidebarLayout({ children, role }: { children: ReactNode, role: "admin" | "agent" | "seller" }) {
  const [location] = useLocation();
  const { logout, user } = useAuth();

  const links = {
    admin: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/students", label: "Students", icon: GraduationCap },
      { href: "/admin/users", label: "Staff Users", icon: Users },
      { href: "/admin/transactions", label: "Transactions", icon: ArrowLeftRight },
      { href: "/admin/reports", label: "Reports", icon: BarChart3 },
    ],
    agent: [
      { href: "/agent", label: "Dashboard", icon: Wallet },
    ],
    seller: [
      { href: "/seller", label: "Point of Sale", icon: ScanLine },
    ]
  };

  const navLinks = links[role] || [];

  return (
    <div className="flex h-screen bg-background overflow-hidden text-foreground">
      {/* Sidebar */}
      <motion.aside 
        initial={{ x: -250 }}
        animate={{ x: 0 }}
        className="w-64 border-r border-white/10 bg-card/30 flex flex-col backdrop-blur-md relative z-10"
      >
        <div className="p-6 flex items-center gap-3 border-b border-white/10">
          <Hexagon className="w-8 h-8 text-primary" />
          <span className="font-display font-bold text-xl tracking-wider text-gradient">NEXPAY</span>
        </div>

        <div className="flex-1 overflow-y-auto py-6 px-4 flex flex-col gap-2">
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
                <link.icon className="w-5 h-5" />
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="p-4 border-t border-white/10">
          <div className="bg-white/5 rounded-xl p-4 mb-4 flex items-center gap-3 border border-white/5">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center font-display font-bold text-white shadow-lg">
              {user?.fullName.charAt(0)}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-semibold truncate">{user?.fullName}</p>
              <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
            </div>
          </div>
          <button 
            onClick={() => logout()}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto relative">
        <div className="absolute inset-0 bg-[url('/images/hero-bg.png')] opacity-10 mix-blend-screen pointer-events-none bg-cover bg-center" />
        <div className="p-8 relative z-10 min-h-full">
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
  );
}
