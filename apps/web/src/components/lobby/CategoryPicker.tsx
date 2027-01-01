import { WORD_CATEGORIES } from "@game/types";
import { Check } from "lucide-react";

interface CategoryPickerProps {
  /** Ids in the word bank's order. Empty means any. */
  chosen: readonly string[];
  onChange: (ids: string[]) => void;
}

function Chip({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="relative cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="peer absolute inset-0 size-full cursor-pointer opacity-0"
      />
      {/* The box is always there, so ticking one never moves the others. */}
      <span className="flex h-12 items-center gap-2 rounded-base border-thin border-ink bg-paper px-2 text-caption font-bold text-ink shadow-brutal-sm transition-colors peer-checked:bg-sky-tint peer-focus-visible:focus-ring [&_svg]:opacity-0 peer-checked:[&_svg]:opacity-100">
        <span aria-hidden="true" className="flex size-4 shrink-0 items-center justify-center rounded-tight border-thin border-ink bg-paper">
          <Check className="size-4 shrink-0" strokeWidth={4} />
        </span>
        {label}
      </span>
    </label>
  );
}

/** Any number of categories. Choosing none, or all of them, means any. */
export default function CategoryPicker({ chosen, onChange }: CategoryPickerProps) {
  const toggle = (id: string) => {
    const wanted = new Set(chosen);
    if (!wanted.delete(id)) wanted.add(id);
    const ids = WORD_CATEGORIES.map((category) => category.id).filter((other) => wanted.has(other));
    onChange(ids.length === WORD_CATEGORIES.length ? [] : ids);
  };

  return (
    <div role="group" aria-label="Word categories" className="flex flex-wrap gap-2">
      <Chip label="Any" checked={chosen.length === 0} onChange={() => onChange([])} />
      {WORD_CATEGORIES.map(({ id, label }) => (
        <Chip key={id} label={label} checked={chosen.includes(id)} onChange={() => toggle(id)} />
      ))}
    </div>
  );
}
