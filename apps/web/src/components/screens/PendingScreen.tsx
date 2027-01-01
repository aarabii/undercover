import { useGameStore } from "@/stores/gameStore";
import { connection } from "@/lib/connection";
import AvatarTile from "@/components/common/AvatarTile";
import NoticeCard from "@/components/common/NoticeCard";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Loader2, X } from "lucide-react";

export default function PendingScreen() {
  const { profile, roomView } = useGameStore();

  return (
    <NoticeCard
      icon={<AvatarTile avatar={profile.avatar} name={profile.name} size="lg" />}
      title="Waiting for the host..."
      text="You knocked on the door. Now we wait to see if the host trusts you."
    >
      <Panel level="inset" className="flex items-center justify-center gap-2 py-2">
        <Loader2 className="size-4 animate-spin" />
        <span className="type-code">ROOM: {roomView?.code || "------"}</span>
      </Panel>

      <Button type="button" variant="quietDanger" onClick={() => connection.leave()}>
        <X className="size-4" />
        <span>Cancel Join Request</span>
      </Button>
    </NoticeCard>
  );
}
