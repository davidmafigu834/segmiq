"use client";

import { useEffect, useState } from "react";
import { DeskProvider, useDesk } from "./store";
import { MockFrame } from "./MockFrame";
import { ScreenBody } from "./body";
import { asScreen, type Screen } from "./nav";
import "@/components/real-estate/navigation/real-estate-sidebar.css";
import "../real-estate-ui/mock.css";
import "../solar-ui/studio.css";
import "./studio.css";

export function MarketingUiStudio({ initialScreen }: { initialScreen?: string }) {
  return (
    <DeskProvider>
      <Shell initialScreen={initialScreen} />
    </DeskProvider>
  );
}

function Shell({ initialScreen }: { initialScreen?: string }) {
  const [screen, setScreen] = useState<Screen>(asScreen(initialScreen));
  const [focus, setFocus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [dark, setDark] = useState(false);
  const { pending, clearPending, toast, dismiss, ready } = useDesk();

  useEffect(() => {
    setDark(window.localStorage.getItem("mkt-mock-theme") === "dark");
  }, []);

  function toggleDark() {
    setDark((value) => {
      const next = !value;
      window.localStorage.setItem("mkt-mock-theme", next ? "dark" : "light");
      return next;
    });
  }

  function open(next: Screen, id?: string) {
    setFocus(id ?? null);
    setScreen(next);
  }

  useEffect(() => {
    if (!pending) return;
    open(asScreen(pending.screen), pending.id);
    clearPending();
  }, [pending, clearPending]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("screen") !== screen) {
      url.searchParams.set("screen", screen);
      window.history.replaceState(null, "", url.toString());
    }
    document.querySelector(".re-scroll")?.scrollTo({ top: 0 });
    const timer = window.setTimeout(() => setLoading(false), 500);
    return () => window.clearTimeout(timer);
  }, [screen]);

  function replay() {
    setLoading(true);
    window.setTimeout(() => setLoading(false), 500);
  }

  return (
    <MockFrame screen={screen} dark={dark} onNavigate={open} onToggleDark={toggleDark} onReplay={replay}>
      <ScreenBody screen={screen} focus={focus} loading={loading || !ready} onOpen={open} />
      {toast ? (
        <p className={toast.tone === "err" ? "mk-toast is-err" : "mk-toast"} role="status">
          <span>{toast.text}</span>
          <button type="button" className="so-btn h-9 shrink-0 border border-sales-border bg-sales-bg px-3 text-[13px] font-semibold" onClick={dismiss}>Dismiss</button>
        </p>
      ) : null}
    </MockFrame>
  );
}
