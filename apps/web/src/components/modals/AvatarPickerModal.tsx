import { useEffect, useMemo, useState } from "react";
import type { AvatarConfig } from "@game/types";
import { ALLOWED_AVATAR_STYLES, generateRandomSeed } from "@/lib/avatar";
import { useAvatarDataUri } from "@/components/common/useAvatarDataUri";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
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

  const handleRandomize = () => {
    setSeed(generateRandomSeed());
  };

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
      <DialogContent className="max-w-md">
        <DialogHeader className="border-b-2 border-black pb-3">
          <DialogTitle className="font-heading font-black text-xl text-ink">
            Pick Your Disguise
          </DialogTitle>
          <DialogDescription className="text-xs font-bold text-ink-muted">
            Choose a disguise style and re-roll until you look reasonably innocent.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-6 py-4">
          {/* Avatar Preview */}
          <div className="relative group">
            <div className="size-28 rounded-full border-[3px] border-black bg-canvas p-2 shadow-brutal flex items-center justify-center overflow-hidden">
              <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                <img
                  src={previewUri}
                  alt="Avatar preview"
                  className="w-full h-full object-contain pointer-events-none select-none"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleRandomize}
              className="absolute -bottom-2 -right-2 flex size-11 items-center justify-center rounded-full border-2 border-black bg-amber-base hover:bg-amber-tint active:translate-x-0.5 active:translate-y-0.5 shadow-[2px_2px_0px_#000] cursor-pointer transition-all text-ink focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-black"
              title="Reroll disguise"
              aria-label="Reroll disguise"
            >
              <Dices aria-hidden="true" className="size-5 text-ink" />
            </button>
          </div>

          <div className="w-full space-y-2">
            <span aria-hidden="true" className="block text-xs font-black uppercase tracking-wider text-ink font-mono">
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

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={handleSave}
            className="w-full"
          >
            <Check className="mr-2 size-5" /> Lock In Look
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
