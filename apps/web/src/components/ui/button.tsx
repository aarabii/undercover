import * as React from "react";
import { cn, cva, type VariantProps } from "@/lib/utils";

const buttonVariants = cva(
  [
    "relative inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-base border-ink font-bold no-underline select-none",
    "transition active:translate-x-px active:translate-y-px active:shadow-none",
    // Keeps the touch area at 48x48 even when the button looks smaller
    "after:absolute after:top-1/2 after:left-1/2 after:size-full after:min-h-12 after:min-w-12 after:-translate-1/2 after:content-['']",
    "disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none",
    "aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-disabled:shadow-none",
  ],
  {
    variants: {
      size: {
        lg: "h-14 border-thick px-6 text-body font-black shadow-brutal",
        default: "h-12 border-thick px-4 text-body shadow-brutal",
        sm: "h-10 border-thin px-4 text-caption shadow-brutal-sm",
        compact: "h-8 border-thin px-2 text-caption shadow-brutal-sm",
        icon: "size-12 border-thick shadow-brutal-sm",
        "icon-sm": "size-8 border-thin shadow-brutal-sm",
      },
      // After size, so that a variant can drop the shadow
      variant: {
        /** The one main action on a screen. */
        primary: "bg-amber-base text-ink hover:bg-amber-tint",
        /** Everything else that moves things forward. */
        secondary: "bg-sky-base text-ink hover:bg-sky-tint",
        outline: "bg-paper text-ink hover:bg-canvas-fade",
        /** Ends or removes something, after a question has been asked. */
        danger: "bg-danger text-on-danger hover:bg-danger/80",
        /** Leads to such a question. It darkens under the pointer as a warning. */
        quietDanger: "bg-paper text-danger hover:bg-danger hover:text-on-danger",
        ghost: "border-transparent shadow-none hover:bg-ink/10",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  }
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    /** Give the button's look to its only child, usually a link: <Button asChild><a href="/">Home</a></Button> */
    asChild?: boolean;
  };

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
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
