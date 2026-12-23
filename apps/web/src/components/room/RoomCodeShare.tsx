import { useState } from "react";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import InviteActions from "@/components/room/InviteActions";
import ShareDialog from "@/components/room/ShareDialog";

interface RoomCodeShareProps {
  code: string;
  variant?: "full" | "compact";
}

export default function RoomCodeShare({ code, variant = "full" }: RoomCodeShareProps) {
  const [open, setOpen] = useState(false);
  const dialog = <ShareDialog code={code} open={open} onOpenChange={setOpen} />;

  if (variant === "compact") {
    return (
      <>
        <Button type="button" size="compact" onClick={() => setOpen(true)} className="gap-1.5 font-mono">
          {code}
          <QrCode aria-hidden="true" className="size-4 shrink-0" />
          <span className="sr-only">, invite friends</span>
        </Button>
        {dialog}
      </>
    );
  }

  return (
    <div className="w-full space-y-3 rounded-base border-[3px] border-black bg-paper p-3 text-center shadow-brutal sm:p-4">
      <div className="rounded-tight border-2 border-black bg-amber-fade px-3 py-2">
        <p className="font-mono text-xs font-black uppercase tracking-widest text-ink-muted">Dossier room code</p>
        <div data-testid="room-code" className="select-all font-mono text-3xl font-black tracking-widest text-ink sm:text-4xl">
          {code}
        </div>
      </div>
      <InviteActions code={code}>
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} className="gap-1.5 max-[359px]:gap-1 max-[359px]:px-1.5">
          <QrCode aria-hidden="true" className="size-4 shrink-0" />
          QR
          <span className="sr-only">code to scan</span>
        </Button>
      </InviteActions>
      {dialog}
    </div>
  );
}
