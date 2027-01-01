import NoticeCard from "@/components/common/NoticeCard";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2 } from "lucide-react";

interface RejoinScreenProps {
  code: string;
  hostNotReady: boolean;
  onBack: () => void;
}

export default function RejoinScreen({ code, hostNotReady, onBack }: RejoinScreenProps) {
  return (
    <NoticeCard
      icon={<Loader2 aria-hidden="true" className="size-8 animate-spin" />}
      title={<span role="status">{hostNotReady ? "The host is still setting up" : "Getting you back in..."}</span>}
      text={<span className="type-code">ROOM: {code}</span>}
    >
      <Button type="button" variant="outline" onClick={onBack}>
        <ArrowLeft className="size-4" />
        <span>Back to Menu</span>
      </Button>
    </NoticeCard>
  );
}
