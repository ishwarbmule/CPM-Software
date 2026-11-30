"use client";

/**
 * DE-CPM language system (English / Marathi / Hindi)
 * ==================================================
 * Pass-through design: the English UI string itself is the dictionary key.
 *   t("Dashboard")  ->  "डॅशबोर्ड" when lang=mr and the key exists,
 *                       otherwise the original English text (safe fallback).
 * This guarantees the app never breaks or shows raw keys - any string that is
 * not yet translated simply stays English.
 *
 * Choice is persisted in localStorage ("decpm-lang") and mirrored onto
 * <html lang> so Devanagari font stacks kick in via globals.css.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { LANG_COMMON } from "./dict-common";
import { LANG_PORTALS } from "./dict-portals";
import { LANG_ADMIN } from "./dict-admin";
import { LANG_SECTIONS } from "./dict-sections";
import { LANG_SECTIONS2 } from "./dict-sections2";
import { LANG_AUTO } from "./dict-auto";

export type Lang = "en" | "mr" | "hi";

export const LANGUAGES: Array<{ code: Lang; label: string; short: string }> = [
  { code: "en", label: "English", short: "EN" },
  { code: "mr", label: "मराठी", short: "मर" },
  { code: "hi", label: "हिंदी", short: "हिं" },
];

const STORAGE_KEY = "decpm-lang";

/** Merged dictionaries per language (single lookup, no runtime merging cost). */
const DICTS: Record<Exclude<Lang, "en">, Record<string, string>> = {
  mr: { ...LANG_COMMON.mr, ...LANG_PORTALS.mr, ...LANG_ADMIN.mr, ...LANG_SECTIONS.mr, ...LANG_SECTIONS2.mr, ...LANG_AUTO.mr },
  hi: { ...LANG_COMMON.hi, ...LANG_PORTALS.hi, ...LANG_ADMIN.hi, ...LANG_SECTIONS.hi, ...LANG_SECTIONS2.hi, ...LANG_AUTO.hi },
};

type LangContextValue = {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Translate an English UI string into the active language (fallback: itself). */
  t: (en: string) => string;
};

const LangContext = createContext<LangContextValue>({
  lang: "en",
  setLang: () => {},
  t: (en) => en,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  // Becomes true once the stored choice has been read; the persistence effect
  // below must NOT run before that (it would wipe the stored value on mount).
  const [hydrated, setHydrated] = useState(false);

  // Restore the stored choice once on mount (deferred: setState in a callback,
  // not synchronously in the effect body).
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY) as Lang | null;
        if (saved === "en" || saved === "mr" || saved === "hi") setLangState(saved);
      } catch {
        /* private mode - ignore */
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  // Mirror <html lang> + persist only AFTER hydration is complete.
  useEffect(() => {
    if (!hydrated) return;
    try {
      document.documentElement.lang = lang;
      if (lang === "en") window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang, hydrated]);

  const setLang = useCallback((l: Lang) => setLangState(l), []);

  const t = useCallback(
    (en: string) => {
      if (lang === "en") return en;
      return DICTS[lang][en] ?? en;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

/** Access the active language + translator. Safe to call anywhere under the provider. */
export function useLang(): LangContextValue {
  return useContext(LangContext);
}

/** Convenience hook when only the translator is needed. */
export function useT() {
  return useLang().t;
}

/**
 * Compact 3-language switcher (EN / मराठी / हिंदी).
 * variant="ghost" fits toolbar headers; variant="card" fits login screens.
 */
export function LanguageSwitcher({
  variant = "ghost",
  className = "",
}: {
  variant?: "ghost" | "card";
  className?: string;
}) {
  const { lang, setLang } = useLang();
  const base =
    variant === "card"
      ? "inline-flex items-center gap-1 rounded-full border border-border bg-background/80 p-1 shadow-sm"
      : "inline-flex items-center gap-0.5 rounded-full border border-border/70 bg-background/60 p-0.5";
  return (
    <div className={`${base} ${className}`.trim()} role="group" aria-label="Language / भाषा">
      {LANGUAGES.map((l) => {
        const active = lang === l.code;
        return (
          <button
            key={l.code}
            type="button"
            onClick={() => setLang(l.code)}
            aria-pressed={active}
            title={l.label}
            className={
              "min-w-[2.25rem] rounded-full px-2.5 py-1 text-xs font-medium transition-colors " +
              (active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted")
            }
          >
            {l.short}
          </button>
        );
      })}
    </div>
  );
}
