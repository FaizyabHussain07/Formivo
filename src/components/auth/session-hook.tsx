"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type SessionData = {
  user: { id: string; displayName: string; email: string };
  unread: number;
  appearance: "light" | "dark";
};

type SessionStatus = "loading" | "success" | "error";

type SessionContextValue = {
  data: SessionData | undefined;
  status: SessionStatus;
};

const SessionContext = createContext<SessionContextValue>({ data: undefined, status: "loading" });

export const SessionProvider = SessionContext.Provider;

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<SessionContextValue>({ data: undefined, status: "loading" });
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    setValue({ data: { user: { id: "u-demo", displayName: "Demo User", email: "demo@formivo.dev" }, unread: 0, appearance: "light" }, status: "success" });
  }, []);

  if (!mounted.current) {
    return <SessionProvider value={value}>{children}</SessionProvider>;
  }

  return <SessionProvider value={value}>{children}</SessionProvider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used within AuthSessionProvider");
  const [open, setOpen] = useState(false);
  return [open, setOpen] as const;
}
