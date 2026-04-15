import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";

// Pages
import Welcome from "./pages/Welcome";
import Login from "./pages/Login";
import AdminDashboard from "./pages/admin/Dashboard";
import AdminStudents from "./pages/admin/Students";
import AdminUsers from "./pages/admin/Users";
import AdminTransactions from "./pages/admin/Transactions";
import AdminReports from "./pages/admin/Reports";
import AdminSystemLogs from "./pages/admin/SystemLogs";
import AdminWithdrawals from "./pages/admin/Withdrawals";
import AdminTopupRequests from "./pages/admin/TopupRequests";
import AdminMonitor from "./pages/admin/Monitor";
import AgentDashboard from "./pages/agent/Dashboard";
import SellerPOS from "./pages/seller/POS";
import SchoolDashboard from "./pages/school/Dashboard";
import PrinterDashboard from "./pages/printer/Dashboard";

// Global fetch interceptor for auth token injection before queries hit the customFetch layer
const originalFetch = window.fetch;
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = input.toString();
  if (url.includes('/api/')) {
    const token = localStorage.getItem("nexpay_token");
    if (token) {
      init = init || {};
      init.headers = {
        ...init.headers,
        Authorization: `Bearer ${token}`
      };
    }
  }
  return originalFetch(input, init);
};

const queryClient = new QueryClient();

// Route Protection wrapper
function ProtectedRoute({ component: Component, role }: { component: any, role: string | string[] }) {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  if (isLoading) {
    return <div className="min-h-screen bg-background flex items-center justify-center"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }

  if (!user) {
    setLocation("/login");
    return null;
  }

  const roles = Array.isArray(role) ? role : [role];
  if (!roles.includes(user.role)) {
    setLocation(`/${user.role}`);
    return null;
  }

  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Welcome} />
      <Route path="/login" component={Login} />

      {/* Admin Routes */}
      <Route path="/admin" component={() => <ProtectedRoute component={AdminDashboard} role="admin" />} />
      <Route path="/admin/students" component={() => <ProtectedRoute component={AdminStudents} role="admin" />} />
      <Route path="/admin/users" component={() => <ProtectedRoute component={AdminUsers} role="admin" />} />
      <Route path="/admin/transactions" component={() => <ProtectedRoute component={AdminTransactions} role="admin" />} />
      <Route path="/admin/reports" component={() => <ProtectedRoute component={AdminReports} role="admin" />} />
      <Route path="/admin/logs" component={() => <ProtectedRoute component={AdminSystemLogs} role="admin" />} />
      <Route path="/admin/withdrawals" component={() => <ProtectedRoute component={AdminWithdrawals} role="admin" />} />
      <Route path="/admin/topups" component={() => <ProtectedRoute component={AdminTopupRequests} role="admin" />} />
      <Route path="/admin/monitor" component={() => <ProtectedRoute component={AdminMonitor} role="admin" />} />

      {/* Agent Route */}
      <Route path="/agent" component={() => <ProtectedRoute component={AgentDashboard} role="agent" />} />

      {/* Seller Route */}
      <Route path="/seller" component={() => <ProtectedRoute component={SellerPOS} role="seller" />} />

      {/* School Route */}
      <Route path="/school" component={() => <ProtectedRoute component={SchoolDashboard} role="school" />} />

      {/* Printer Route */}
      <Route path="/printer" component={() => <ProtectedRoute component={PrinterDashboard} role="printer" />} />

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <AuthProvider>
          <TooltipProvider>
            <Router />
            <Toaster />
            <PWAInstallPrompt />
          </TooltipProvider>
        </AuthProvider>
      </WouterRouter>
    </QueryClientProvider>
  );
}

export default App;
