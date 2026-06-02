import { cn } from "@/lib/utils";

/**
 * Brand monogram — a rounded violet tile with the clinic's initials.
 * Size/typography are controlled via `className` (default: size-8, small text).
 */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-violet-400 font-heading text-xs font-bold tracking-tight text-primary-foreground shadow-sm",
        className,
      )}
    >
      ST
    </span>
  );
}
