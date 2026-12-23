import QRCode from "react-qr-code";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import InviteActions from "@/components/room/InviteActions";
import { inviteUrl } from "@/lib/useInvite";

interface ShareDialogProps {
  code: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Everything a friend needs to get in: the QR code, the room code and the link. */
export default function ShareDialog({ code, open, onOpenChange }: ShareDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs text-center">
        <DialogHeader className="border-b-2 border-black pb-3">
          <DialogTitle className="text-lg sm:text-lg">Scan to join the interrogation</DialogTitle>
          <DialogDescription className="text-xs font-bold">
            Or read the code out loud. Quietly.
          </DialogDescription>
        </DialogHeader>
        <div className="mx-auto w-full max-w-52 rounded-base border-2 border-black bg-white p-4 shadow-brutal-sm">
          <QRCode value={inviteUrl(code)} title={`QR code for room ${code}`} className="h-auto w-full" />
        </div>
        <p className="font-mono text-3xl font-black tracking-widest text-ink">{code}</p>
        <InviteActions code={code} />
        <p className="select-all break-all font-mono text-xs font-bold text-ink-muted">{inviteUrl(code)}</p>
      </DialogContent>
    </Dialog>
  );
}
