import { cn } from "@/lib/utils";

/**
 * Brand monogram — a rounded gradient tile with the clinic's initials.
 * Size/typography are controlled via `className` (default: size-8, small text).
 */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "bg-brand-gradient shadow-brand-glow inline-flex size-8 shrink-0 items-center justify-center rounded-xl font-heading text-xs font-bold tracking-tight text-white",
        className,
      )}
    >
      ST
    </span>
  );
}
