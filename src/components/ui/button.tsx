import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * The one button. Use <Button>/<ButtonLink>, or buttonClasses() for anything
 * else that should look like one (a plain <a>, a <label>). Don't hand-roll
 * button classes: pick a variant + size here.
 *
 * Admin: `ink` = the main action in a section, `confirm` = save/approve,
 * `create` = new/send, `secondary` = everything else, `ghost` = no-chrome,
 * `danger` / `dangerOutline` = destructive. Sizes: `xs` table rows and tight
 * toolbars, `sm` admin default, `md`/`lg` public pages. `primary` is the
 * marketing raised-ledge fill — one per marketing page. All variants share the
 * berry focus ring and disabled treatment.
 */
export type Variant =
  | "primary"
  | "ink"
  | "outline"
  | "ghost"
  | "secondary"
  | "create"
  | "confirm"
  | "danger"
  | "dangerOutline";
export type Size = "xs" | "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 font-display font-semibold tracking-tight rounded-lg transition-all duration-200 ease-out focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-50 disabled:pointer-events-none active:translate-y-px";

const variants: Record<Variant, string> = {
  primary:
    "bg-fern-deep text-white shadow-[0_4px_0_0_var(--color-fern-deeper)] hover:-translate-y-0.5 hover:shadow-[0_6px_0_0_var(--color-fern-deeper)] active:shadow-[0_2px_0_0_var(--color-fern-deeper)]",
  ink: "bg-ink text-paper hover:bg-ink-soft hover:-translate-y-0.5",
  outline: "border-2 border-ink text-ink bg-transparent hover:bg-ink hover:text-paper",
  ghost: "text-ink-muted hover:bg-cream hover:text-ink",
  // Light admin outline (Send test, Save draft, cancel-ish).
  secondary: "border-2 border-ink/15 text-ink-muted hover:bg-cream hover:text-ink",
  // Flat admin fills.
  create: "bg-fuchsia text-white hover:opacity-90",
  confirm: "bg-fern-deep text-white hover:opacity-90",
  danger: "bg-poppy text-white hover:opacity-90",
  // Quiet destructive (Delete in a danger zone): outline until hovered.
  dangerOutline: "border-2 border-poppy/40 text-poppy-deep hover:bg-poppy hover:text-white",
};

const sizes: Record<Size, string> = {
  xs: "h-8 px-3 text-xs gap-1.5",
  sm: "h-10 px-4 text-sm",
  md: "h-11 px-5 text-[0.95rem]",
  lg: "h-14 px-8 text-lg",
};

/** Classes for anything that should look like a button. `pill` = fully rounded. */
export function buttonClasses({
  variant = "primary",
  size = "md",
  pill = false,
  className = "",
}: { variant?: Variant; size?: Size; pill?: boolean; className?: string } = {}) {
  const b = pill ? base.replace("rounded-lg", "rounded-full") : base;
  return `${b} ${variants[variant]} ${sizes[size]} ${className}`.trim();
}

type ButtonProps = {
  variant?: Variant;
  size?: Size;
  pill?: boolean;
  /** Disables the button and swaps the label for `loadingLabel` while pending. */
  loading?: boolean;
  loadingLabel?: string;
};

export function Button({
  variant = "primary",
  size = "md",
  pill = false,
  loading = false,
  loadingLabel = "Working…",
  className = "",
  children,
  disabled,
  ...props
}: ButtonProps & ComponentProps<"button">) {
  return (
    <button
      // Default to a non-submitting button so controls inside a <form> (e.g. the
      // proofread helpers) don't accidentally submit it. Real submit buttons
      // pass type="submit" explicitly, which wins via the spread below.
      type="button"
      className={buttonClasses({ variant, size, pill, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? loadingLabel : children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  pill = false,
  className = "",
  ...props
}: Omit<ButtonProps, "loading" | "loadingLabel"> & ComponentProps<typeof Link>) {
  return <Link className={buttonClasses({ variant, size, pill, className })} {...props} />;
}
