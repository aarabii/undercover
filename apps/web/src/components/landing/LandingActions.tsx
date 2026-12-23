import React from "react";
import { Button } from "@/components/ui/button";
import { GiPadlock, GiEntryDoor } from "react-icons/gi";

export const LandingActions: React.FC = () => {
  return (
    <div className="w-full flex flex-col items-center">
      {/* 2 Main Hero CTAs: Host a Room (Amber) & Enter Room Code (Sky) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-lg">
        <Button asChild size="lg" variant="primary" className="w-full gap-2.5">
          <a href="/play?action=create">
            <GiPadlock aria-hidden="true" className="size-6 shrink-0" />
            <span>Host a Room</span>
          </a>
        </Button>

        <Button asChild size="lg" variant="secondary" className="w-full gap-2.5">
          <a href="/play?action=join">
            <GiEntryDoor aria-hidden="true" className="size-6 shrink-0" />
            <span>Enter Room Code</span>
          </a>
        </Button>
      </div>
    </div>
  );
};

export default LandingActions;
