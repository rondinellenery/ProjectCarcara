import { cn } from "@/lib/utils";

/** Operations beacon and public community wordmark. */
export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg viewBox="0 0 64 64" className="size-8 shrink-0" aria-hidden="true">
        <rect x="3" y="3" width="58" height="58" className="fill-background stroke-olive" strokeWidth="2" />
        <path d="M32 14 20 52h4l3-9h10l3 9h4L32 14Zm0 11 3.6 13h-7.2L32 25Z" className="fill-ops" />
        <circle cx="32" cy="11" r="3.5" className="fill-destructive blink" />
        <path
          d="M21 9a15 15 0 0 0 0 6M43 9a15 15 0 0 1 0 6M16 5a22 22 0 0 0 0 14M48 5a22 22 0 0 1 0 14"
          className="stroke-alert"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      {!compact && (
        <span className="font-display text-lg font-bold uppercase leading-none tracking-[0.08em] text-foreground">
          <span className="block">Carcará</span><span className="mt-1 block text-xs tracking-[0.2em] text-ops">do Sertão</span>
        </span>
      )}
    </span>
  );
}
