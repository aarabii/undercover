# Real-Time Protocol & Messages

Messages are typed in `@game/types` and validated with Zod 4 schemas in `@game/protocol`.

## Client Messages

| Message Type                    | Allowed Phase                           | Description                                               |
| :------------------------------ | :-------------------------------------- | :-------------------------------------------------------- |
| `hello`                         | Any                                     | Handshake for joining or reconnecting with a saved token. |
| `profile.update`                | `LOBBY`, waiting, pending               | Updates nickname or avatar.                               |
| `vote.cast`                     | `VOTING`                                | Casts or updates a vote.                                  |
| `mrwhite.guess`                 | `MRWHITE_GUESS`                         | Submits Mr. White's word guess.                           |
| `leave`                         | Any                                     | Gives the seat up (instant elimination if in-game).       |
| `host.settings.update`          | `LOBBY`                                 | Updates room settings.                                    |
| `host.approve` / `host.decline` | Any                                     | Approves or declines a join request.                      |
| `host.kick`                     | Any                                     | Kicks a player and bans their token.                      |
| `host.lock`                     | Any                                     | Locks the room against new joins.                         |
| `host.transfer`                 | Any                                     | Transfers host privileges.                                |
| `host.start`                    | `LOBBY`                                 | Validates config and starts the game.                     |
| `host.pause` / `host.resume`    | `DISCUSSION`, `VOTING`, `MRWHITE_GUESS` | Freezes/unfreezes the timer.                              |
| `host.skip`                     | `ROLE_REVEAL`, `DISCUSSION`             | Advances to the next phase early.                         |
| `host.endVoting`                | `VOTING`                                | Closes voting immediately.                                |
| `host.endGame`                  | In-game                                 | Aborts the game, returns to lobby.                        |
| `host.playAgain`                | `GAME_OVER`                             | Resets to lobby for a rematch.                            |

## Reserving a Room

`POST /rooms` returns a 6-character `code`. The body carries `turnstileToken` and, from the current website, `hostToken`: a random string of 16 to 128 characters that the browser keeps. The server stores only its hash. The creator sends the same value as `token` in `hello` until they have a `playerId`. Until then, anyone else who says `hello` gets the error `HOST_NOT_READY` and should retry shortly. Without a `hostToken`, the first player to connect becomes host.

A reservation lasts 2 hours. `hello` never creates a room on a code that has none: it gets `roomClosed` if it carries a `playerId` (the room expired), and otherwise the error `ROOM_NOT_FOUND`.

## Identity

The reconnect token is the identity and `playerId` is only a hint: `hello` with a known token takes that token's seat, and the reply carries the right `playerId` along with the token so the browser can save it. A `playerId` without its token gets nothing. The server generates every id.

## Limits

Each socket may send 60 messages at once, refilled at one a second; one that goes over is closed with code 1008. Messages that change nothing are not saved. Votes, settings, names and avatars are saved together within 10 seconds, or with the next change of phase or players. If the server restarts before that, the website sends its vote again. Each room may write 100 database rows at once, refilled at one every 10 seconds, which is more than a fast game of 20 needs. A room that runs out keeps playing: its saves wait and are merged.

At most 20 people can wait for approval; the next one gets `ROOM_FULL`. If the only admitted player leaves while others are still waiting for approval, they get `roomClosed`.

## Server Messages

| Message Type | Description                               |
| :----------- | :---------------------------------------- |
| `state`      | Individualized `RoomView` snapshot.       |
| `error`      | Structured error code + message.          |
| `declined`   | Join request rejected.                    |
| `kicked`     | Player kicked and banned.                 |
| `replaced`   | Same reconnect token opened in a new tab. |
| `roomClosed` | Room expired or was terminated.           |

If the server cannot save (for example once the daily write quota is used up), it still sends the new `state`, followed by the error `SAVE_FAILED`, and retries about every 5 seconds, running the timers itself meanwhile, until a save succeeds. A server restart before then returns the game to the last state that was saved.

## Session Lifecycle & Reconnection

PartySocket reconnects by itself with exponential backoff. The website also checks the line with a heartbeat every 25 s and whenever the page wakes up, and opens a new connection if no answer comes within 2 s. Taps made while the line is down are held until the room answers. Lobby disconnects are held for 15 s; in-game disconnects are marked `away` and keep their seat until the round's vote concludes. If the host disconnects, host authority transfers after 15 s to the earliest-joined admitted player who is connected. While nobody is, the role stays where it is and no timer runs for it, so an abandoned room goes quiet and is deleted 30 minutes later. A restart or a broken socket skips the close event, so whenever the room wakes it first marks players without a socket as away.

A released lobby seat is not forgotten: an approved player can return without asking again, even to a locked room, and the first one back takes over a room left without a host. Kicked players stay banned, and strangers still need approval. So does anyone who chose to leave during a game: that gives the seat up for good.

## Related Documentation

- [Architecture & State Machine](./architecture.md)
- [Security, Anti-Cheat & Privacy](./security.md)
