import { GiEntryDoor, GiPadlock } from "react-icons/gi";
import { Button } from "@/components/ui/button";

export default function LandingActions() {
  return (
    <div className="mx-auto grid w-full max-w-lg grid-cols-1 gap-4 sm:grid-cols-2">
      <Button asChild size="lg" className="w-full">
        <a href="/play?action=create">
          <GiPadlock aria-hidden="true" className="size-6 shrink-0" />
          <span>Host a Room</span>
        </a>
      </Button>

      <Button asChild size="lg" variant="secondary" className="w-full">
        <a href="/play?action=join">
          <GiEntryDoor aria-hidden="true" className="size-6 shrink-0" />
          <span>Enter Room Code</span>
        </a>
      </Button>
    </div>
  );
}
