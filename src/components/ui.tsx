import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import type { Priority, Status } from "@/lib/domain/schemas";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ───────── Button ─────────
type Variant = "primary" | "secondary" | "ghost" | "danger";
const V: Record<Variant, string> = {
  primary: "bg-forest text-white hover:bg-forest-2 shadow-sm",
  secondary: "bg-surface text-ink border border-line hover:bg-sand",
  ghost: "text-ink-2 hover:bg-sand",
  danger: "bg-[var(--st-urgent)] text-white hover:opacity-90",
};
const S = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-[0.95rem]" };

export function Button({ variant = "primary", size = "md", className, ...p }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof S }) {
  return <button {...p} className={cx("inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:pointer-events-none disabled:opacity-50", V[variant], S[size], className)} />;
}

export function ButtonLink({ variant = "primary", size = "md", className, ...p }:
  ComponentProps<typeof Link> & { variant?: Variant; size?: keyof typeof S }) {
  return <Link {...p} className={cx("inline-flex items-center justify-center gap-2 rounded-full font-semibold transition", V[variant], S[size], className)} />;
}

// ───────── Status + priority ─────────
export const STATUS_LABEL: Record<Status, string> = {
  new: "New", queued: "Received", assigned: "Assigned", in_progress: "In progress", on_hold: "On hold",
  completed: "Done", cancelled: "Cancelled", escalated: "Escalated",
};
const STATUS_TONE: Record<Status, string> = {
  new: "new", queued: "new", assigned: "work", in_progress: "work", on_hold: "hold",
  completed: "done", cancelled: "hold", escalated: "urgent",
};

export function StatusBadge({ status, guest }: { status: Status; guest?: boolean }) {
  const t = STATUS_TONE[status];
  const label = guest && status === "queued" ? "Received" : STATUS_LABEL[status];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
          style={{ color: `var(--st-${t})`, background: `var(--st-${t}-bg)` }}>
      <span className={cx("h-1.5 w-1.5 rounded-full bg-current", (status === "in_progress" || status === "escalated") && "live-dot")} />
      {label}
    </span>
  );
}

const PRI_TONE: Record<Priority, string> = { urgent: "urgent", high: "new", normal: "hold", low: "hold" };
export function PriorityBadge({ priority }: { priority: Priority }) {
  if (priority === "normal" || priority === "low") {
    return <span className="text-xs font-medium capitalize text-muted">{priority}</span>;
  }
  const t = PRI_TONE[priority];
  return (
    <span className="inline-flex items-center rounded-md px-2 py-0.5 text-[0.7rem] font-bold tracking-wide uppercase"
          style={{ color: `var(--st-${t})`, background: `var(--st-${t}-bg)` }}>{priority}</span>
  );
}

// ───────── Layout bits ─────────
export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div {...p} className={cx("card", className)} />;
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cx("inline-flex items-baseline gap-0.5 font-display text-2xl leading-none", light ? "text-white" : "text-forest", className)}>
      Stay<span className={cx("font-sans text-[0.8em] font-bold tracking-tight", light ? "text-[#d9c39a]" : "text-brass-ink")}>IQ</span>
    </span>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const i = name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  return <span aria-hidden className={cx("grid h-9 w-9 shrink-0 place-items-center rounded-full bg-forest-tint text-xs font-bold text-forest", className)}>{i}</span>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-[var(--radius)] border border-dashed border-line px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Loading() {
  return <div className="grid min-h-[50dvh] place-items-center text-sm text-muted">Loading…</div>;
}

export { cx };
