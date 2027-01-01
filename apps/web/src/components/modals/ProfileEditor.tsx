import { useState } from "react";
import type { AvatarConfig } from "@game/types";
import { useGameStore } from "@/stores/gameStore";
import AvatarTile from "@/components/common/AvatarTile";
import AvatarPickerModal from "@/components/modals/AvatarPickerModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dices } from "lucide-react";
import { getRandomNickname } from "@/lib/nickname";

interface ProfileEditorProps {
  name: string;
  onNameChange: (name: string) => void;
  avatar?: AvatarConfig;
  onAvatarChange?: (avatar: AvatarConfig) => void;
  className?: string;
}

export default function ProfileEditor({
  name,
  onNameChange,
  avatar,
  onAvatarChange,
  className = "",
}: ProfileEditorProps) {
  const { profile, setProfile } = useGameStore();
  const [pickerOpen, setPickerOpen] = useState(false);

  const activeAvatar = avatar || profile.avatar;
  const missing = !name.trim();

  const handleSaveAvatar = (newAvatar: AvatarConfig) => {
    if (onAvatarChange) {
      onAvatarChange(newAvatar);
    } else {
      setProfile({ ...profile, avatar: newAvatar });
    }
  };

  return (
    <div className={`flex flex-col items-center gap-2 text-left 2xs:flex-row 2xs:items-start ${className}`}>
      {/* No name or tag under it: the field beside it already says who this is. */}
      <AvatarTile
        avatar={activeAvatar}
        name={name}
        hideName
        canEdit
        actionLabel="change avatar"
        onClick={() => setPickerOpen(true)}
        className="w-20 min-w-20 shrink-0"
      />

      <div className="w-full min-w-0 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="player-name-input" className="type-label">
            Codename
          </label>
          <span className="type-code text-caption text-ink-muted">
            {name.length}/16
          </span>
        </div>
        <div className="relative flex items-center">
          <Input
            id="player-name-input"
            type="text"
            value={name}
            maxLength={16}
            aria-invalid={missing || undefined}
            aria-describedby="player-name-help"
            autoComplete="off"
            // Typing replaces the random name. After the tap, which would clear the selection.
            onFocus={(e) => {
              const field = e.currentTarget;
              requestAnimationFrame(() => {
                // Selecting also focuses, so not if they have already moved on
                if (document.activeElement === field) field.select();
              });
            }}
            onChange={(e) => {
              const nextName = e.target.value.slice(0, 16);
              onNameChange(nextName);
            }}
            placeholder="Enter a codename"
            className="pr-14"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => onNameChange(getRandomNickname())}
            className="absolute right-0"
            title="Roll a random codename"
            aria-label="Roll a random codename"
          >
            <Dices aria-hidden="true" className="size-6" />
          </Button>
        </div>
        <p
          id="player-name-help"
          className={missing ? "text-caption font-bold text-danger" : "type-hint"}
        >
          {missing ? "Enter a codename to continue." : "The name people shout when they accuse you."}
        </p>
      </div>

      <AvatarPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        currentAvatar={activeAvatar}
        onSave={handleSaveAvatar}
      />
    </div>
  );
}
