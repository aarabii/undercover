import { ROLES } from "@/lib/roles";

interface RatioBarProps {
  players: number;
  undercover: number;
  mrWhite: number;
}

/** Numbers in the bar, names in the legend: names do not fit a thin slice. */
export default function RatioBar({ players, undercover, mrWhite }: RatioBarProps) {
  const sides = [
    { name: `${ROLES.CIVILIAN.label}s`, count: Math.max(0, players - undercover - mrWhite), fill: ROLES.CIVILIAN.fill },
    { name: ROLES.UNDERCOVER.label, count: undercover, fill: ROLES.UNDERCOVER.fill },
    { name: ROLES.MR_WHITE.label, count: mrWhite, fill: ROLES.MR_WHITE.fill },
  ];

  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden="true" className="flex h-8 w-full overflow-hidden rounded-base border-thin border-ink">
        {sides.map(
          (side) =>
            side.count > 0 && (
              <div
                key={side.name}
                style={{ flexGrow: side.count }}
                className={`type-code flex min-w-6 basis-0 items-center justify-center border-ink text-caption not-first:border-l-thin ${side.fill}`}
              >
                {side.count}
              </div>
            )
        )}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption font-bold">
        {sides.map((side) => (
          <li key={side.name} className="flex items-center gap-1">
            <span aria-hidden="true" className={`size-4 rounded-full border-thin border-ink ${side.fill}`} />
            {side.name} {side.count}
          </li>
        ))}
      </ul>
    </div>
  );
}
