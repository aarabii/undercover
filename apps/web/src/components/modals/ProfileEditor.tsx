import { useState } from "react";
import type { AvatarConfig } from "@game/types";
import { useGameStore } from "@/stores/gameStore";
import AvatarTile from "@/components/common/AvatarTile";
import AvatarPickerModal from "@/components/modals/AvatarPickerModal";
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

  const handleRandomizeName = () => {
    const randomName = getRandomNickname();
    onNameChange(randomName);
  };

  const handleSaveAvatar = (newAvatar: AvatarConfig) => {
    if (onAvatarChange) {
      onAvatarChange(newAvatar);
    } else {
      setProfile({ ...profile, avatar: newAvatar });
    }
  };

  return (
    <div className={`flex flex-col items-center gap-3 text-left min-[360px]:flex-row min-[360px]:items-start ${className}`}>
      {/* No name or tag under it: the field beside it already says who this is. */}
      <AvatarTile
        avatar={activeAvatar}
        name=""
        canEdit
        actionLabel="change avatar"
        onClick={() => setPickerOpen(true)}
        className="w-20 min-w-20 shrink-0"
      />

      <div className="w-full min-w-0 space-y-1.5">
        <div className="flex justify-between items-center text-xs font-black uppercase tracking-wider text-ink font-mono">
          <label htmlFor="player-name-input">Codename</label>
          <span className="font-mono font-bold text-ink-muted">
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
            className="font-bold text-base h-12 pr-14 bg-paper text-ink"
          />
          <button
            type="button"
            onClick={handleRandomizeName}
            className="absolute right-0.5 flex size-11 items-center justify-center rounded-base border-2 border-black bg-amber-base hover:bg-amber-tint active:translate-x-0.5 active:translate-y-0.5 shadow-[1px_1px_0px_#000] cursor-pointer transition-all text-ink focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-black"
            title="Roll a random codename"
            aria-label="Roll a random codename"
          >
            <Dices aria-hidden="true" className="size-5 text-ink" />
          </button>
        </div>
        <p
          id="player-name-help"
          className={`text-xs font-medium ${missing ? "text-crimson-ink font-bold" : "text-ink-muted"}`}
        >
          {missing ? "Enter a codename to continue." : "The name people shout when they accuse you."}
        </p>
      </div>

      {/* Avatar Picker Modal */}
      <AvatarPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        currentAvatar={activeAvatar}
        onSave={handleSaveAvatar}
      />
    </div>
  );
}
