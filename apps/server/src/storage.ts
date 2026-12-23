import type { Room } from "@game/types";

export interface PersistedRoomRecord {
  room: Room | null;
  rngSeed: number;
  reservedUntil?: number;
  /** Set while a code is reserved for one creator and the room is not open yet. */
  hostTokenHash?: string;
  /** What the room could still write when it was saved, and when that was. */
  rowsLeft?: number;
  savedAt?: number;
}

export type RoomMeta = Partial<Omit<PersistedRoomRecord, "room" | "savedAt">> & { code?: string };

interface RoomSqlRow {
  code: string;
  state: string | null;
  rng_seed: number;
  reserved_until: number | null;
  /** Absent from rows in a table that has not been migrated yet. */
  host_token_hash: string | null;
  rows_left: number | null;
  updated_at: number;
  [key: string]: SqlStorageValue;
}

export type StorageTarget =
  | DurableObjectStorage
  | SqlStorage
  | {
      get?: (key: string) => Promise<any>;
      put?: (key: string, value: any) => Promise<void>;
      delete?: (key: string) => Promise<any>;
      sql?: SqlStorage;
    };

/**
 * Initializes the SQLite schema for the Room Durable Object.
 */
export function initDatabase(sql: SqlStorage): void {
  sql.exec(`
    CREATE TABLE IF NOT EXISTS room_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      code TEXT NOT NULL,
      state TEXT,
      rng_seed INTEGER NOT NULL,
      reserved_until INTEGER,
      updated_at INTEGER NOT NULL,
      host_token_hash TEXT,
      rows_left REAL
    );
  `);
  // Rooms saved by an earlier version have the table without these columns.
  const current = sql.exec<{ name: string }>("SELECT name FROM pragma_table_info('room_state')").toArray();
  for (const [name, type] of [["host_token_hash", "TEXT"], ["rows_left", "REAL"]]) {
    if (!current.some((column) => column.name === name)) {
      sql.exec(`ALTER TABLE room_state ADD COLUMN ${name} ${type}`);
    }
  }
}

/**
 * Loads persisted room state and PRNG seed from SQLite storage.
 */
export function loadRoom(sql: SqlStorage): PersistedRoomRecord | null {
  // Reading must not create the table: every wrong code would cost written rows.
  const table = sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'room_state'");
  if (table.toArray().length === 0) return null;
  const cursor = sql.exec<RoomSqlRow>(
    "SELECT * FROM room_state WHERE id = 1",
  );
  const rows = cursor.toArray();
  if (rows.length === 0) {
    return null;
  }
  const row = rows[0];
  const room = row.state ? (JSON.parse(row.state) as Room) : null;
  // Saved before a room could have several categories
  if (room) room.settings.categories ??= [];
  return {
    room,
    rngSeed: row.rng_seed,
    reservedUntil: row.reserved_until ?? undefined,
    hostTokenHash: row.host_token_hash ?? undefined,
    rowsLeft: row.rows_left ?? undefined,
    savedAt: row.updated_at,
  };
}

/**
 * Persists room snapshot and PRNG seed into SQLite storage.
 */
export function saveRoom(
  sql: SqlStorage,
  code: string,
  room: Room | null,
  rngSeed: number,
  reservedUntil?: number,
  hostTokenHash?: string,
  rowsLeft?: number,
): void {
  initDatabase(sql);
  sql.exec(
    "INSERT OR REPLACE INTO room_state (id, code, state, rng_seed, reserved_until, updated_at, host_token_hash, rows_left) VALUES (1, ?, ?, ?, ?, ?, ?, ?)",
    code,
    room ? JSON.stringify(room) : null,
    rngSeed,
    reservedUntil ?? null,
    Date.now(),
    hostTokenHash ?? null,
    rowsLeft ?? null,
  );
}

/**
 * Deletes room state from SQLite table.
 */
export function clearRoom(sql: SqlStorage): void {
  initDatabase(sql);
  sql.exec("DELETE FROM room_state WHERE id = 1");
}

/**
 * High-performance storage manager with lazy/dirty write tracking.
 * Skips redundant SQLite writes on non-structural mutations (e.g., in-phase voting, settings update, heartbeats)
 * and flushes dirty state on major phase/player transitions or disconnects.
 */
export class RoomStorage {
  private dirty = false;
  private lastSavedPhase: string | null = null;
  private lastSavedPlayerCount: number | null = null;
  private lastSavedStatus: string | null = null;
  private code = "";
  private rngSeed = 0;
  private reservedUntil?: number;
  private hostTokenHash?: string;
  private rowsLeft?: number;

  constructor(private storage: StorageTarget) {}

