import { useState, useEffect } from "react";
import { useGameStore } from "@/stores/gameStore";
import { connection } from "@/lib/connection";
import ProfileEditor from "@/components/modals/ProfileEditor";
import { Dialog, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";

interface SelfEditModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function SelfEditModal({
  open,
  onOpenChange,
}: SelfEditModalProps) {
  const { profile, setProfile } = useGameStore();
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState(profile.avatar);

  // Re-sync with store when modal is opened
  useEffect(() => {
    if (open) {
      setName(profile.name);
      setAvatar(profile.avatar);
    }
  }, [open, profile]);

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const updated = { ...profile, name: trimmed, avatar };
    setProfile(updated);
    connection.updateProfile({ name: trimmed, avatar });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-md"
        header={
          <DialogHeader
            title="Change Your Disguise"
            description="Switch your alias or face before anyone gets suspicious."
            descriptionClassName="type-quip"
          />
        }
      >
        <ProfileEditor name={name} onNameChange={setName} avatar={avatar} onAvatarChange={setAvatar} />

        <Button type="button" size="lg" onClick={handleSave} disabled={!name.trim()}>
          <Check className="size-6" />
          <span>Apply Changes</span>
        </Button>
      </DialogContent>
    </Dialog>
  );
}
