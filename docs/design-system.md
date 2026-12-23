# Design System

Neo-brutalist, case-file aesthetic: flat shadows (no blur/gradients), hard 2–4px ink borders, a physical `2px, 2px` button-press translation, and one loud focal point per screen. Status is always dual-coded (e.g. eliminated players get grayscale _and_ a skull stamp, not just a color change) so nothing depends on color alone.

## Typography & Motion

Fonts: `Archivo Black` for display headings, `Public Sans` (400, 700, 900) for UI, `IBM Plex Mono` (500, 700) for timers and tabular figures. They are self-hosted through Astro's `fonts` config in [`astro.config.mjs`](../apps/web/astro.config.mjs), because the content security policy blocks third-party font hosts; add a weight there before using it. Motion stays under 250 ms and fully respects `prefers-reduced-motion`.

## Design Tokens

Tokens live in [`apps/web/src/styles/global.css`](../apps/web/src/styles/global.css) (Tailwind v4 `@theme`) — role colors (lime for Civilian, sky for Undercover, a dashed white card for Mr. White), a warm off-white canvas, and a red accent for danger actions and low-time countdowns.

## Shared pieces

Use these before writing a new control. They live in [`components/ui/`](../apps/web/src/components/ui/) and [`components/common/`](../apps/web/src/components/common/).

| Piece | Use it for |
|---|---|
| `Button` | Every button. `asChild` gives the look to a link; never put a button inside a link. |
| `Dialog` | Modals. Focus starts on the dialog, or on `[data-autofocus]`, and returns to the opener. |
| `ConfirmDialog` | Anything that ends or removes something. The safe choice holds focus. |
| `BottomBar` | The action under the thumb. Put it last in the screen's column. |
| `Switch`, `SegmentedControl`, `Stepper` | On/off, one of a few, and a number with limits. |
| `LiveMessage` | Screen-reader announcements. Keep it mounted and change the message. |
| `AvatarTile` | A player. With `onClick` it is a button; `isSelected` marks one of several choices. |
| `RoomScreen` | The column a screen inside a room sits in. |
| `ErrorBoundary` | The crash screen, already around the whole game. |

Each screen has one `h1`. When the screen changes, focus moves to it (`lib/useScreenFocus.ts`).

## Text colours

The bright palette is for fills and borders. For coloured text use `text-crimson-ink`, `text-mint-ink`, `text-lime-ink`, `text-sky-ink`, `text-amber-ink` or `text-rose-ink`; each is at least 4.5:1 on white, canvas and every fade. Secondary text is `text-ink-muted`.

## Size and focus

- Text is 12 px or larger.
- Touch targets are at least 44x44 px. `Button` keeps that area even when it looks smaller (`size="compact"`); leave 8 px between such neighbours.
- Every control shows a 3 px ink outline, offset by 2 px, on keyboard focus: `focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-black`.
