import { useEffect, useRef, useState } from "react";
import type { Settings } from "@game/types";
import { connection } from "@/lib/connection";
import { useGameStore } from "@/stores/gameStore";

const GIVE_UP_MS = 5000;

type Sent = { [K in keyof Settings]?: Settings[K][] };

// By value, because a list is a new object in every message
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The settings as the host last asked for them. The server's copy arrives a moment later,
 * and a second tap in between has to build on the first one, not on the stale value.
 */
export function useSettingsDraft(server: Settings) {
  const [sent, setSent] = useState<Sent>({});
  const error = useGameStore((s) => s.error);
  const previous = useRef(server);

  // Each reply that changes a value answers the oldest request for it.
  useEffect(() => {
    const before = previous.current;
    previous.current = server;
    setSent((current) => {
      const next: Sent = { ...current };
      for (const key of Object.keys(current) as (keyof Settings)[]) {
        const queue = current[key] as unknown[];
        const answered = same(server[key], before[key]) ? -1 : queue.findIndex((value) => same(value, server[key]));
        if (answered < 0) continue;
        if (answered === queue.length - 1) delete next[key];
        else (next[key] as unknown[]) = queue.slice(answered + 1);
      }
      return next;
    });
  }, [server]);

  // A refused or lost change must not stay on screen as if it had happened.
  useEffect(() => {
    if (error) setSent({});
  }, [error]);

  useEffect(() => {
    if (Object.keys(sent).length === 0) return;
    const timer = setTimeout(() => setSent({}), GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [sent]);

  const settings = { ...server };
  for (const key of Object.keys(sent) as (keyof Settings)[]) {
    const queue = sent[key]!;
    (settings[key] as unknown) = queue[queue.length - 1];
  }

  const update = (patch: Partial<Settings>) => {
    setSent((current) => {
      const next: Sent = { ...current };
      for (const key of Object.keys(patch) as (keyof Settings)[]) {
        (next[key] as unknown[]) = [...((current[key] as unknown[]) ?? []), patch[key]];
      }
      return next;
    });
    connection.hostUpdateSettings(patch);
  };

  return [settings, update] as const;
}
