import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogPortal = DialogPrimitive.Portal;
export const DialogClose = DialogPrimitive.Close;

/** Dims and blurs the page behind a dialog. */
export function DialogOverlay() {
  return (
    <DialogPrimitive.Overlay className="fixed inset-0 z-dialog bg-scrim backdrop-blur-panel data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
  );
}

export function DialogCloseButton({ label = "Close", className }: { label?: string; className?: string }) {
  return (
    <DialogClose asChild>
      <Button type="button" variant="outline" size="icon-sm" className={cn("shrink-0", className)}>
        <X aria-hidden="true" className="size-4" />
        <span className="sr-only">{label}</span>
      </Button>
    </DialogClose>
  );
}

type ContentProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>;

/** Focus for any Radix dialog content: start somewhere harmless, and go back to the opener. */
export function useDialogFocus(
  onOpenAutoFocus?: ContentProps["onOpenAutoFocus"],
  onCloseAutoFocus?: ContentProps["onCloseAutoFocus"]
): Pick<ContentProps, "onOpenAutoFocus" | "onCloseAutoFocus"> {
  const returnFocusTo = React.useRef<Element | null>(null);

  return {
    onOpenAutoFocus: (event) => {
      returnFocusTo.current = document.activeElement;
      onOpenAutoFocus?.(event);
      if (event.defaultPrevented) return;
      // Not the first control: in a long dialog that is at the bottom and would scroll past the text.
      event.preventDefault();
      const content = event.currentTarget as HTMLElement;
      // The part that scrolls, so the arrow keys work straight away.
      const start = content.querySelector<HTMLElement>("[data-autofocus]") ?? content.querySelector<HTMLElement>("[data-scroll-body]");
      (start ?? content).focus();
    },
    onCloseAutoFocus: (event) => {
      onCloseAutoFocus?.(event);
      // Radix only returns focus to a DialogTrigger, and most of our dialogs are opened by state.
      const opener = returnFocusTo.current;
      if (event.defaultPrevented || !(opener instanceof HTMLElement) || opener === document.body) return;
      event.preventDefault();
      if (opener.isConnected) return opener.focus();
      // The dialog did away with its own opener, like the last join request.
      const heading = document.querySelector<HTMLElement>("main h1");
      if (heading) heading.tabIndex = -1;
      heading?.focus({ preventScroll: true });
    },
  };
}

interface DialogContentProps extends ContentProps {
  /** A <DialogHeader>. It stays put while the rest scrolls. */
  header?: React.ReactNode;
  hideClose?: boolean;
}

export function DialogContent({
  className,
  header,
  children,
  hideClose = false,
  onOpenAutoFocus,
  onCloseAutoFocus,
  ...props
}: DialogContentProps) {
  const focus = useDialogFocus(onOpenAutoFocus, onCloseAutoFocus);

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        className={cn(
          "glass-overlay fixed top-1/2 left-1/2 z-dialog flex w-[calc(100%-2rem)] max-w-lg -translate-1/2 flex-col gap-4 p-4 text-ink outline-none sm:p-6",
          // Notices that arrive while it is open push in from the top, so it gives way by their height
          "max-h-[calc(100dvh-2rem-2*var(--notice-height))]",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          className
        )}
        {...focus}
        {...props}
      >
        {header}
        {/* Scrolls inside the frame so the close button stays put; the margin leaves room for focus rings. */}
        <div
          data-scroll-body
          tabIndex={-1}
          className="-m-2 grid min-h-0 grid-cols-[minmax(0,1fr)] content-start gap-4 overflow-y-auto overscroll-contain p-2 outline-none"
        >
          {children}
        </div>
        {!hideClose && <DialogCloseButton className="absolute top-4 right-4 z-above sm:top-6 sm:right-6" />}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

interface DialogHeaderProps {
  title: React.ReactNode;
  /** Say what the dialog is for. A joke goes in with type-quip. */
  description: React.ReactNode;
  descriptionClassName?: string;
  /** For browser tests. */
  titleTestId?: string;
}

/** Goes in DialogContent's `header`. */
export function DialogHeader({ title, description, descriptionClassName, titleTestId }: DialogHeaderProps) {
  return (
    <div className="shrink-0 border-b-thin border-ink pr-10 pb-4 text-left">
      <DialogTitle data-testid={titleTestId}>{title}</DialogTitle>
      <DialogDescription className={descriptionClassName}>{description}</DialogDescription>
    </div>
  );
}

export function DialogTitle({ className, ...props }: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn("type-title", className)} {...props} />;
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn("type-hint", className)} {...props} />;
}
