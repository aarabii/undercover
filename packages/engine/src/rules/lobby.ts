import type { Room, Player } from "@game/types";
import type { Action, EngineContext, ReduceResult, EngineEffect } from "../types";
import { LOBBY_DISCONNECT_GRACE_SECONDS, MAX_PENDING_PLAYERS } from "../constants";
import { generateUniqueName } from "../state/sanitize";
import { validateSettingsPatch } from "./settings";
import {
  checkWinCondition,
  createGameOverSummary,
  abortGameToLobby,
} from "./win";
import { closeVotingAndEliminate } from "./elimination";

/**
 * The seat a token owns. The token is the identity: playerId only picks between seats
 * sharing one (rooms saved by earlier versions can hold duplicates).
 */
export function findSeat(players: Player[], tokenHash: string, playerId?: string): Player | undefined {
  return (
    players.find((p) => p.id === playerId && p.tokenHash === tokenHash) ??
    players.find((p) => p.tokenHash === tokenHash)
  );
}

export function handleHello(
  room: Room,
  action: Extract<Action, { type: "hello" }>,
  ctx: EngineContext
): ReduceResult {
  // No effects: action.playerId is whatever the sender claims, so it may name someone else.
  if (room.bannedTokenHashes.includes(action.tokenHash)) {
    return {
      state: room,
      error: { code: "BANNED", message: "You are banned from this room" },
    };
  }

  // A returning player, whatever playerId their browser remembers
  const existing = findSeat(room.players, action.tokenHash, action.playerId);

  if (existing) {
    const updatedPlayers = room.players.map((p) =>
      p === existing
        ? {
            ...p,
            presence: "online" as const,
            lastSeenAt: ctx.now,
            disconnectedAt: undefined,
          }
        : p
    );

    const effects: EngineEffect[] = [];
    if (existing.presence === "online") {
      effects.push(
        { type: "send", to: existing.id, message: { type: "replaced" } },
        { type: "close", playerId: existing.id, reason: "replaced" }
      );
    }

    return {
      state: fillEmptyHostSeat({ ...room, players: updatedPlayers }, existing.id),
      effects,
    };
  }

  // New to the roster: a stranger, or an approved player whose seat timed out
  const approved = room.approvedTokenHashes?.includes(action.tokenHash) ?? false;
  if (room.locked && !approved) {
    return {
      state: room,
      error: { code: "ROOM_LOCKED", message: "Room is locked" },
    };
  }

  const admittedCount = room.players.filter((p) => p.status !== "pending").length;
  if (admittedCount >= room.settings.maxPlayers) {
    return {
      state: room,
      error: { code: "ROOM_FULL", message: "Room is full" },
    };
  }

  let initialStatus: Player["status"] = "pending";
  if (approved || !room.settings.requireApproval) {
    initialStatus = room.phase === "LOBBY" ? "active" : "waiting";
  }

  // Requests from people who have gone again make room for new ones
  const roster = room.players.filter((p) => p.status !== "pending" || !isLongGone(p, ctx.now));
  if (
    initialStatus === "pending" &&
    roster.filter((p) => p.status === "pending").length >= MAX_PENDING_PLAYERS
  ) {
    return {
      state: room,
      error: { code: "ROOM_FULL", message: "Too many people are waiting to join" },
    };
  }

  const newPlayerId = ctx.newId();
  const existingNames = roster.map((p) => p.name);
  const uniqueName = generateUniqueName(action.payload.profile.name, existingNames);

  const newPlayer: Player = {
    id: newPlayerId,
    tokenHash: action.tokenHash,
    name: uniqueName,
    avatar: action.payload.profile.avatar,
    status: initialStatus,
    presence: "online",
    joinedAt: ctx.now,
    lastSeenAt: ctx.now,
  };

  return {
    state: fillEmptyHostSeat(
      {
        ...room,
        players: [...roster, newPlayer],
        ...(approved && {
          approvedTokenHashes: room.approvedTokenHashes!.filter((h) => h !== action.tokenHash),
        }),
      },
      newPlayerId
    ),
  };
}

function isLongGone(player: Player, now: number): boolean {
  return (
    player.presence === "away" &&
    now >= (player.disconnectedAt ?? 0) + LOBBY_DISCONNECT_GRACE_SECONDS * 1000
  );
}

