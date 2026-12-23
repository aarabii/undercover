# Security, Anti-Cheat & Privacy

- **Server-authoritative state** — clients send intents only; the server determines validity and projects a sanitized, per-player `RoomView` (`viewFor`). Opponents' words, unrevealed roles, and pending votes are never sent to the client.
- **Vote privacy** — only participation counts (e.g. `5/8 voted`) are broadcast during voting; identities stay hidden until tally.
- **Hidden roles by default** — Civilians and Undercovers get identical `WORD_ONLY` card views with no role metadata.
- **Tab-blur protection** — secret word cards auto-hide on `visibilitychange`/`blur`.
- **Bot check enforcement** — off until `TURNSTILE_ENFORCE` is `"true"`. While off, the built-in test token is accepted, so Turnstile does not stop a script. Switch on the website's widget first, then the server setting ([how](./self-hosting.md#enforcing-the-bot-check)).
- **Room ownership** — a reserved code can be opened only by the browser that reserved it, using a `hostToken` of which the server stores the SHA-256 hash. Sharing the invite link early does not hand the room to the first friend who taps it.
- **Bot & abuse mitigation** — Cloudflare Turnstile on room creation, rate limiting per IP (10 room creations, or 3 without a solved Turnstile check, 100 `GET /rooms/:code` lookups and 120 new WebSockets a minute), an allowance of 60 messages per socket refilled at one a second, an allowance of 100 database rows per room refilled at one every 10 seconds, at most 20 people waiting for approval, 2 KB WebSocket message cap with strict Zod validation, ambiguity-free room codes (no `0`, `O`, `1`, `I`), and SHA-256-hashed reconnect tokens.
- **Package boundary enforcement** — `packages/words` is strictly server-only. Word lists and pairings are never imported into `apps/web`; clients only ever receive their single assigned word. `bun run check:boundaries` scans client code to guarantee no accidental `@game/words` imports.

## Related Documentation

- [Architecture & State Machine](./architecture.md)
- [Real-Time Protocol & Messages](./protocol.md)
- [Security Policy](../SECURITY.md)
