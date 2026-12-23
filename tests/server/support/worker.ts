// Test-only Worker entry: the real Room, with every billable storage write counted.
// Cloudflare bills SQL rows written, key-value puts and alarm writes as rows.
import handler, { Room as BaseRoom, type Env } from "../../../apps/server/src/index";

interface Writes {
  cursors: SqlStorageCursor<Record<string, SqlStorageValue>>[];
  other: number;
}

const writes = new Map<string, Writes>();

function writesFor(name: string): Writes {
  let entry = writes.get(name);
  if (!entry) writes.set(name, (entry = { cursors: [], other: 0 }));
  return entry;
}

export function rowsWritten(code: string): number {
  const { cursors, other } = writesFor(code);
  return cursors.reduce((sum, cursor) => sum + cursor.rowsWritten, other);
}

function count(ctx: DurableObjectState): void {
  const entry = writesFor(ctx.id.name ?? ctx.id.toString());
  const storage = ctx.storage as any;
  const sql = storage.sql as SqlStorage;
  Object.defineProperty(storage, "sql", {
    configurable: true,
    value: {
      exec: (query: string, ...bindings: unknown[]) => {
        const cursor = sql.exec(query, ...bindings);
        entry.cursors.push(cursor);
        return cursor;
      },
    },
  });
  for (const method of ["put", "setAlarm"]) {
    const real = storage[method].bind(storage);
    Object.defineProperty(storage, method, {
      configurable: true,
      writable: true,
      value: (...args: unknown[]) => {
        entry.other++;
        return real(...args);
      },
    });
  }
}

export class Room extends BaseRoom {
  constructor(ctx: DurableObjectState, env: Env) {
    count(ctx);
    super(ctx, env);
  }
}

export default handler;
