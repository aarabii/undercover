import type { ReactNode } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LiveMessage } from "@/components/ui/live-message";
import { inviteUrl, useInvite } from "@/lib/useInvite";

interface InviteActionsProps {
  code: string;
  /** Extra buttons for the same row. */
  children?: ReactNode;
}

export default function InviteActions({ code, children }: InviteActionsProps) {
  const { status, copy, share } = useInvite(code);
  const copied = status === "copied";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-center gap-2">
        <Button type="button" variant="rose" size="sm" onClick={share} className="grow gap-1.5 max-[359px]:gap-1 max-[359px]:px-1.5">
          <Share2 aria-hidden="true" className="size-4 shrink-0" />
          Invite friends
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={copy} className="gap-1.5 max-[359px]:gap-1 max-[359px]:px-1.5">
          {copied ? (
            <Check aria-hidden="true" className="size-4 shrink-0 stroke-[3] text-lime-ink" />
          ) : (
            <Copy aria-hidden="true" className="size-4 shrink-0" />
          )}
          {copied ? "Copied" : "Copy"}
        </Button>
        {children}
      </div>
      {status === "failed" && (
        <p className="text-xs font-bold text-ink">
          Your browser won't let us copy. Press and hold the link instead:{" "}
          <span className="select-all break-all font-mono">{inviteUrl(code)}</span>
        </p>
      )}
      <LiveMessage
        message={copied ? "Invite link copied." : status === "failed" ? "The invite link could not be copied." : ""}
      />
    </div>
  );
}
