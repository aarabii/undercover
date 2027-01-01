import { useId, type ReactNode } from "react";
import {
  MIN_PLAYERS,
  WORD_CATEGORIES,
  type Difficulty,
  type Settings,
} from "@game/types";
import { Button } from "@/components/ui/button";
import { FIELD } from "@/components/ui/input";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import CategoryPicker from "@/components/lobby/CategoryPicker";
import RatioBar from "@/components/lobby/RatioBar";
import { cn } from "@/lib/utils";
import { countPairs, playerLimitBounds, roleLimit } from "@/components/lobby/limits";
import { Clock, Lock, Pencil, ScrollText, Users, type LucideIcon } from "lucide-react";

interface LobbySettingsProps {
  settings: Settings;
  /** Players with a seat, away or not. */
  playerCount: number;
  /** Absent for guests, who only read the rules. */
  onChange?: (patch: Partial<Settings>) => void;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}

const DIFFICULTIES: { value: Difficulty; label: string; hint: string }[] = [
  { value: "easy", label: "Easy", hint: "Clearly different things. Good for a first game." },
  { value: "medium", label: "Medium", hint: "Close relatives. Most clues fit both." },
  { value: "hard", label: "Hard", hint: "Small differences. Choose your clues with care." },
  { value: "expert", label: "Expert", hint: "Near twins, for groups that have played a lot." },
  { value: "party", label: "Party", hint: "Loud, silly and a bit chaotic." },
  { value: "mixed", label: "Mixed", hint: "Every level can come up." },
];
const DISCUSSION_STEPS = [60, 120, 180, 300];
const VOTING_STEPS = [30, 60, 90, 120];
const GUESS_STEPS = [15, 30, 45, 60, 90, 120];

function duration(seconds: number) {
  if (seconds < 120 && seconds % 60 !== 0) return `${seconds} s`;
  const rest = seconds % 60;
  return rest ? `${Math.floor(seconds / 60)} min ${rest} s` : `${seconds / 60} min`;
}

/** The steps on offer, plus the current value if it came from somewhere else. */
function choices(steps: number[], current: number) {
  const all = steps.includes(current) ? steps : [...steps, current].sort((a, b) => a - b);
  return all.map((value) => ({ value, label: duration(value) }));
}

const categoryLabel = (id: string) => WORD_CATEGORIES.find((c) => c.id === id)?.label ?? id;

/** One line of the summary. The term is only read out; the icon stands in for it on screen. */
function Row({ Icon, term, children }: { Icon: LucideIcon; term: string; children: ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt>
        <Icon aria-hidden="true" className="mt-1 size-4" />
        <span className="sr-only">{term}</span>
      </dt>
      <dd className="min-w-0 flex-1 space-y-2">{children}</dd>
    </div>
  );
}

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: ReactNode; children: ReactNode }) {
  const Name = htmlFor ? "label" : "span";
  return (
    <div className="flex flex-col gap-2">
      <Name htmlFor={htmlFor} className="type-label">
        {label}
      </Name>
      {children}
      {hint && (
        <p aria-live="polite" className="type-hint">
          {hint}
        </p>
      )}
    </div>
  );
}

function Summary({ settings, playerCount }: { settings: Settings; playerCount: number }) {
  const difficulty = DIFFICULTIES.find((d) => d.value === settings.difficulty)!.label;
  const categories = settings.categories.map(categoryLabel).join(", ");

  return (
    <dl className="flex flex-col gap-2">
      <Row Icon={Users} term="Roles">
        <p>
          {settings.undercoverCount} Undercover, {settings.mrWhiteCount} Mr. White, up to{" "}
          {settings.maxPlayers} players
        </p>
        {playerCount >= MIN_PLAYERS && (
          <RatioBar players={playerCount} undercover={settings.undercoverCount} mrWhite={settings.mrWhiteCount} />
        )}
      </Row>
      <Row Icon={ScrollText} term="Words">
        {difficulty} words{categories ? `: ${categories}` : ", any category"}
      </Row>
      <Row Icon={Clock} term="Timers">
        {duration(settings.discussionSeconds)} talk, {duration(settings.votingSeconds)} vote
        {settings.mrWhiteCount > 0 && `, ${duration(settings.mrWhiteGuessSeconds)} last guess`}
      </Row>
      <Row Icon={Lock} term="Privacy">
        Roles {settings.showRoles ? "shown" : "hidden"} on cards.{" "}
        {settings.requireApproval ? "New players need approval." : "Anyone with the code walks in."}
      </Row>
    </dl>
  );
}

