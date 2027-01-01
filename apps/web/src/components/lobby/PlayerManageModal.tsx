import { useState } from "react";
import type { PlayerPublicView } from "@game/types";
import { connection } from "@/lib/connection";
import AvatarTile from "@/components/common/AvatarTile";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Crown, UserMinus } from "lucide-react";

interface PlayerManageModalProps {
  player: PlayerPublicView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function PlayerManageModal({
  player,
  open,
  onOpenChange,
}: PlayerManageModalProps) {
  const [confirmingKick, setConfirmingKick] = useState(false);

  if (!player) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-md"
        header={
          <DialogHeader
            title={<span className="block wrap-anywhere">Suspect Actions: {player.name}</span>}
            description="Decide what to do with this suspect."
            descriptionClassName="type-quip"
          />
        }
      >
        <div className="flex justify-center">
          <AvatarTile avatar={player.avatar} name={player.name} size="lg" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              connection.hostTransfer(player.id);
              onOpenChange(false);
            }}
          >
            <Crown className="size-4 shrink-0" />
            <span>Pass the Crown</span>
          </Button>

          <Button type="button" variant="quietDanger" onClick={() => setConfirmingKick(true)}>
            <UserMinus className="size-4 shrink-0" />
            <span>Kick From Room</span>
          </Button>
        </div>

        <ConfirmDialog
          open={confirmingKick}
          onOpenChange={setConfirmingKick}
          title={`Kick ${player.name}?`}
          description={`${player.name} is removed from the room right away and can't come back.`}
          cancelLabel="Keep them"
          confirmLabel="Kick"
          onConfirm={() => {
            connection.hostKick(player.id);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
