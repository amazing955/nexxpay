import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useGetMe, useLogin, useLogout } from "@workspace/api-client-react";
import type { User, LoginRequest } from "@workspace/api-client-react";
import { useLocation } from "wouter";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (data: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [, setLocation] = useLocation();
  const [token, setToken] = useState<string | null>(localStorage.getItem("nexpay_token"));

  const { data: user, isLoading, refetch, isError } = useGetMe({
    query: {
      enabled: !!token,
      retry: false,
    }
  });

  const loginMutation = useLogin();
  const logoutMutation = useLogout();

  // If token is invalid or fetching user fails, clear token
  useEffect(() => {
    if (isError) {
      localStorage.removeItem("nexpay_token");
      setToken(null);
    }
  }, [isError]);

  const login = async (data: LoginRequest) => {
    const response = await loginMutation.mutateAsync({ data });
    localStorage.setItem("nexpay_token", response.token);
    setToken(response.token);
    await refetch();
    
    // Redirect based on role
    if (response.user.role === "admin") setLocation("/admin");
    else if (response.user.role === "agent") setLocation("/agent");
    else if (response.user.role === "seller") setLocation("/seller");
    else if (response.user.role === "school") setLocation("/school");
    else if (response.user.role === "printer") setLocation("/printer");
  };

  const logout = async () => {
    try {
      if (token) {
        await logoutMutation.mutateAsync({});
      }
    } catch (e) {
      // Ignore network errors on logout, just clear local state
    } finally {
      localStorage.removeItem("nexpay_token");
      setToken(null);
      setLocation("/login");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user: user || null,
        isLoading: token ? isLoading : false,
        login,
        logout,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
