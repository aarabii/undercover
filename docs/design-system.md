# Design System

Neo-brutalist case file, lit from behind: hard ink outlines, flat offset shadows and one loud focal point per screen, drawn on sheets of frosted glass over a soft light. Status never depends on colour alone: an eliminated player is grey _and_ stamped with a skull, and Mr. White is always dashed.

Every value lives in one file, [`apps/web/src/styles/tokens.css`](../apps/web/src/styles/tokens.css). [`global.css`](../apps/web/src/styles/global.css) turns those values into the classes below. Tailwind's own colours, text sizes, letter spacing, shadows, radii and blurs are switched off, so a class from outside the system does nothing, and [`tests/web/designSystem.test.ts`](../tests/web/designSystem.test.ts) fails when one is used.

Two places cannot read a CSS variable and repeat the canvas colour: the `theme-color` in `SiteHead.astro` and `public/manifest.webmanifest`.

## Colour: 60 / 30 / 10

| Share | Family | Use it for |
|---|---|---|
| 60% | Cream and ink: `paper`, `canvas`, `canvas-fade`, `line`, `ink-muted`, `ink` | Pages, panels, text, outlines |
| 30% | Sky: `sky-fade`, `-tint`, `-base`, `-shade`, `-ink` | Supporting panels, secondary buttons, chosen options, the Undercover |
| 10% | Amber: `amber-fade`, `-tint`, `-base`, `-shade`, `-ink` | The one main action on a screen, "you", the host's crown, Civilians |

`fade` and `tint` are for surfaces, `base` is for fills, `shade` is for shadows. Only the `-ink` ones are safe for coloured text: at least 4.5:1 on white, canvas and every fade. On `sky-base` use `ink`, never `ink-muted`, which reaches only 3.7:1 there.

Red is the one exception, kept for danger: errors, ending or removing something, and the last ten seconds on the clock. Use `bg-danger` with `text-on-danger`, or `text-danger` on a light surface. It always comes with an icon or words that say the same.

## Type: four sizes, one job each

`text-caption` (12 px), `text-body` (16 px), `text-title` (24 px) and `text-display` (32 px, 48 px on wide screens). Choose by what the text is for:

| Class | Looks like | Use it for |
|---|---|---|
| `type-display` | Archivo Black, display size | The one loudest thing: the headline |
| `type-title` | Archivo Black, title size | The name of a screen or a dialog |
| `type-heading` | Archivo Black, body size | The name of an area in a screen |
| `type-label` | Plex Mono, small capitals | The name of a field, a group or a number |
| `type-hint` | Public Sans, small and muted | Help, limits, reasons, status |
| `type-quip` | Plex Mono, small and muted | The narrator's jokes, so they never read as instructions |
| `type-code` | Plex Mono, bold (add a size) | Room codes, clocks, counts |
| none | Public Sans, body size | Everything else. Add `text-ink-muted` for supporting sentences |

The weights are 400, 700 (`font-bold`) and 900 (`font-black`) for Public Sans, and 500 and 700 for Plex Mono. The fonts are self-hosted through `fonts` in [`astro.config.mjs`](../apps/web/astro.config.mjs), because the content security policy blocks third-party font hosts; add a weight there before using it.

## Space: an 8-point grid

One Tailwind step is 4 px. Use even steps for space and sizes (`p-2` is 8 px, `p-4` 16 px, `gap-6` 24 px). The only odd step allowed is `1`, for the 4 px inside a small control. Use `gap` on the parent rather than margins on the children. Icons are `size-4`, `size-6` or `size-8`. Outlines are not part of the grid: `border-hair` (1 px) on tags, `border-thin` (2 px) on small things, `border-thick` (3 px) on panels and main buttons.

Besides Tailwind's `sm`, `md`, `lg` and `xl` there are `2xs` (360 px) and `xs` (420 px) for narrow phones, and `short` for screens under 700 px high.

## Glass and light

| Layer | Use it for |
|---|---|
| `.ambient-light` | The glows behind every page, already in `PageLayout.astro` |
| `<Panel>` | A sheet lying on the page. It blurs the light behind it |
| `<Panel level="inset">` | A box lying on a panel |
| `glass-bar` | Bars pinned to an edge, with the page sliding underneath |
| `glass-overlay` | Dialogs and drawers |
| `glass-lit` | Added to an overlay, puts the page's light in its corners. For the patch notes drawer |

A panel's `tone` colours the glass: `paper`, `canvas`, `sky`, `amber`, or `blank` for Mr. White. Sky and amber glass are less see-through than paper, or a glow behind them would change their colour. Never nest a `<Panel>` in a `<Panel>`; the inner one is an inset.

The light reacts to the game (`setMood` in [`lib/ambientLight.ts`](../apps/web/src/lib/ambientLight.ts)): cool while people talk, warm when they must act. On a computer a glow also follows the mouse. Glass turns solid for people who ask for less transparency or more contrast.

## Motion

150 ms, except for the ambient light, which fades over 800 ms. Everything respects `prefers-reduced-motion`. Buttons move by one pixel and lose their shadow when pressed.

## Shared pieces

Use these before writing a new one. They live in [`components/ui/`](../apps/web/src/components/ui/) and [`components/common/`](../apps/web/src/components/common/).

| Piece | Use it for |
|---|---|
| `Panel`, `PanelHeader` | Every box, and the line with its name and a button |
| `Button` | Every button. `primary` once per screen, `secondary` for other steps forward, `outline` for the rest, `quietDanger` to ask about ending something, `danger` to do it. `asChild` gives the look to a link; never put a button inside a link |
| `Dialog`, `DialogContent`, `DialogHeader` | Modals. The header goes in `DialogContent`'s `header` and stays put while the rest scrolls. Focus starts on the dialog, or on `[data-autofocus]`, and returns to the opener |
| `ConfirmDialog` | Anything that ends or removes something. The safe choice holds focus |
| `BottomBar` | The action under the thumb. Put it last in the screen's column |
| `Switch`, `SegmentedControl`, `Stepper`, `Input` | On/off, one of a few, a number with limits, text |
| `Badge`, `Tag`, `RoleTag`, `IconTile` | A short fact, a smaller one, a role's name, a framed icon or number |
| `StatusBanner` | What just happened, next to the thing it is about |
| `NoticeCard` | One message in the middle of the screen |
| `StepCard` | A numbered step |
| `LiveMessage` | Screen-reader announcements. Keep it mounted and change the message |
| `AvatarTile` | A player. With `onClick` it is a button; `isSelected` marks one of several choices |
| `RoomScreen` | The column a screen inside a room sits in |
| `ErrorBoundary` | The crash screen, already around the whole game |

How each role looks (name, icon, colours) is in [`lib/roles.ts`](../apps/web/src/lib/roles.ts). A player whose role is hidden never sees a role colour on their word card.

## Focus and touch

- Each screen has one `h1`. When the screen changes, focus moves to it (`lib/useScreenFocus.ts`).
- Every control gets a 3 px ink outline on keyboard focus from `global.css`; components add nothing. `focus-ring` is there for a control that stands in for a hidden input.
- Touch targets are at least 48 px high, except links inside a sentence. `Button` keeps that area even when it looks smaller (`size="compact"`); leave 8 px between such neighbours.
- Text is 12 px or larger.
