import { useState, type ReactNode } from "react";
import type { Role } from "@game/types";
import { Eye, EyeOff, RefreshCw, Sparkles } from "lucide-react";
import { GiDiscussion, GiMagnifyingGlass, GiSecretBook, GiVote } from "react-icons/gi";
import IconTile from "@/components/common/IconTile";
import StepCard from "@/components/common/StepCard";
import RulesDialog from "@/components/modals/RulesDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { ROLES } from "@/lib/roles";
import { cn } from "@/lib/utils";

const ROLE_CARDS: { role: Role; badge: string; text: string; victory: string }[] = [
  {
    role: "CIVILIAN",
    badge: "The Majority",
    text: "You share the secret word with the majority. Give clues subtle enough to prove you belong, without handing the answer to Mr. White on a silver platter.",
    victory: "Victory: Vote out every impostor before your numbers dwindle.",
  },
  {
    role: "UNDERCOVER",
    badge: "The Impostor",
    text: "Your word is slightly off from everyone else's. Sweat quietly, echo what you hear, and aggressively accuse someone innocent.",
    victory: "Victory: Survive until the civilians panic and do your job for you.",
  },
  {
    role: "MR_WHITE",
    badge: "Zero Intel",
    text: "You got no word. Zero. Nod along, drop the vaguest clue humanly possible, and if caught, guess their word to steal the win.",
    victory: "Victory: Stay alive, or steal the match with a lucky guess on your way out.",
  },
];

const SAMPLE_PAIRS = [
  { civilian: "COFFEE", undercover: "TEA", topic: "Morning Caffeine" },
  { civilian: "SUNGLASSES", undercover: "GOGGLES", topic: "Eyewear" },
  { civilian: "INSTAGRAM", undercover: "TIKTOK", topic: "Social Feeds" },
];

const STEPS = [
  {
    title: "Private Intel",
    Icon: GiSecretBook,
    text: "Check your screen privately. Try not to make the 'oh no' face immediately.",
  },
  {
    title: "Drop a Clue",
    Icon: GiDiscussion,
    text: "Say one word or short phrase. Too vague and you look guilty; too specific and Mr. White thanks you.",
  },
  {
    title: "Interrogation",
    Icon: GiMagnifyingGlass,
    text: "Analyze who paused too long, who blinked weirdly, and who is defending the wrong person.",
  },
  {
    title: "Cast Out",
    Icon: GiVote,
    text: "Point fingers simultaneously. The player with the most votes gets eliminated. No refunds.",
  },
];

/** The name of a landing section, over a line, with its buttons on the right. */
function SectionHeader({ children, actions }: { children: ReactNode; actions: ReactNode }) {
  return (
    <div className="flex flex-col items-start justify-between gap-4 border-b-thin border-ink pb-4 sm:flex-row sm:items-center">
      <div className="space-y-1">{children}</div>
      <div className="flex w-full flex-wrap gap-2 *:flex-auto sm:w-auto sm:shrink-0">{actions}</div>
    </div>
  );
}

