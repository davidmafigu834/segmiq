"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import AuthMarketingPanel, {
  type AuthMarketingVariant,
} from "@/components/auth/AuthMarketingPanel";
import AuthThemeToggle from "@/components/auth/AuthThemeToggle";
import { useMarketingTheme } from "@/components/marketing/MarketingThemeProvider";

export default function AuthLayout({
  variant,
  children,
  formMaxWidthClass = "max-w-[400px]",
}: {
  variant: AuthMarketingVariant;
  children: ReactNode;
  formMaxWidthClass?: string;
}) {
  const { theme } = useMarketingTheme();
  const dark = theme === "dark";

  return (
    <div className="auth-shell auth-desk">
      <div className="auth-desk-card">
        <AuthMarketingPanel variant={variant} />

        <main className="auth-desk-pane">
          <header className="auth-desk-bar">
            <img
              src={dark ? "/segmiq-wordmark.png" : "/segmiq-wordmark-black.png"}
              alt="SegmiQ"
              className="auth-desk-mark"
            />
            <AuthThemeToggle />
          </header>

          <div className="auth-desk-scroll">
            <div className={`mx-auto w-full ${formMaxWidthClass}`}>{children}</div>
          </div>

          <footer className="auth-desk-foot">
            <div className={`mx-auto flex w-full flex-wrap gap-x-4 gap-y-2 ${formMaxWidthClass}`}>
              <Link href="/privacy" className="transition-colors hover:text-[var(--marketing-text)]">
                Privacy
              </Link>
              <Link href="/terms" className="transition-colors hover:text-[var(--marketing-text)]">
                Terms
              </Link>
              <Link href="/" className="transition-colors hover:text-[var(--marketing-text)]">
                Back to segmiq.com
              </Link>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
