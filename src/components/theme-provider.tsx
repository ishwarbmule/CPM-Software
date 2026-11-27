"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/** Class-based dark mode provider. System preference is respected until the user overrides via the toggle. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
