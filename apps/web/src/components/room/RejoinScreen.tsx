import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2 } from "lucide-react";

interface RejoinScreenProps {
  code: string;
  hostNotReady: boolean;
  onBack: () => void;
}

export default function RejoinScreen({ code, hostNotReady, onBack }: RejoinScreenProps) {
  return (
    <div className="w-full max-w-md mx-auto text-center font-para">
      <div className="bg-paper border-[3px] border-black rounded-base p-8 shadow-brutal space-y-4">
        <Loader2 aria-hidden="true" className="size-8 animate-spin mx-auto text-ink" />
        <h1 className="font-heading text-xl font-black text-ink">
          <span role="status">{hostNotReady ? "The host is still setting up" : "Getting you back in..."}</span>
        </h1>
        <p className="font-mono font-bold text-sm text-ink-muted">ROOM: {code}</p>
        <Button type="button" variant="outline" onClick={onBack} className="gap-1.5">
          <ArrowLeft className="size-3.5" />
          <span>Back to Menu</span>
        </Button>
      </div>
    </div>
  );
}
