import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/**
 * Opens a Server-Sent Events connection to /api/events and invalidates the
 * relevant React Query caches whenever the server broadcasts a change.
 *
 * Attach this once inside SidebarLayout so every authenticated page gets
 * live updates automatically without polling.
 */
export function useRealtime() {
  const queryClient = useQueryClient();
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("nexpay_token");
    if (!token) return;

    function connect() {
      const url = `${BASE}/api/events?token=${encodeURIComponent(token!)}`;
      const es = new EventSource(url);
      esRef.current = es;

      es.onmessage = (e) => {
        try {
          const event = JSON.parse(e.data) as { type: string; studentId?: number; studentName?: string; transactionRef?: string };

          switch (event.type) {
            case "TRANSACTION":
              queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
              queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
              queryClient.invalidateQueries({ queryKey: ["/api/students"] });
              queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
              break;

            case "WITHDRAWAL_REQUEST":
              queryClient.invalidateQueries({ queryKey: ["/api/withdrawal-requests"] });
              queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
              queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
              window.dispatchEvent(new CustomEvent("nexpay:withdrawal-request"));
              break;

            case "TOPUP_REQUEST":
              queryClient.invalidateQueries({ queryKey: ["/api/parent/topup-requests"] });
              window.dispatchEvent(new CustomEvent("nexpay:topup-request", {
                detail: { studentName: event.studentName, transactionRef: event.transactionRef }
              }));
              break;

            case "STUDENT":
              queryClient.invalidateQueries({ queryKey: ["/api/students"] });
              queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
              // Also fire a DOM event so the printer dashboard can react without React Query
              window.dispatchEvent(new CustomEvent("nexpay:student"));
              break;

            case "USER":
              queryClient.invalidateQueries({ queryKey: ["/api/users"] });
              queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
              queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
              break;

            case "DASHBOARD":
              queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
              break;
          }
        } catch {
          // Ignore malformed events
        }
      };

      es.onerror = () => {
        es.close();
        esRef.current = null;
        // Auto-reconnect after 3 seconds on any connection error
        setTimeout(connect, 3000);
      };
    }

    connect();

    return () => {
      esRef.current?.close();
      esRef.current = null;
    };
  }, [queryClient]);
}