/** If the host's seat has gone, the next admitted player to arrive takes the role. */
function fillEmptyHostSeat(room: Room, playerId: string): Room {
  if (room.players.some((p) => p.id === room.hostId)) return room;
  const arrival = room.players.find((p) => p.id === playerId);
  return arrival && arrival.status !== "pending" ? { ...room, hostId: playerId } : room;
}

export function handleApprove(
  room: Room,
  action: Extract<Action, { type: "host.approve" }>
): ReduceResult {
  if (action.playerId !== room.hostId) {
    return {
      state: room,
      error: { code: "FORBIDDEN", message: "Only host can approve players" },
    };
  }

  const target = room.players.find((p) => p.id === action.payload.playerId);
  if (!target || target.status !== "pending") {
    return {
      state: room,
      error: { code: "INVALID_TARGET", message: "Player is not pending approval" },
    };
  }

  const admittedCount = room.players.filter((p) => p.status !== "pending").length;
  if (admittedCount >= room.settings.maxPlayers) {
    return {
      state: room,
      error: { code: "ROOM_FULL", message: "Room is full" },
    };
  }

  const newStatus: Player["status"] = room.phase === "LOBBY" ? "active" : "waiting";
  const updatedPlayers = room.players.map((p) =>
    p.id === target.id ? { ...p, status: newStatus } : p
  );

  return {
    state: {
      ...room,
      players: updatedPlayers,
    },
  };
}

export function handleDecline(
  room: Room,
  action: Extract<Action, { type: "host.decline" }>
): ReduceResult {
  if (action.playerId !== room.hostId) {
    return {
      state: room,
      error: { code: "FORBIDDEN", message: "Only host can decline players" },
    };
  }

  const target = room.players.find((p) => p.id === action.payload.playerId);
  if (!target || target.status !== "pending") {
    return {
      state: room,
      error: { code: "INVALID_TARGET", message: "Player is not pending approval" },
    };
  }

  const updatedPlayers = room.players.filter((p) => p.id !== target.id);
  const effects: EngineEffect[] = [
    {
      type: "send",
      to: target.id,
      message: { type: "declined", payload: { reason: "Host declined request" } },
    },
    { type: "close", playerId: target.id, reason: "declined" },
  ];

  return {
    state: {
      ...room,
      players: updatedPlayers,
    },
    effects,
  };
}

export function handleKick(
  room: Room,
  action: Extract<Action, { type: "host.kick" }>,
  ctx: EngineContext
): ReduceResult {
  if (action.playerId !== room.hostId) {
    return {
      state: room,
      error: { code: "FORBIDDEN", message: "Only host can kick players" },
    };
  }

  if (action.payload.playerId === room.hostId) {
    return {
      state: room,
      error: { code: "INVALID_ACTION", message: "Host cannot kick self" },
    };
  }

  const target = room.players.find((p) => p.id === action.payload.playerId);
  if (!target) {
    return {
      state: room,
      error: { code: "INVALID_TARGET", message: "Player not found" },
    };
  }

  const bannedTokenHashes = [...room.bannedTokenHashes, target.tokenHash];
  let updatedPlayers: Player[];

  if (room.phase === "LOBBY") {
    updatedPlayers = room.players.filter((p) => p.id !== target.id);
  } else {
    updatedPlayers = room.players.map((p) =>
      p.id === target.id
        ? {
            ...p,
            status: "eliminated" as const,
            presence: "away" as const,
            disconnectedAt: ctx.now,
            eliminated: {
              reason: "KICKED" as const,
              round: room.round,
              role: p.role,
            },
          }
        : p
    );
  }

  const effects: EngineEffect[] = [
    { type: "send", to: target.id, message: { type: "kicked" } },
    { type: "close", playerId: target.id, reason: "kicked" },
  ];

  if (room.phase === "LOBBY") {
    return {
      state: {
        ...room,
        bannedTokenHashes,
        players: updatedPlayers,
      },
      effects,
    };
  }

  // In-game kick: void votes and run win check (Spec §10.2)
  const votes = { ...(room.game?.votes ?? {}) };
  delete votes[target.id];
  for (const [voter, tgt] of Object.entries(votes)) {
    if (tgt === target.id) {
      delete votes[voter];
    }
  }

  const roomAfterKick: Room = {
    ...room,
    bannedTokenHashes,
    players: updatedPlayers,
    game: room.game ? { ...room.game, votes } : undefined,
  };

  // Immediate win check (unless in MRWHITE_GUESS and kicked player is not the guessing Mr. White)
  const isGuessingMrWhite =
    roomAfterKick.phase === "MRWHITE_GUESS" &&
    roomAfterKick.game?.lastElimination?.eliminations.some(
      (e) => e.reason === "VOTED" && e.role === "MR_WHITE" && e.id === target.id
    );

  if (roomAfterKick.phase !== "MRWHITE_GUESS" || isGuessingMrWhite) {
    const win = checkWinCondition(roomAfterKick);
    if (win?.type === "win") {
      const gameOver = createGameOverSummary(roomAfterKick, win);
      return {
        state: {
          ...roomAfterKick,
          phase: "GAME_OVER",
          endsAt: null,
          paused: null,
          game: roomAfterKick.game ? { ...roomAfterKick.game, gameOver } : undefined,
        },
        effects,
      };
    }

    if (win?.type === "abort") {
      return {
        state: abortGameToLobby(roomAfterKick),
        effects,
      };
    }
  }

  if (roomAfterKick.phase === "VOTING") {
    const alivePlayers = roomAfterKick.players.filter((p) => p.status === "active");
    const allVoted =
      alivePlayers.every((p) => p.id in votes) &&
      !alivePlayers.some((p) => p.presence === "away");
    if (allVoted && alivePlayers.length > 0) {
      return {
        state: closeVotingAndEliminate(roomAfterKick, ctx.now),
        effects,
      };
    }
  }

  return {
    state: roomAfterKick,
    effects,
  };
}

