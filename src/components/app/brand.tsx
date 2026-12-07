import { cn } from "@/lib/utils";

/**
 * DE-CPM brand tile: the wordmark set in two stacked stencil lines, DE over
 * CPM, with the sky-blue foundation line. Used as the app-wide logo in headers,
 * login screens, sidebars and loading states so every portal carries the
 * same hand-set identity.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src="/logo-mark.svg"
      alt="DE-CPM logo"
      className={cn("shrink-0", className)}
      draggable={false}
    />
  );
}

/** Mark + wordmark lockup that adapts to the surrounding text colors. */
export function BrandLockup({ className, markClassName, subtitle }: { className?: string; markClassName?: string; subtitle?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5 min-w-0", className)}>
      <BrandMark className={cn("h-9 w-9", markClassName)} />
      <span className="min-w-0 leading-tight">
        <span className="block font-bold tracking-tight text-foreground">DE-CPM</span>
        {subtitle && (
          <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground truncate">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
