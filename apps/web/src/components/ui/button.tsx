import * as React from "react";
import { cn, cva, type VariantProps } from "@/lib/utils";

// The ::after box keeps the touch area at 44x44 even when a caller makes the button look smaller.
const buttonVariants = cva(
  "relative after:absolute after:left-1/2 after:top-1/2 after:size-full after:min-h-11 after:min-w-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] inline-flex items-center justify-center whitespace-nowrap rounded-base border-black font-bold tracking-wide no-underline transition-colors select-none cursor-pointer focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-black disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0 aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-disabled:shadow-none",
  {
    variants: {
      variant: {
        primary: "bg-amber-base hover:bg-amber-tint text-ink",
        secondary: "bg-sky-base hover:bg-sky-tint text-ink",
        default: "bg-lime-base hover:bg-lime-tint text-ink",
        lime: "bg-lime-base hover:bg-lime-tint text-ink",
        rose: "bg-rose-base hover:bg-rose-tint text-ink",
        destructive: "bg-crimson-base hover:bg-crimson-tint text-ink",
        danger: "bg-crimson-base hover:bg-crimson-tint text-ink",
        outline: "bg-paper hover:bg-canvas-fade text-ink",
        subtleDanger: "bg-paper text-crimson-ink hover:bg-crimson-fade",
        ghost: "border-transparent shadow-none hover:bg-black/10 active:bg-black/20",
        link: "border-none shadow-none text-ink underline-offset-4 hover:underline p-0 h-auto",
      },
      size: {
        lg: "h-14 px-8 text-base font-black border-[3px] shadow-brutal active:translate-x-[3px] active:translate-y-[3px] active:shadow-none",
        default: "h-11 px-5 py-2 text-sm font-bold border-[3px] shadow-brutal active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
        sm: "h-11 px-3 text-xs font-bold border-2 shadow-brutal-sm active:translate-x-[1.5px] active:translate-y-[1.5px] active:shadow-none",
        compact: "h-9 px-3 text-xs font-bold border-2 shadow-brutal-sm active:translate-x-[1.5px] active:translate-y-[1.5px] active:shadow-none",
        icon: "size-11 border-[3px] shadow-brutal active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
        "icon-sm": "size-9 border-2 shadow-brutal-sm active:translate-x-[1.5px] active:translate-y-[1.5px] active:shadow-none",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    /** Give the button's look to its only child, usually a link: <Button asChild><a href="/">Home</a></Button> */
    asChild?: boolean;
  };

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, children, ...props }, ref) => {
    const classes = buttonVariants({ variant, size, className });

    if (asChild) {
      const child = React.Children.only(children) as React.ReactElement<Record<string, unknown>>;
      return React.cloneElement(child, {
        ...props,
        ...child.props,
        className: cn(classes, child.props.className as string | undefined),
        ref,
      });
    }

    return (
      <button className={classes} ref={ref} {...props}>
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