  private getSql(sqlOverride?: SqlStorage): SqlStorage | null {
    if (sqlOverride) return sqlOverride;
    if (!this.storage) return null;
    if ("sql" in (this.storage as any) && (this.storage as any).sql) {
      return (this.storage as any).sql as SqlStorage;
    }
    if ("exec" in (this.storage as any) && typeof (this.storage as any).exec === "function") {
      return this.storage as SqlStorage;
    }
    return null;
  }

  private getRoomStatus(room: Room): string {
    if ("status" in room && typeof (room as any).status === "string") {
      return (room as any).status;
    }
    return `${room.locked ? "locked" : "unlocked"}|${Array.isArray(room.players) ? room.players.map((p) => `${p.id}:${p.status}`).join(",") : ""}`;
  }

  isDirty(): boolean {
    return this.dirty;
  }

  markDirty(): void {
    this.dirty = true;
  }

  async loadRoom(sqlOverride?: SqlStorage): Promise<PersistedRoomRecord | null> {
    const sql = this.getSql(sqlOverride);
    let record: PersistedRoomRecord | null = null;

    if (sql) {
      record = loadRoom(sql);
    } else if (typeof (this.storage as any)?.get === "function") {
      const data = await (this.storage as any).get("room_state");
      if (data) {
        if ("room" in data || "rngSeed" in data) {
          record = data as PersistedRoomRecord;
        } else {
          record = {
            room: data as Room,
            rngSeed: 0,
          };
        }
      }
    }

    if (record) {
      this.rngSeed = record.rngSeed ?? 0;
      this.reservedUntil = record.reservedUntil;
      this.hostTokenHash = record.hostTokenHash;
      if (record.room) {
        this.lastSavedPhase = record.room.phase;
        this.lastSavedPlayerCount = record.room.players.length;
        this.lastSavedStatus = this.getRoomStatus(record.room);
      } else {
        this.lastSavedPhase = null;
        this.lastSavedPlayerCount = null;
        this.lastSavedStatus = null;
      }
    } else {
      this.lastSavedPhase = null;
      this.lastSavedPlayerCount = null;
      this.lastSavedStatus = null;
    }

    this.dirty = false;
    return record;
  }

  async saveRoom(
    room: Room | null,
    force = false,
    meta?: RoomMeta,
  ): Promise<boolean> {
    if (meta) {
      if (meta.code !== undefined) this.code = meta.code;
      if (meta.rngSeed !== undefined) this.rngSeed = meta.rngSeed;
      // Present but undefined means the reservation is over, so clear it.
      if ("reservedUntil" in meta) this.reservedUntil = meta.reservedUntil;
      if ("hostTokenHash" in meta) this.hostTokenHash = meta.hostTokenHash;
      if (meta.rowsLeft !== undefined) this.rowsLeft = meta.rowsLeft;
    }

    if (room !== null) {
      const phaseChanged = room.phase !== this.lastSavedPhase;
      const playerCountChanged = room.players.length !== this.lastSavedPlayerCount;
      const currentStatus = this.getRoomStatus(room);
      const statusChanged = currentStatus !== this.lastSavedStatus;

      if (!force && !phaseChanged && !playerCountChanged && !statusChanged) {
        this.dirty = true;
        return false;
      }

      // Owed until the write returns, so a write that throws is tried again.
      this.dirty = true;
      const sql = this.getSql();
      if (sql) {
        saveRoom(sql, this.code, room, this.rngSeed, this.reservedUntil, this.hostTokenHash, this.rowsLeft);
      } else if (typeof (this.storage as any)?.put === "function") {
        await (this.storage as any).put("room_state", room);
      }

      this.lastSavedPhase = room.phase;
      this.lastSavedPlayerCount = room.players.length;
      this.lastSavedStatus = currentStatus;
      this.dirty = false;
      return true;
    } else {
      const isTransitioningFromNonNull =
        this.lastSavedPhase !== null ||
        this.lastSavedPlayerCount !== null ||
        this.lastSavedStatus !== null;

      if (force || isTransitioningFromNonNull) {
        this.dirty = true;
        const sql = this.getSql();
        if (sql) {
          saveRoom(sql, this.code, null, this.rngSeed, this.reservedUntil, this.hostTokenHash, this.rowsLeft);
        } else if (typeof (this.storage as any)?.put === "function") {
          await (this.storage as any).put("room_state", null);
        }
        this.lastSavedPhase = null;
        this.lastSavedPlayerCount = null;
        this.lastSavedStatus = null;
        this.dirty = false;
        return true;
      }

      this.dirty = true;
      return false;
    }
  }

  async flushIfDirty(
    room?: Room | null,
    meta?: RoomMeta,
  ): Promise<boolean> {
    if (!this.dirty || room === undefined || (room === null && !this.reservedUntil)) {
      return false;
    }
    return await this.saveRoom(room, true, meta);
  }
}
