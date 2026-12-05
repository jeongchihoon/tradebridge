import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-[15px] font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[var(--ease-obsidian)] active:scale-[0.98] active:duration-75 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[18px] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-[var(--metallic-edge),0_1px_2px_rgba(35,42,51,0.18)] hover:bg-primary-hover active:bg-primary-active",
        secondary: "bg-selected text-primary hover:bg-mist",
        obsidian: "bg-primary text-primary-foreground shadow-[var(--metallic-edge),0_1px_2px_rgba(35,42,51,0.18)] hover:bg-primary-hover active:bg-primary-active",
        outline: "border border-input bg-card text-foreground hover:border-silver hover:bg-porcelain",
        ghost: "text-foreground hover:bg-porcelain",
        destructive: "bg-danger text-white hover:bg-danger/90",
        link: "text-primary underline-offset-4 hover:underline px-0 h-auto active:scale-100",
      },
      size: { default: "h-10 px-4", sm: "h-9 px-3 text-sm", lg: "h-12 px-6 text-base", xl: "h-14 px-7 text-[16px] font-semibold", icon: "size-10" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Keeps the button's size, shows a spinner and blocks repeat clicks. */
  loading?: boolean;
}

export function Button({ className, variant, size, asChild, loading, children, disabled, ...props }: ButtonProps) {
  if (asChild) return <Slot.Root className={cn(buttonVariants({ variant, size }), className)} {...props}>{children}</Slot.Root>;
  return (
    <button className={cn(buttonVariants({ variant, size }), loading && "disabled:opacity-100", className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? (
        <>
          <span className="invisible inline-flex items-center gap-2" aria-hidden>{children}</span>
          <span className="absolute inset-0 flex items-center justify-center" aria-hidden><span className="size-[18px] animate-spin rounded-full border-2 border-current border-r-transparent" /></span>
        </>
      ) : children}
    </button>
  );
}
