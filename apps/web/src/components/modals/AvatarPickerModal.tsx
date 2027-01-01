import { useEffect, useMemo, useState } from "react";
import type { AvatarConfig } from "@game/types";
import { ALLOWED_AVATAR_STYLES, generateRandomSeed } from "@/lib/avatar";
import { useAvatarDataUri } from "@/components/common/useAvatarDataUri";
import {
  Dialog,
  DialogContent,
  DialogHeader,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Dices, Check } from "lucide-react";

interface AvatarPickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentAvatar: AvatarConfig;
  onSave: (avatar: AvatarConfig) => void;
}

export default function AvatarPickerModal({
  open,
  onOpenChange,
  currentAvatar,
  onSave,
}: AvatarPickerModalProps) {
  const [style, setStyle] = useState(currentAvatar.style || "lorelei");
  const [seed, setSeed] = useState(currentAvatar.seed || "agent");

  const preview = useMemo(
    () => ({ style, seed, options: currentAvatar.options }),
    [style, seed, currentAvatar.options]
  );
  const previewUri = useAvatarDataUri(preview);

  // The modal stays mounted while closed, so start each opening from what is saved
  useEffect(() => {
    if (!open) return;
    setStyle(currentAvatar.style || "lorelei");
    setSeed(currentAvatar.seed || "agent");
  }, [open]);

  const handleSave = () => {
    onSave({
      style,
      seed,
      options: currentAvatar.options,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-md"
        header={
          <DialogHeader
            title="Pick Your Disguise"
            description="Choose a disguise style and re-roll until you look reasonably innocent."
          />
        }
      >
        <div className="flex flex-col items-center gap-6 py-2">
          <div className="relative">
            <div className="size-28 overflow-hidden rounded-full border-thick border-ink bg-amber-fade p-2 shadow-brutal">
              <img
                src={previewUri}
                alt="Avatar preview"
                className="pointer-events-none size-full rounded-full object-contain select-none"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={() => setSeed(generateRandomSeed())}
              className="absolute -right-2 -bottom-2 rounded-full"
              title="Reroll disguise"
              aria-label="Reroll disguise"
            >
              <Dices aria-hidden="true" className="size-6" />
            </Button>
          </div>

          <div className="w-full space-y-2">
            <span aria-hidden="true" className="type-label block">
              Disguise Style
            </span>
            <SegmentedControl
              label="Disguise style"
              value={style}
              onChange={setStyle}
              options={ALLOWED_AVATAR_STYLES.map((s) => ({ value: s.id, label: s.label }))}
            />
          </div>
        </div>

        <Button type="button" size="lg" onClick={handleSave} className="w-full">
          <Check aria-hidden="true" className="size-6" /> Lock In Look
        </Button>
      </DialogContent>
    </Dialog>
  );
}
