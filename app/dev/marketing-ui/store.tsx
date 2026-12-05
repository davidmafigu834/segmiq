"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { apply, type Action } from "./engine";
import { freshDesk } from "./seed";
import { STORAGE_KEY, type Desk, type OpenTarget } from "./types";

export type Toast = { tone: "ok" | "err"; text: string };

type Api = {
  ready: boolean;
  desk: Desk;
  toast: Toast | null;
  pending: OpenTarget | null;
  run: (action: Action) => void;
  dismiss: () => void;
  clearPending: () => void;
};

const DeskContext = createContext<Api | null>(null);

function load(): Desk {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshDesk();
    const parsed = JSON.parse(raw) as Desk;
    if (parsed.version !== 1 || !parsed.workspaces?.some((item) => item.id === "northline")) return freshDesk();
    return parsed;
  } catch {
    return freshDesk();
  }
}

export function DeskProvider({
  children,
  initial = null,
  persist = true,
}: {
  children: ReactNode;
  initial?: Desk | null;
  persist?: boolean;
}) {
  const [desk, setDesk] = useState<Desk>(initial ?? freshDesk);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [pending, setPending] = useState<OpenTarget | null>(null);
  const deskRef = useRef(desk);
  deskRef.current = desk;
  const seeded = useRef(false);

  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    if (persist) setDesk(load());
    else if (initial) setDesk(initial);
    setReady(true);
  }, [initial, persist]);

  useEffect(() => {
    if (!ready || !persist) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(desk));
  }, [desk, ready, persist]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const run = useCallback((action: Action) => {
    const result = apply(deskRef.current, action);
    if (result.ok) {
      deskRef.current = result.desk;
      setDesk(result.desk);
      if (result.notice) setToast({ tone: "ok", text: result.notice });
      if (result.open) setPending(result.open);
    } else {
      setToast({ tone: "err", text: result.error });
    }
  }, []);

  const value: Api = {
    ready,
    desk,
    toast,
    pending,
    run,
    dismiss: () => setToast(null),
    clearPending: () => setPending(null),
  };

  return <DeskContext.Provider value={value}>{children}</DeskContext.Provider>;
}

export function useDesk() {
  const value = useContext(DeskContext);
  if (!value) throw new Error("Marketing studio is outside its provider.");
  return value;
}
