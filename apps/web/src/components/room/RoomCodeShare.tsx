import { useState } from "react";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import InviteActions from "@/components/room/InviteActions";
import ShareDialog from "@/components/room/ShareDialog";

export default function RoomCodeShare({ code }: { code: string }) {
  const [open, setOpen] = useState(false);

  return (
    <Panel className="flex w-full flex-col gap-4 text-center max-2xs:p-2">
      <Panel level="inset" tone="sky" className="py-2">
        <p className="type-label text-ink-muted">Dossier room code</p>
        <div data-testid="room-code" className="type-code select-all text-display tracking-code">
          {code}
        </div>
      </Panel>
      <InviteActions code={code}>
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} className="max-2xs:gap-1 max-2xs:px-1">
          <QrCode aria-hidden="true" className="size-4 shrink-0" />
          QR
          <span className="sr-only">code to scan</span>
        </Button>
      </InviteActions>
      <ShareDialog code={code} open={open} onOpenChange={setOpen} />
    </Panel>
  );
}
