import React from "react";
import { motion, HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/utils";

export const GlassCard = React.forwardRef<HTMLDivElement, HTMLMotionProps<"div">>(
  ({ className, ...props }, ref) => {
    return (
      <motion.div
        ref={ref}
        className={cn(
          "bg-card/60 backdrop-blur-xl border border-white/10 rounded-2xl shadow-xl overflow-hidden",
          className
        )}
        {...props}
      />
    );
  }
);
GlassCard.displayName = "GlassCard";

interface NeonButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  isLoading?: boolean;
}

export const NeonButton = React.forwardRef<HTMLButtonElement, NeonButtonProps>(
  ({ className, variant = "primary", isLoading, children, disabled, ...props }, ref) => {
    const variants = {
      primary: "bg-primary text-primary-foreground hover:bg-primary/90 glow-cyan border border-primary/50",
      secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/90 glow-purple border border-secondary/50",
      danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90 border border-destructive/50",
      ghost: "bg-transparent hover:bg-white/5 text-foreground border border-transparent",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          "relative px-6 py-3 rounded-xl font-display font-semibold tracking-wide transition-all duration-300 flex items-center justify-center gap-2",
          "disabled:opacity-50 disabled:cursor-not-allowed hover:-translate-y-0.5 active:translate-y-0",
          variants[variant],
          className
        )}
        {...props}
      >
        {isLoading && (
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
        )}
        {children}
      </button>
    );
  }
);
NeonButton.displayName = "NeonButton";

export const NeonInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { icon?: React.ReactNode }>(
  ({ className, icon, ...props }, ref) => {
    return (
      <div className="relative w-full">
        {icon && (
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground">
            {icon}
          </div>
        )}
        <input
          ref={ref}
          className={cn(
            "w-full bg-input/50 border border-border rounded-xl px-4 py-3 text-foreground placeholder:text-muted-foreground",
            "focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-300",
            icon && "pl-11",
            className
          )}
          {...props}
        />
      </div>
    );
  }
);
NeonInput.displayName = "NeonInput";

export const Badge = ({ children, variant = "neutral" }: { children: React.ReactNode, variant?: "success" | "danger" | "warning" | "neutral" }) => {
  const variants = {
    success: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    danger: "bg-rose-500/10 text-rose-400 border-rose-500/20",
    warning: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    neutral: "bg-white/5 text-slate-300 border-white/10",
  };
  
  return (
    <span className={cn("px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center w-fit", variants[variant])}>
      {children}
    </span>
  );
};

/**
 * MoneyDisplay — renders a UGX currency amount and automatically scales
 * the font size down so the full figure is always visible, even for millions.
 *
 * Length thresholds (formatCurrency produces "UGX X,XXX,XXX"):
 *   ≤ 12 chars  → text-3xl  (up to UGX 999,999)
 *   ≤ 14 chars  → text-2xl  (up to UGX 9,999,999)
 *   ≤ 16 chars  → text-xl   (up to UGX 999,999,999)
 *   > 16 chars  → text-lg   (billions+)
 */
export const MoneyDisplay = ({
  amount,
  className,
}: {
  amount: number;
  className?: string;
}) => {
  const formatted = formatCurrency(amount);
  const len = formatted.length;
  const sizeClass =
    len <= 12 ? "text-3xl" :
    len <= 14 ? "text-2xl" :
    len <= 16 ? "text-xl"  :
                "text-lg";

  return (
    <span
      className={cn(
        "font-display font-black leading-tight break-all block w-full",
        sizeClass,
        className
      )}
    >
      {formatted}
    </span>
  );
};
