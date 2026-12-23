import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { GiCancel } from "react-icons/gi";
import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/60 backdrop-blur-xs data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

type ContentProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>;

/** Focus for any Radix dialog content: start somewhere harmless, and go back to the opener. */
function useDialogFocus(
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

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { hideClose?: boolean }
>(({ className, children, hideClose = false, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) => {
  const focus = useDialogFocus(onOpenAutoFocus, onCloseAutoFocus);

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          "fixed left-[50%] top-[50%] z-50 flex max-h-[calc(100dvh-2rem-2*var(--notice-height,0px))] w-[calc(100%-2rem)] max-w-lg translate-x-[-50%] translate-y-[-50%] flex-col rounded-base border-[3px] border-black bg-paper p-6 shadow-[6px_6px_0px_0px_#000000] focus:outline-none duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]",
          className
        )}
        {...focus}
        {...props}
      >
        {/* Scrolls inside the frame so the close button stays put; the margin leaves room for focus rings. */}
        <div
          data-scroll-body
          tabIndex={-1}
          className="-m-1.5 grid min-h-0 grid-cols-[minmax(0,1fr)] content-start gap-4 overflow-y-auto bg-inherit overscroll-contain p-1.5 focus:outline-none"
        >
          {children}
        </div>
        {!hideClose && (
          <DialogPrimitive.Close className="absolute right-3 top-3 z-10 flex size-11 items-center justify-center rounded-base border-2 border-black bg-paper text-ink shadow-brutal-sm transition-colors hover:bg-black hover:text-white focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-black active:translate-x-[1px] active:translate-y-[1px] cursor-pointer">
            <GiCancel aria-hidden="true" className="size-5" />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
});
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      // Stays put while the body scrolls, so text never slides under the close button.
      "sticky -top-1.5 z-[1] -mt-1.5 bg-inherit pt-1.5 pb-1 flex flex-col space-y-1.5 px-10 text-center sm:pl-0 sm:text-left [&.text-left]:pl-0",
      className
    )}
    {...props}
  />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2 gap-2 pt-2",
      className
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-xl sm:text-2xl font-black tracking-tight text-ink font-heading",
      className
    )}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm font-medium text-ink-muted", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  useDialogFocus,
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
