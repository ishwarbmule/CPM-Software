"use client";

import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n";

/**
 * Native-app style bottom tab bar for the pocket apps (vendor, engineer,
 * supervisor, operator, manager mobile, CEO admin on the phone). Fixed to the
 * viewport bottom, icons + labels, optional count badge, respects safe areas.
 */

export type BottomTab = {
  key: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
};

export function BottomTabBar({
  tabs,
  active,
  onChange,
  className,
}: {
  tabs: BottomTab[];
  active: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  const t = useT();
  return (
    <nav
      aria-label={t("App sections")}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80",
        "pb-[env(safe-area-inset-bottom)]",
        className
      )}
    >
      <div className="mx-auto flex max-w-md items-stretch justify-around px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onChange(tab.key)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 px-1 pt-1.5 pb-1 transition-colors",
                isActive ? "text-blue-800 dark:text-blue-300" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span className="relative">
                <Icon className={cn("h-5 w-5", isActive && "stroke-[2.25]")} />
                {!!tab.badge && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 h-4 min-w-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold flex items-center justify-center">
                    {tab.badge > 9 ? "9+" : tab.badge}
                  </span>
                )}
              </span>
              <span className={cn("text-[10px] leading-none", isActive && "font-semibold")}>{t(tab.label)}</span>
              {isActive && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-blue-800 dark:bg-blue-300" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
