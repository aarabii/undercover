import { useGameStore } from "@/stores/gameStore";
import IconTile from "@/components/common/IconTile";
import NoticeCard from "@/components/common/NoticeCard";
import { Button } from "@/components/ui/button";
import { AlertTriangle, UserX, CopyX, DoorClosed } from "lucide-react";

const NOTICES = {
  declined: {
    title: "Access Denied",
    text: "The host looked at your alias and said 'absolutely not.'",
    Icon: UserX,
    fill: "bg-danger text-on-danger",
  },
  kicked: {
    title: "Kicked from the Room",
    text: "The host threw you out. Whatever you said, they took it personally.",
    Icon: UserX,
    fill: "bg-danger text-on-danger",
  },
  replaced: {
    title: "Replaced by Your Evil Twin",
    text: "You opened this game somewhere else. You cannot interrogate yourself from two windows.",
    Icon: CopyX,
    fill: "bg-sky-base",
  },
  closed: {
    title: "Room Dissolved",
    text: "The host bailed. Case closed.",
    Icon: DoorClosed,
    fill: "bg-canvas-fade",
  },
  dropped: {
    title: "Connection Dropped",
    text: "You vanished from the room. Either Wi-Fi gave up or your phone did.",
    Icon: AlertTriangle,
    fill: "bg-amber-base",
  },
};

interface StatusNoticeScreenProps {
  onHome: () => void;
}

export default function StatusNoticeScreen({ onHome }: StatusNoticeScreenProps) {
  const { declined, kicked, replaced, roomClosed, roomView, resetGame } = useGameStore();

  const handleReturn = () => {
    resetGame();
    onHome();
  };

  // Loads the page again, which takes the seat back from the other window.
  const roomCode = roomView?.code;
  const canPlayHere = replaced && Boolean(roomCode);

  // Checked in this order: the first that applies wins.
  const kind = declined ? "declined" : kicked ? "kicked" : replaced ? "replaced" : roomClosed ? "closed" : "dropped";
  const { title, text, Icon, fill } = NOTICES[kind];

  return (
    <NoticeCard
      icon={
        <IconTile size="lg" fill={fill}>
          <Icon className="size-8" />
        </IconTile>
      }
      title={title}
      text={text}
    >
      {canPlayHere && (
        <Button asChild size="lg" className="w-full">
          <a href={`/r/${roomCode}`}>Play Here Instead</a>
        </Button>
      )}
      <Button type="button" size="lg" variant={canPlayHere ? "outline" : "primary"} onClick={handleReturn} className="w-full">
        Back to the Main Menu
      </Button>
    </NoticeCard>
  );
}