function Roles() {
  return (
    <div>
      <div className="mx-auto mb-8 max-w-xl space-y-2 text-center">
        <Badge>THE USUAL SUSPECTS</Badge>
        <h2 className="type-title">Three roles. Infinite paranoia.</h2>
        <p className="text-ink-muted">Privately dealt at round start. Assume everyone is looking at you weird.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {ROLE_CARDS.map(({ role, badge, text, victory }) => {
          const { label, Icon, fill, tone, badge: badgeVariant } = ROLES[role];
          return (
            <Panel key={role} tone={tone} className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <IconTile fill={fill}>
                  <Icon aria-hidden="true" className="size-8" />
                </IconTile>
                <Badge variant={badgeVariant}>{badge}</Badge>
              </div>
              <h3 className="type-title">{label}</h3>
              <p>{text}</p>
              <Panel level="inset" tone={tone === "blank" ? "blank" : "paper"} className="mt-auto text-caption font-bold">
                {victory}
              </Panel>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}

function EvidencePanel() {
  const [pairIndex, setPairIndex] = useState(0);
  const [revealed, setRevealed] = useState(true);
  const pair = SAMPLE_PAIRS[pairIndex];
  const RevealIcon = revealed ? EyeOff : Eye;

  const screens: { name: string; role: Role; badge: string; word: string; note: string }[] = [
    {
      name: "CIVILIAN SCREEN",
      role: "CIVILIAN",
      badge: "Majority (3+)",
      word: pair.civilian,
      note: "Gives clues to confirm fellow civilians without spilling it to Mr. White.",
    },
    {
      name: "UNDERCOVER SCREEN",
      role: "UNDERCOVER",
      badge: "Cousin Word",
      word: pair.undercover,
      note: "Thinks they are normal until someone gives a clue that makes no sense.",
    },
    {
      name: "MR. WHITE SCREEN",
      role: "MR_WHITE",
      badge: "Blank",
      word: "[ NO WORD • WING IT ]",
      note: "Zero clues. Pure theater. Can steal the game at the end by guessing the civilian word.",
    },
  ];

  return (
    <Panel className="space-y-6">
      <SectionHeader
        actions={
          <>
            <Button type="button" variant="outline" size="sm" onClick={() => setRevealed(!revealed)}>
              <RevealIcon aria-hidden="true" className="size-4" />
              {revealed ? "Hide Words" : "Reveal Words"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPairIndex((prev) => (prev + 1) % SAMPLE_PAIRS.length)}
              title="Next sample word pair"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Next Example
            </Button>
          </>
        }
      >
        <p className="type-label flex items-center gap-2 text-ink-muted">
          <Sparkles aria-hidden="true" className="size-4 shrink-0 text-amber-ink" />
          EXHIBIT A • SECRET INTEL PEEK
        </p>
        <h2 className="type-title">What Each Player Actually Sees</h2>
        <p className="text-ink-muted">
          Category: <span className="font-bold text-ink">{pair.topic}</span>. Notice the subtle discrepancy.
        </p>
      </SectionHeader>

      <div className="grid grid-cols-1 gap-4 text-center sm:grid-cols-3">
        {screens.map(({ name, role, badge, word, note }) => (
          <Panel key={name} level="inset" tone={ROLES[role].tone} className="flex min-w-0 flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="type-label text-left text-ink-muted">{name}</span>
                <Badge variant={ROLES[role].badge}>{badge}</Badge>
              </div>
              <div
                className={cn(
                  "type-code flex min-h-14 items-center justify-center rounded-base border-thin border-ink bg-paper p-2 wrap-anywhere",
                  // The blank screen holds a remark, not a word, so it stays small.
                  role === "MR_WHITE" ? "border-dashed text-body" : "text-title"
                )}
              >
                <span className="min-w-0">{revealed ? word : "••••••••"}</span>
              </div>
            </div>
            <p className="type-hint">{note}</p>
          </Panel>
        ))}
      </div>
    </Panel>
  );
}

function BetrayalSteps() {
  const [rulesOpen, setRulesOpen] = useState(false);

  return (
    <Panel tone="sky" className="space-y-6">
      <SectionHeader
        actions={
          <Button type="button" variant="outline" size="sm" onClick={() => setRulesOpen(true)}>
            <GiSecretBook aria-hidden="true" className="size-4" />
            Official Rulebook
          </Button>
        }
      >
        <h2 className="type-title">Anatomy of a Betrayal</h2>
        <p className="text-ink-muted">Four quick steps. 5-10 minutes per round. Weeks of trust issues.</p>
      </SectionHeader>

      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {STEPS.map((step, index) => (
          <StepCard key={step.title} step={index + 1} {...step} />
        ))}
      </ol>

      <RulesDialog open={rulesOpen} onOpenChange={setRulesOpen} />
    </Panel>
  );
}

export default function RolesSection() {
  return (
    <div className="flex w-full flex-col gap-16 sm:gap-24">
      <Roles />
      <EvidencePanel />
      <BetrayalSteps />
    </div>
  );
}
