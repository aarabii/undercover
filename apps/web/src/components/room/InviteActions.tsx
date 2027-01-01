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
      <div className="flex items-center justify-center gap-2 max-2xs:gap-1">
        <Button type="button" variant="secondary" size="sm" onClick={share} className="grow max-2xs:gap-1 max-2xs:px-1">
          <Share2 aria-hidden="true" className="size-4 shrink-0" />
          Invite friends
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={copy} className="max-2xs:gap-1 max-2xs:px-1">
          {copied ? (
            <Check aria-hidden="true" strokeWidth={3} className="size-4 shrink-0 text-amber-ink" />
          ) : (
            <Copy aria-hidden="true" className="size-4 shrink-0" />
          )}
          {copied ? "Copied" : "Copy"}
        </Button>
        {children}
      </div>
      {status === "failed" && (
        <p className="type-hint">
          Your browser won't let us copy. Press and hold the link instead:{" "}
          <span className="type-code select-all break-all">{inviteUrl(code)}</span>
        </p>
      )}
      <LiveMessage
        message={copied ? "Invite link copied." : status === "failed" ? "The invite link could not be copied." : ""}
      />
    </div>
  );
}
