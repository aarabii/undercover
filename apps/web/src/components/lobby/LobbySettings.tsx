import { useId } from "react";
import {
  MIN_PLAYERS,
  WORD_CATEGORIES,
  type Difficulty,
  type Settings,
} from "@game/types";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import CategoryPicker from "@/components/lobby/CategoryPicker";
import RatioBar from "@/components/lobby/RatioBar";
import { countPairs, playerLimitBounds, roleLimit } from "@/components/lobby/limits";
import { Clock, Lock, Pencil, ScrollText, Users } from "lucide-react";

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

const LABEL = "block text-xs font-black uppercase tracking-wider text-ink";
const SELECT =
  "h-11 w-full cursor-pointer rounded-base border-2 border-black bg-paper px-3 text-base font-bold text-ink shadow-brutal-sm focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-black";

function Summary({ settings, playerCount }: { settings: Settings; playerCount: number }) {
  const difficulty = DIFFICULTIES.find((d) => d.value === settings.difficulty)!.label;
  const categories = settings.categories.map(categoryLabel).join(", ");

  return (
    <dl className="space-y-2.5 text-sm font-bold text-ink">
      <div className="flex gap-2.5">
        <dt>
          <Users aria-hidden="true" className="mt-0.5 size-4" />
          <span className="sr-only">Roles</span>
        </dt>
        <dd className="min-w-0 flex-1 space-y-2">
          <p>
            {settings.undercoverCount} Undercover, {settings.mrWhiteCount} Mr. White, up to{" "}
            {settings.maxPlayers} players
          </p>
          {playerCount >= MIN_PLAYERS && (
            <RatioBar players={playerCount} undercover={settings.undercoverCount} mrWhite={settings.mrWhiteCount} />
          )}
        </dd>
      </div>
      <div className="flex gap-2.5">
        <dt>
          <ScrollText aria-hidden="true" className="mt-0.5 size-4" />
          <span className="sr-only">Words</span>
        </dt>
        <dd>
          {difficulty} words{categories ? `: ${categories}` : ", any category"}
        </dd>
      </div>
      <div className="flex gap-2.5">
        <dt>
          <Clock aria-hidden="true" className="mt-0.5 size-4" />
          <span className="sr-only">Timers</span>
        </dt>
        <dd>
          {duration(settings.discussionSeconds)} talk, {duration(settings.votingSeconds)} vote
          {settings.mrWhiteCount > 0 && `, ${duration(settings.mrWhiteGuessSeconds)} last guess`}
        </dd>
      </div>
      <div className="flex gap-2.5">
        <dt>
          <Lock aria-hidden="true" className="mt-0.5 size-4" />
          <span className="sr-only">Privacy</span>
        </dt>
        <dd>
          Roles {settings.showRoles ? "shown" : "hidden"} on cards.{" "}
          {settings.requireApproval ? "New players need approval." : "Anyone with the code walks in."}
        </dd>
      </div>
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
    <div className="space-y-5">
      <div className="space-y-3">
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
        <p aria-live="polite" className="text-xs font-medium text-ink-muted empty:hidden">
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

      <div className="space-y-1.5">
        <span className={LABEL}>Word difficulty</span>
        <SegmentedControl
          label="Word difficulty"
          options={DIFFICULTIES}
          value={settings.difficulty}
          onChange={(difficulty) => onChange({ difficulty })}
          className="grid grid-cols-3"
        />
        <p aria-live="polite" className="text-xs font-medium text-ink-muted">
          {DIFFICULTIES.find((d) => d.value === settings.difficulty)!.hint}
        </p>
      </div>

      <div className="space-y-2">
        <span className={LABEL}>Word categories</span>
        <CategoryPicker chosen={settings.categories} onChange={(categories) => onChange({ categories })} />
        <p aria-live="polite" className="text-xs font-medium text-ink-muted">
          {countPairs(settings.categories, settings.difficulty)} word pairs fit. None comes back until you have had them all.
        </p>
      </div>

      <div className="space-y-1.5">
        <span className={LABEL}>Discussion time</span>
        <SegmentedControl
          label="Discussion time"
          options={choices(DISCUSSION_STEPS, settings.discussionSeconds)}
          value={settings.discussionSeconds}
          onChange={(discussionSeconds) => onChange({ discussionSeconds })}
          className="[&>button]:px-1.5"
        />
      </div>

      <div className="space-y-1.5">
        <span className={LABEL}>Voting time</span>
        <SegmentedControl
          label="Voting time"
          options={choices(VOTING_STEPS, settings.votingSeconds)}
          value={settings.votingSeconds}
          onChange={(votingSeconds) => onChange({ votingSeconds })}
          className="[&>button]:px-1.5"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${id}-guess`} className={LABEL}>
          Mr. White's guess time
        </label>
        <select
          id={`${id}-guess`}
          value={settings.mrWhiteGuessSeconds}
          onChange={(event) => onChange({ mrWhiteGuessSeconds: Number(event.target.value) })}
          className={SELECT}
        >
          {choices(GUESS_STEPS, settings.mrWhiteGuessSeconds).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1 border-t-2 border-black pt-3">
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
    <section className="w-full space-y-3 rounded-base border-[3px] border-black bg-paper p-3 text-left shadow-brutal sm:p-4">
      <div className="flex min-h-9 items-center justify-between gap-2 border-b-2 border-black pb-2">
        <h2 className="font-heading text-sm font-black uppercase tracking-wider text-ink">House rules</h2>
        {onChange && (
          <Button
            type="button"
            variant="outline"
            size="compact"
            aria-expanded={open}
            aria-label={open ? "Done editing house rules" : "Edit house rules"}
            onClick={() => onEditingChange(!open)}
            className="gap-1.5"
          >
            {!open && <Pencil aria-hidden="true" className="size-3.5" />}
            {open ? "Done" : "Edit"}
          </Button>
        )}
      </div>
      {open ? (
        <Editor settings={settings} playerCount={playerCount} onChange={onChange!} />
      ) : (
        <Summary settings={settings} playerCount={playerCount} />
      )}
    </section>
  );
}