export function handleLock(
  room: Room,
  action: Extract<Action, { type: "host.lock" }>
): ReduceResult {
  if (action.playerId !== room.hostId) {
    return {
      state: room,
      error: { code: "FORBIDDEN", message: "Only host can lock room" },
    };
  }

  return {
    state: {
      ...room,
      locked: action.payload.locked,
    },
  };
}

export function handleTransfer(
  room: Room,
  action: Extract<Action, { type: "host.transfer" }>
): ReduceResult {
  if (action.playerId !== room.hostId) {
    return {
      state: room,
      error: { code: "FORBIDDEN", message: "Only host can transfer host" },
    };
  }

  const target = room.players.find((p) => p.id === action.payload.playerId);
  if (!target || target.status === "pending" || target.presence !== "online") {
    return {
      state: room,
      error: { code: "INVALID_TARGET", message: "Target must be an admitted online player" },
    };
  }

  return {
    state: {
      ...room,
      hostId: target.id,
    },
  };
}

export function handleProfileUpdate(
  room: Room,
  action: Extract<Action, { type: "profile.update" }>
): ReduceResult {
  const target = room.players.find((p) => p.id === action.playerId);
  if (!target) {
    return {
      state: room,
      error: { code: "NOT_FOUND", message: "Player not found" },
    };
  }

  if (room.phase !== "LOBBY" && target.status !== "waiting" && target.status !== "pending") {
    return {
      state: room,
      error: { code: "FORBIDDEN", message: "Cannot update profile during game" },
    };
  }

  let name = target.name;
  if (action.payload.name) {
    const otherNames = room.players.filter((p) => p.id !== target.id).map((p) => p.name);
    name = generateUniqueName(action.payload.name, otherNames);
  }

  const avatar = action.payload.avatar ?? target.avatar;
  const updatedPlayers = room.players.map((p) =>
    p.id === target.id ? { ...p, name, avatar } : p
  );

  return {
    state: {
      ...room,
      players: updatedPlayers,
    },
  };
}

export function handleSettingsUpdate(
  room: Room,
  action: Extract<Action, { type: "host.settings.update" }>
): ReduceResult {
  if (action.playerId !== room.hostId) {
    return {
      state: room,
      error: { code: "FORBIDDEN", message: "Only host can update settings" },
    };
  }

  if (room.phase !== "LOBBY") {
    return {
      state: room,
      error: { code: "FORBIDDEN", message: "Settings can only be changed in lobby" },
    };
  }

  const validation = validateSettingsPatch(room.settings, action.payload);
  if (!validation.valid) {
    return {
      state: room,
      error: validation.error,
    };
  }

  return {
    state: {
      ...room,
      settings: validation.settings,
    },
  };
}