function Editor({
  settings,
  playerCount,
  onChange,
}: {
  settings: Settings;
  playerCount: number;
  onChange: (patch: Partial<Settings>) => void;
}) {
  const id = useId();
  const roles = roleLimit(settings, playerCount);
  const limit = playerLimitBounds(settings, playerCount);
  const { undercoverCount, mrWhiteCount, maxPlayers } = settings;
  // A value already past its limit still has to step down one at a time.
  const maxUndercover = Math.max(undercoverCount, roles.max - mrWhiteCount);
  const maxMrWhite = Math.max(mrWhiteCount, roles.max - undercoverCount);
  const full = undercoverCount + mrWhiteCount >= roles.max;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Stepper
          label="Undercover"
          valueTestId="undercover-count"
          value={undercoverCount}
          min={1}
          max={maxUndercover}
          onChange={(value) => onChange({ undercoverCount: value })}
          minReason={full ? undefined : "Someone has to lie."}
        />
        <Stepper
          label="Mr. White"
          valueTestId="mr-white-count"
          value={mrWhiteCount}
          min={0}
          max={maxMrWhite}
          onChange={(value) => onChange({ mrWhiteCount: value })}
        />
        {/* Below both, so that showing it never moves the button under your thumb. */}
        <p aria-live="polite" className="type-hint empty:hidden">
          {full ? roles.reason : ""}
        </p>
        <Stepper
          label="Player limit"
          value={maxPlayers}
          min={Math.min(maxPlayers, limit.min)}
          max={limit.max}
          onChange={(value) => onChange({ maxPlayers: value })}
          minReason={limit.minReason}
          maxReason={limit.maxReason}
        />
        {playerCount >= MIN_PLAYERS && (
          <RatioBar players={playerCount} undercover={undercoverCount} mrWhite={mrWhiteCount} />
        )}
      </div>

      <Field label="Word difficulty" hint={DIFFICULTIES.find((d) => d.value === settings.difficulty)!.hint}>
        <SegmentedControl
          label="Word difficulty"
          options={DIFFICULTIES}
          value={settings.difficulty}
          onChange={(difficulty) => onChange({ difficulty })}
          className="grid grid-cols-3"
        />
      </Field>
      <Field
        label="Word categories"
        hint={`${countPairs(settings.categories, settings.difficulty)} word pairs fit. None comes back until you have had them all.`}
      >
        <CategoryPicker chosen={settings.categories} onChange={(categories) => onChange({ categories })} />
      </Field>
      <Field label="Discussion time">
        <SegmentedControl
          label="Discussion time"
          options={choices(DISCUSSION_STEPS, settings.discussionSeconds)}
          value={settings.discussionSeconds}
          onChange={(discussionSeconds) => onChange({ discussionSeconds })}
          className="[&>button]:px-1"
        />
      </Field>
      <Field label="Voting time">
        <SegmentedControl
          label="Voting time"
          options={choices(VOTING_STEPS, settings.votingSeconds)}
          value={settings.votingSeconds}
          onChange={(votingSeconds) => onChange({ votingSeconds })}
          className="[&>button]:px-1"
        />
      </Field>
      <Field label="Mr. White's guess time" htmlFor={`${id}-guess`}>
        <select
          id={`${id}-guess`}
          value={settings.mrWhiteGuessSeconds}
          onChange={(event) => onChange({ mrWhiteGuessSeconds: Number(event.target.value) })}
          className={cn(FIELD, "cursor-pointer")}
        >
          {choices(GUESS_STEPS, settings.mrWhiteGuessSeconds).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>

      <div className="flex flex-col gap-2 border-t-thin border-ink pt-4">
        <Switch
          checked={settings.showRoles}
          onCheckedChange={(showRoles) => onChange({ showRoles })}
          label="Show roles on cards"
          description="Each card says which side its owner is on."
        />
        <Switch
          checked={settings.requireApproval}
          onCheckedChange={(requireApproval) => onChange({ requireApproval })}
          label="Approve new players"
          description="Nobody gets in until you say so."
        />
      </div>
    </div>
  );
}

export default function LobbySettings({
  settings,
  playerCount,
  onChange,
  editing,
  onEditingChange,
}: LobbySettingsProps) {
  const open = editing && Boolean(onChange);

  return (
    <Panel as="section" className="flex w-full flex-col gap-4">
      <PanelHeader
        title="House rules"
        action={
          onChange && (
            <Button
              type="button"
              variant="outline"
              size="compact"
              aria-expanded={open}
              aria-label={open ? "Done editing house rules" : "Edit house rules"}
              onClick={() => onEditingChange(!open)}
            >
              {!open && <Pencil aria-hidden="true" className="size-4" />}
              {open ? "Done" : "Edit"}
            </Button>
          )
        }
      />
      {open ? (
        <Editor settings={settings} playerCount={playerCount} onChange={onChange!} />
      ) : (
        <Summary settings={settings} playerCount={playerCount} />
      )}
    </Panel>
  );
}
