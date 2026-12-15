"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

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

const DEMO_SESSION: SessionContextValue = {
  data: {
    user: { id: "u-demo", displayName: "Demo User", email: "demo@formivo.dev" },
    unread: 0,
    appearance: "light",
  },
  status: "success",
};

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const [value] = useState<SessionContextValue>(DEMO_SESSION);

  return <SessionProvider value={value}>{children}</SessionProvider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used within AuthSessionProvider");
  const [open, setOpen] = useState(false);
  return [open, setOpen] as const;
}
