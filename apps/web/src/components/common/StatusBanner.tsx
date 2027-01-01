import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "info" | "success" | "warning" | "danger";

interface StatusBannerProps {
  variant?: Variant;
  children: ReactNode;
  /** A button on the right. */
  action?: ReactNode;
}

// Each has its own icon, so none of them relies on colour alone
const LOOKS: Record<Variant, { className: string; Icon: typeof Info }> = {
  info: { className: "bg-sky-fade", Icon: Info },
  success: { className: "bg-sky-tint", Icon: CheckCircle2 },
  warning: { className: "bg-amber-fade", Icon: AlertTriangle },
  danger: { className: "bg-danger text-on-danger", Icon: XCircle },
};

/** A message about what just happened, next to the thing it is about. */
export default function StatusBanner({ variant = "info", children, action }: StatusBannerProps) {
  const { className, Icon } = LOOKS[variant];

  return (
    <div
      role="status"
      className={cn("flex items-center gap-2 rounded-base border-thin border-ink p-2 text-left text-caption font-bold", className)}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <div className="min-w-0 flex-1 wrap-anywhere">{children}</div>
      {action}
    </div>
  );
}
