import { useEffect, useRef, useState } from "react";
import { useListWithdrawalRequests } from "@workspace/api-client-react";

export interface RingingRequest {
  id: number;
  userName: string;
  amount: number;
  createdAt: string;
  muted: boolean;
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const RINGTONE_URL = `${BASE}/ringtone.mp3`;
const SEEN_KEY = "nexpay_seen_withdrawal_ids";

function getSeen(): Set<number> {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}
function saveSeen(s: Set<number>) {
  localStorage.setItem(SEEN_KEY, JSON.stringify([...s]));
}

// One Audio instance per ringing request — keyed by request id
const audioMap = new Map<number, HTMLAudioElement>();

function getOrCreateAudio(id: number): HTMLAudioElement {
  if (!audioMap.has(id)) {
    const audio = new Audio(RINGTONE_URL);
    audio.loop = true;
    audioMap.set(id, audio);
  }
  return audioMap.get(id)!;
}

async function sendSwNotification(id: number, title: string, body: string) {
  if (!("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    // Use SW messaging to show a persistent notification
    if (reg.active) {
      reg.active.postMessage({
        type: "SHOW_WITHDRAWAL_NOTIFICATION",
        title,
        body,
        tag: `withdrawal-${id}`,
        url: `${BASE}/admin/withdrawals`,
      });
    } else {
      // Fallback: direct Notification API
      if (Notification.permission === "granted") {
        new Notification(title, {
          body,
          icon: `${BASE}/icon-192.png`,
          tag: `withdrawal-${id}`,
          renotify: true,
          requireInteraction: true,
        } as any);
      }
    }
  } catch {
    if (Notification.permission === "granted") {
      try {
        new Notification(title, {
          body,
          icon: `${BASE}/icon-192.png`,
          tag: `withdrawal-${id}`,
        } as any);
      } catch { /* ignore */ }
    }
  }
}

async function closeSwNotification(id: number) {
  if (!("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    reg.active?.postMessage({
      type: "CLOSE_WITHDRAWAL_NOTIFICATION",
      tag: `withdrawal-${id}`,
    });
  } catch { /* ignore */ }
}

export function useWithdrawalAlert(enabled: boolean) {
  const { data: requests } = useListWithdrawalRequests({
    query: { enabled, refetchInterval: 15_000 },
  });

  const [ringing, setRinging] = useState<RingingRequest[]>([]);
  const seenRef = useRef<Set<number>>(getSeen());
  const mutedRef = useRef<Set<number>>(new Set());
  const notifiedRef = useRef<Set<number>>(new Set());
  // True until the first data load completes — we silently mark existing requests as seen
  const firstLoadRef = useRef<boolean>(true);

  // Request notification permission once
  useEffect(() => {
    if (!enabled) return;
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !requests) return;

    const pending = requests.filter((r) => r.status === "pending");
    const currentIds = new Set(pending.map((r) => r.id));

    // On the very first load, silently mark all existing pending as seen — no ringing
    if (firstLoadRef.current) {
      firstLoadRef.current = false;
      pending.forEach((r) => seenRef.current.add(r.id));
      saveSeen(seenRef.current);
      return;
    }

    // Find genuinely NEW requests (not seen before)
    const newRequests = pending.filter((r) => !seenRef.current.has(r.id));

    if (newRequests.length > 0) {
      // Mark them as seen immediately to avoid re-triggering
      newRequests.forEach((r) => seenRef.current.add(r.id));
      saveSeen(seenRef.current);

      // Start ringing for each new request
      newRequests.forEach((r) => {
        if (mutedRef.current.has(r.id)) return;

        // Play audio
        const audio = getOrCreateAudio(r.id);
        audio.currentTime = 0;
        audio.play().catch(() => {
          // Autoplay blocked — will still show notification
        });

        // Send notification if page not visible or app in background
        if (!notifiedRef.current.has(r.id)) {
          notifiedRef.current.add(r.id);
          const amt = `UGX ${r.amount.toLocaleString()}`;
          sendSwNotification(
            r.id,
            "💸 Withdrawal Request — NexPay",
            `${r.userName} has requested ${amt} — tap to approve or reject`
          );
        }
      });

      // Update ringing list
      setRinging((prev) => {
        const existingIds = new Set(prev.map((x) => x.id));
        const toAdd: RingingRequest[] = newRequests
          .filter((r) => !existingIds.has(r.id) && !mutedRef.current.has(r.id))
          .map((r) => ({
            id: r.id,
            userName: r.userName,
            amount: r.amount,
            createdAt: r.createdAt,
            muted: false,
          }));
        return [...prev, ...toAdd];
      });
    }

    // Remove ringing entries where the request is no longer pending (approved/rejected)
    setRinging((prev) =>
      prev.filter((r) => {
        if (!currentIds.has(r.id)) {
          // Stop audio + close notification for resolved requests
          const audio = audioMap.get(r.id);
          if (audio) {
            audio.pause();
            audio.currentTime = 0;
            audioMap.delete(r.id);
          }
          closeSwNotification(r.id);
          return false;
        }
        return true;
      })
    );
  }, [requests, enabled]);

  // Stop all audio when hook unmounts
  useEffect(() => {
    return () => {
      audioMap.forEach((audio) => {
        audio.pause();
        audio.currentTime = 0;
      });
      audioMap.clear();
    };
  }, []);

  const muteRequest = (id: number) => {
    mutedRef.current.add(id);
    const audio = audioMap.get(id);
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    closeSwNotification(id);
    setRinging((prev) =>
      prev.map((r) => (r.id === id ? { ...r, muted: true } : r))
    );
    // Dismiss the banner after a short delay
    setTimeout(() => {
      setRinging((prev) => prev.filter((r) => r.id !== id));
    }, 300);
  };

  const dismissAll = () => {
    ringing.forEach((r) => muteRequest(r.id));
  };

  return { ringing, muteRequest, dismissAll };
}
