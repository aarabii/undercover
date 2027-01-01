import type { Role } from "@game/types";
import { Target } from "lucide-react";
import { GiCheckMark, GiDiscussion, GiSecretBook, GiVote } from "react-icons/gi";
import IconTile from "@/components/common/IconTile";
import StepCard from "@/components/common/StepCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogHeader } from "@/components/ui/dialog";
import { Panel } from "@/components/ui/panel";
import { ROLES } from "@/lib/roles";

const ROLE_RULES: { role: Role; badge: string; text: string; goal: string }[] = [
  {
    role: "CIVILIAN",
    badge: "Majority",
    text: "You're on the majority team. Prove you know the word without spelling it out for Mr. White.",
    goal: "Goal: Sniff out the fakes and eliminate them.",
  },
  {
    role: "UNDERCOVER",
    badge: "Impostor",
    text: 'Your word is subtly different (e.g. "Coffee" vs "Tea"). Blend in, pray nobody asks you for details, and frame an innocent person.',
    goal: "Goal: Survive until the civilians no longer outnumber your side.",
  },
  {
    role: "MR_WHITE",
    badge: "Ghost",
    text: "You get zero intel. Fake confidence, give an aggressively generic clue, and if you get voted out, guess their word to steal the win.",
    goal: "Goal: Stay alive, or steal the win with one final guess.",
  },
];

const TURNS = [
  { title: "Word Delivery", Icon: GiSecretBook, text: "Inspect your secret word privately. Poker face starts now." },
  {
    title: "Give Clues",
    Icon: GiDiscussion,
    text: "Take turns giving a one-word or short clue. Be believable, but don't give away the farm.",
  },
  { title: "Vote & Elimination", Icon: GiVote, text: "Argue passionately, blame the quietest person, and vote someone out." },
];

interface RulesDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function RulesDialog({ open, onOpenChange }: RulesDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-2xl"
        // The tagline steps aside on phones: the header stays put, so every line of it costs text.
        header={
          <DialogHeader
            title="How to Play Undercover"
            description="The Art of Lying Convincingly to People You Know"
            descriptionClassName="type-quip max-sm:sr-only"
          />
        }
      >
        <Panel level="inset" tone="sky" className="space-y-1">
          <h3 className="type-heading flex items-center gap-2">
            <Target aria-hidden="true" className="size-4 shrink-0" />
            <span>Objective</span>
          </h3>
          <p>
            Everyone gets a secret word on their screen. Civilians get the same word. The Undercover gets a cousin word. Mr. White gets a blank screen and a dream. Spot the impostors before they outnumber you.
          </p>
        </Panel>

        <div className="space-y-2">
          <h3 className="type-label text-ink-muted">THE 3 ROLES</h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {ROLE_RULES.map(({ role, badge, text, goal }) => {
              const { label, Icon, fill, tone, badge: badgeVariant } = ROLES[role];
              return (
                <Panel key={role} level="inset" tone={tone} className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <IconTile size="sm" fill={fill}>
                      <Icon aria-hidden="true" className="size-6" />
                    </IconTile>
                    <Badge variant={badgeVariant}>{badge}</Badge>
                  </div>
                  <h4 className="type-heading">{label}</h4>
                  <p className="text-ink-muted">{text}</p>
                  <div className="mt-auto border-t-hair border-ink pt-2 text-caption font-bold">{goal}</div>
                </Panel>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="type-label text-ink-muted">TURN STRUCTURE</h3>
          <ol className="space-y-2">
            {TURNS.map((turn, index) => (
              <StepCard key={turn.title} as="h4" step={index + 1} {...turn} />
            ))}
          </ol>
        </div>

        <DialogClose asChild>
          <Button className="h-auto min-h-12 w-full whitespace-normal sm:w-auto sm:justify-self-end">
            <GiCheckMark aria-hidden="true" className="size-4 shrink-0" /> Understood. Prepare the pitchforks.
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
