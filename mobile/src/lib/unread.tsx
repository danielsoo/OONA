import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { apiFetch } from "~/lib/api";
import { useAuth } from "~/lib/auth";

type Unread = { notifications: number; messages: number; refresh: () => void };

const UnreadContext = createContext<Unread>({ notifications: 0, messages: 0, refresh: () => {} });

/**
 * The unread badges (website NotificationContext, GET /api/me/unread-counts): polled every 60 s
 * while the app is in front and someone is signed in, as the website does, and on demand.
 */
export function UnreadProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [counts, setCounts] = useState({ notifications: 0, messages: 0 });

  const refresh = useCallback(() => {
    if (!user) {
      setCounts({ notifications: 0, messages: 0 });
      return;
    }
    apiFetch<{ notifications?: number; messages?: number }>("/api/me/unread-counts", { auth: "required" })
      .then((d) => setCounts({ notifications: d.notifications ?? 0, messages: d.messages ?? 0 }))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    refresh();
    if (!user) return;
    let timer: ReturnType<typeof setInterval> | null = setInterval(refresh, 60_000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        refresh();
        if (!timer) timer = setInterval(refresh, 60_000);
      } else if (timer) {
        clearInterval(timer);
        timer = null;
      }
    });
    return () => {
      if (timer) clearInterval(timer);
      sub.remove();
    };
  }, [refresh, user]);

  return <UnreadContext.Provider value={{ ...counts, refresh }}>{children}</UnreadContext.Provider>;
}

export const useUnread = () => useContext(UnreadContext);
