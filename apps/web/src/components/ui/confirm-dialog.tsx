import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button, type ButtonProps } from "@/components/ui/button";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** One sentence saying what will happen to whom. */
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  confirmVariant?: ButtonProps["variant"];
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmVariant = "destructive",
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent role="alertdialog" hideClose className="max-w-sm">
        <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
        <DialogDescription className="wrap-anywhere">{description}</DialogDescription>
        <div className="flex flex-col gap-3 pt-2 sm:flex-row-reverse">
          {/* Cancel comes first in the DOM and holds focus, so Enter never destroys anything by accident. */}
          <Button
            type="button"
            variant="outline"
            data-autofocus
            onClick={() => onOpenChange(false)}
            className="h-auto min-h-11 w-full whitespace-normal sm:order-2"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={confirmVariant}
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
            className="h-auto min-h-11 w-full whitespace-normal sm:order-1"
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
