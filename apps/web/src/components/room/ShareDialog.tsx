import QRCode from "react-qr-code";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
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
      <DialogContent
        className="max-w-xs text-center"
        header={
          <DialogHeader
            title="Scan to join the interrogation"
            description="Or read the code out loud. Quietly."
            descriptionClassName="type-quip"
          />
        }
      >
        {/* Solid, never glass: cameras may fail to read it otherwise. */}
        <div className="mx-auto w-full max-w-52 rounded-base border-thin border-ink bg-paper p-4 shadow-brutal-sm">
          <QRCode value={inviteUrl(code)} title={`QR code for room ${code}`} className="h-auto w-full" />
        </div>
        <p className="type-code text-display tracking-code">{code}</p>
        <InviteActions code={code} />
        <p className="type-code select-all break-all text-caption text-ink-muted">{inviteUrl(code)}</p>
      </DialogContent>
    </Dialog>
  );
}
