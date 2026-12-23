interface RatioBarProps {
  players: number;
  undercover: number;
  mrWhite: number;
}

/** Numbers in the bar, names in the legend: names do not fit a thin slice. */
export default function RatioBar({ players, undercover, mrWhite }: RatioBarProps) {
  const sides = [
    { name: "Civilians", count: Math.max(0, players - undercover - mrWhite), fill: "bg-lime-base" },
    { name: "Undercover", count: undercover, fill: "bg-sky-base" },
    { name: "Mr. White", count: mrWhite, fill: "bg-paper" },
  ];

  return (
    <div className="space-y-1.5">
      <div aria-hidden="true" className="flex h-7 w-full overflow-hidden rounded-base border-2 border-black">
        {sides.map(
          (side) =>
            side.count > 0 && (
              <div
                key={side.name}
                style={{ flexGrow: side.count }}
                className={`flex min-w-6 basis-0 items-center justify-center border-black font-mono text-xs font-black text-ink not-first:border-l-2 ${side.fill}`}
              >
                {side.count}
              </div>
            )
        )}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-ink">
        {sides.map((side) => (
          <li key={side.name} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-3 rounded-full border border-black ${side.fill}`} />
            {side.name} {side.count}
          </li>
        ))}
      </ul>
    </div>
  );
}
