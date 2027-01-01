import { GiEntryDoor, GiPadlock } from "react-icons/gi";
import BrandLogo from "@/components/common/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";

interface MenuScreenProps {
  onHost: () => void;
  onJoin: () => void;
}

/** Where /play starts. PlaySkeleton.astro draws the same box before the script arrives. */
export default function MenuScreen({ onHost, onJoin }: MenuScreenProps) {
  return (
    <Panel className="mx-auto flex w-full max-w-md flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div role="heading" aria-level={1}>
          <BrandLogo showTagline={false} />
        </div>
        {/* No room for it beside the name on the narrowest phones. */}
        <Badge className="max-2xs:hidden">No Login</Badge>
      </div>
      <p className="type-quip border-b-thin border-ink pb-4">A game of trust, betrayal, and looking guilty for blinking.</p>
      <div className="flex flex-col gap-4">
        <Button type="button" size="lg" onClick={onHost}>
          <GiPadlock aria-hidden="true" className="size-6 shrink-0" />
          Host a Room
        </Button>
        <Button type="button" size="lg" variant="secondary" onClick={onJoin}>
          <GiEntryDoor aria-hidden="true" className="size-6 shrink-0" />
          Join Room by Code
        </Button>
      </div>
    </Panel>
  );
}
