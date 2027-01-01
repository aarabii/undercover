# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and [docs/versioning.md](./docs/versioning.md) explains the numbers.

## [Unreleased]

## [2.0.0] - 2027-01-02

### Added

- One version for the whole project, with `bun run release` to start the next one. See [Versions](./docs/versioning.md).
- An easter egg in the codenames.

### Changed

- New look on the same foundations: frosted glass panels, a soft light behind the page that follows the game's phase and the mouse, four text sizes, three colours and an 8-point grid. Civilians are now amber, and red is kept for errors, ending things and the last ten seconds.
- Every colour, size and effect on the website is set in one file, `apps/web/src/styles/tokens.css`, and `tests/web/designSystem.test.ts` keeps the rest of the code to it. See [Design System](./docs/design-system.md).
- The patch notes are sorted by what changed, with older releases folded away. The version in the footer comes from the newest one.

### Fixed

- The spinner in the room code box kept turning after a character was deleted while the code was being checked.

## 1.3.0 - 2026-12-23

### Added

- Open-source readiness documentation (`CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `ROADMAP.md`, `CHANGELOG.md`, and `docs/word-packs.md`).
- Word pack validation script and checks for word bank integrity.
- Configurable self-hosting environment variables for client and server deployments.
- Room settings for the player limit, voting time and Mr. White's guess time. The server already supported them; the lobby now offers them.
- Any number of word categories for a game. The lobby shows how many word pairs fit, and says what each level is like.
- Rejoining: the room code stays in the address bar, and reloading or reopening `/r/CODE` puts a player straight back in their seat.
- A "Reconnecting" bar, a Reload button when the connection stays down, and server messages in the lobby and during a game.
- Hosts can let in friends who arrive during a game.
- The screen stays on while a game is running, where the browser supports it.
- Confirmation before ending a game, leaving a room or kicking a player.
- The discussion says what to do, everyone hears when Mr. White guesses wrong, and game over tells each player what they were and whether they won.
- "Play Here Instead" on a window that lost its seat to another one.
- Home screen icons and a web app manifest.
- `TURNSTILE_ENFORCE`, which makes the server refuse the built-in test token, and the real Turnstile widget on the website. See [Self-Hosting](./docs/self-hosting.md) for the order to switch it on.

### Changed

- New lobby and in-game layout for phones and wide screens: Start Game and the host's controls stay within reach, and a full table of suspects fits on one phone screen while voting.
- The word bank has one file per category, and every word appears once: 840 pairs from 1,680 different words. Repeated pairs, two names for the same thing and unsuitable words were replaced.
- A room gets every word pair that fits its choice once before one comes back, and never one from another category or level.
- Votes and settings are saved together, so a normal game writes about a third fewer rows, and a game of 20 less than half.
- Players who drop out of the lobby for more than 15 seconds return without new approval. Kicked players stay out.
- A reserved room code lasts 2 hours instead of 10 minutes, and only the browser that reserved it can open the room.
- Fonts are self-hosted, and avatar styles load only when an avatar needs them. Opening `/play` downloads about 200 KB of JavaScript, gzipped, instead of 440 KB.
- Browser tests run in parallel, on their own ports, and no longer depend on timing or on Cloudflare's servers.

### Fixed

- An abandoned room rescheduled an alarm that was already due, over and over, and could use up the daily database quota within minutes.
- After a server restart, players who never came back stayed online for ever, so an empty game kept playing itself and writing rows.
- A message that changed nothing still wrote a row.
- A double tap on Skip Timer skipped the whole discussion.
- When the player you accused left, your vote disappeared without a word. The lineup now asks you to vote again.
- The join button was off screen on very short phones, and the pinned bars took half the screen with large text.
- Keyboard users were sent back to the top of the page after answering join requests.
- A phone that switched networks could be marked away, then removed from the lobby or eliminated, while it was connected.
- A failed save froze every screen without a message.
- Votes tapped while reconnecting were lost.
- Reloading as the host created a new room, and a locked room refused returning players.
- Google Fonts were blocked by the content security policy, so the site showed none of its fonts.
- A server deploy replaced the dashboard's `ALLOWED_ORIGINS` with `http://localhost:4321`, which would have locked the live website out. `wrangler.jsonc` now keeps the dashboard's variables.
- The deploy workflow ran a test command that matched no files.
- `docs/game-rules.md` promised typo tolerance for Mr. White's guess; it is an exact match after normalisation.

### Security

- Rooms open only on codes the server handed out, so the creation limit can't be skipped.
- Room code lookups have their own rate limit and cost one written row instead of three.
- A kicked player could disconnect others by sending their player ID, and could come back by reopening the link.
- A socket that sends more than 60 messages at once, or keeps sending more than one a second, is closed. Each address can open 120 sockets a minute, and only 3 rooms without a solved Turnstile check. Each room has an allowance of database rows, so reconnecting over and over no longer empties the daily quota within minutes.
- At most 20 people can wait for the host's approval.
- Leaving during a game gives the seat up for good. Someone who left could walk back into a locked room.
- The reconnect token alone decides which seat a player takes, and the server chooses every player ID.

## 1.2.0 - 2026-10-24

This release was listed as 0.1.0 before the project had one version number.

### Added

- Pure, deterministic game engine (`@game/engine`) supporting 4–20 players across Civilian, Undercover, and Mr. White roles, with phase timers, vote tallying, tie handling, and forgiving Mr. White final guess normalization.
- Real-time server (`apps/server`) on Cloudflare Workers and PartyServer Durable Objects with SQLite state persistence, automatic host migration, disconnect grace periods, Cloudflare Turnstile verification, and IP rate limiting.
- Zero-login web client (`apps/web`) built with Astro 7, React 19, Zustand, and Tailwind CSS v4 Neo-brutalist dossier design system, including QR code room invites, tab-blur secret card auto-hide, and PartySocket auto-reconnection.
- Curated 260-pair word bank (`@game/words`) across 12 categories and 4 difficulty tiers (`easy`, `medium`, `hard`, `fan_fav`) with 50/50 Civilian/Undercover word swap and seeded Mulberry32 PRNG.
- Shared Zod 4 protocol schemas (`@game/protocol`), zero-dependency TypeScript models (`@game/types`), unit/simulation/workerd/Playwright test suites, and client/server package boundary checks.

[Unreleased]: https://github.com/aarabii/undercover/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/aarabii/undercover/releases/tag/v2.0.0
