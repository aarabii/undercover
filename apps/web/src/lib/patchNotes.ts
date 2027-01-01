export interface PatchNoteItem {
  type: "new" | "improved" | "fixed" | "security";
  text: string;
}

export interface PatchRelease {
  version: string;
  date: string;
  title: string;
  summary: string;
  items: PatchNoteItem[];
}

/** Newest first. The version on top is the one the website shows. */
export const PATCH_NOTES: PatchRelease[] = [
  {
    version: "v2.0.0",
    date: "January 2027",
    title: "Operation Frosted Glass",
    summary:
      "A new look for the whole dossier. Panels are frosted glass, the light behind them changes with the game, and the next thing to do is easier to spot.",
    items: [
      {
        type: "new",
        text: "The light behind the page follows the game. It stays cool and blue while you talk, then warms up when it's time to vote. On a computer it follows your mouse too.",
      },
      {
        type: "new",
        text: "Panels, bars and dialogs are made of frosted glass. Turn on higher contrast on your device and they go solid.",
      },
      {
        type: "new",
        text: "A few codenames come with a face of their own. We're not telling you which.",
      },
      {
        type: "improved",
        text: "Each role keeps one colour everywhere: amber for Civilians, blue for the Undercover. Mr. White is still a blank with a dashed outline.",
      },
      {
        type: "improved",
        text: "Red now only means trouble, like an error, a kick or the last ten seconds on the clock.",
      },
      {
        type: "improved",
        text: "The clock is bigger, and explanations use larger text.",
      },
      {
        type: "improved",
        text: "Show Secret Info is bright only while you're meant to read your word. After that it steps back, so the button you need stands out.",
      },
      {
        type: "improved",
        text: "These notes are sorted by what changed, and older releases are folded away until you want them.",
      },
      {
        type: "fixed",
        text: "The spinner in the room code box no longer keeps turning after you delete a character.",
      },
    ],
  },
  {
    version: "v1.3.0",
    date: "December 2026",
    title: "Reliability, Reconnecting & Mobile Overhaul",
    summary:
      "A major stability, security, and mobile UX update: seamless room rejoining, multi-category word selection with 840 unique word pairs, redesigned phone and desktop layouts, leaner database writes, and stronger room protection.",
    items: [
      {
        type: "new",
        text: "Lobby controls for player limit, voting time, and Mr. White's guess time, plus multi-category word selection with live pair counts and difficulty descriptions.",
      },
      {
        type: "new",
        text: "Seamless rejoining via /r/CODE — reloading or reopening the link puts you straight back in your seat, with a Reconnecting bar, Reload button, and \"Play Here Instead\" when a seat moves to another window.",
      },
      {
        type: "new",
        text: "Hosts can approve late-joining friends during an active game, and confirmation prompts now guard ending a game, leaving a room, or kicking a player.",
      },
      {
        type: "new",
        text: "Clearer round feedback (discussion instructions, wrong Mr. White guess alerts, and role/result summaries at game over), screen wake lock during play, home screen icons, and a web app manifest.",
      },
      {
        type: "improved",
        text: "Redesigned lobby and in-game layouts for phones and wide screens so Start Game, host controls, and the full suspect list fit comfortably without scrolling.",
      },
      {
        type: "improved",
        text: "Expanded word bank to 840 unique pairs (1,680 distinct words) organized by category, rotating through every matching pair before repeating.",
      },
      {
        type: "improved",
        text: "Batched vote and settings saves cut database writes by about a third in typical games (and over half in 20-player rooms), while self-hosted fonts and lazy avatar loading cut /play JavaScript from ~440 KB to ~200 KB gzipped.",
      },
      {
        type: "improved",
        text: "Lobby players who drop for more than 15 seconds can rejoin without re-approval (kicked players stay out), and reserved room codes now last 2 hours.",
      },
      {
        type: "fixed",
        text: "Fixed runaway alarm loops, ghost online players after server restarts, wasted writes on no-op messages, double-tap timer skips, and silent vote drops when an accused player left.",
      },
      {
        type: "fixed",
        text: "Fixed phones switching networks being marked away mid-game, frozen screens on save failures, lost votes while reconnecting, host reloads creating new rooms, locked rooms blocking returning players, and blocked Google Fonts.",
      },
      {
        type: "fixed",
        text: "Fixed short-phone join button cutoff, oversized pinned bars with large text, and keyboard focus jumps after handling join requests.",
      },
      {
        type: "security",
        text: "Added TURNSTILE_ENFORCE support with the real Turnstile widget, stricter code-reservation ownership, server-assigned player IDs, reconnect-token-only seating, and rate limits for sockets, lookups, unverified room creation, and database writes.",
      },
      {
        type: "security",
        text: "Capped pending join requests at 20, stopped kicked players from disconnecting others or rejoining via link, and permanently released seats when leaving during a game.",
      },
    ],
  },
  {
    version: "v1.2.0",
    date: "October 2026",
    title: "Classified Dossier UI & Edge Architecture",
    summary:
      "A massive visual, tactical, and infrastructure overhaul: full Classified Dossier Neo-Brutalist design system, universal navigation headers & footers, interactive secret dossier flip cards, edge WebSocket heartbeat offloading, lazy SQLite writes, and 10-second hibernation resilience.",
    items: [
      {
        type: "new",
        text: "Custom Classified Dossier color schema with Base, Shade, Tint, and Fade/Wash palettes mapped across every game role and UI surface.",
      },
      {
        type: "new",
        text: "Declassified Field Patch Notes popup drawer with instant update tracking, categorization badges, and responsive slide-out navigation.",
      },
      {
        type: "new",
        text: "Tactile Secret Dossier RoleCard with interactive 3D flip animation, confidential classification stamps, and secret word reveal toggle.",
      },
      {
        type: "new",
        text: "Universal AppHeader and AppFooter components unifying top navigation, safety escape, rules trigger, bug reporting, and update tracking across all pages.",
      },
      {
        type: "new",
        text: "Enhanced Room Code Sharing hub with instant QR code modal display, one-tap code copy, direct invite link sharing, and Web Share API integration.",
      },
      {
        type: "new",
        text: "Tactile Round Phase stepper and voting progress bar during active in-game interrogation rounds.",
      },
      {
        type: "new",
        text: "Interactive Word-Pair Evidence Preview on the landing page to demonstrate core deduction mechanics in seconds.",
      },
      {
        type: "new",
        text: "Live Suspect Ratio breakdown bar in lobby settings, visually charting Civilians vs. Infiltrators as settings change.",
      },
      {
        type: "new",
        text: "Expanded 320+ Spy Codename Generator featuring tactical adjectives, NATO callsigns, and intelligence agency operative aliases.",
      },
      {
        type: "new",
        text: "Centralized StatusBanner component delivering clear alerts for connection drops, room closures, and host events.",
      },
      {
        type: "improved",
        text: "Edge WebSocket Heartbeat Offloading via Cloudflare's WebSocketRequestResponsePair, automatically answering client heartbeats at the edge without waking hibernated Durable Objects.",
      },
      {
        type: "improved",
        text: "High-Performance Lazy & Dirty SQLite Writes in RoomStorage, tracking structural mutations and skipping redundant disk writes on in-phase votes, settings updates, and heartbeats.",
      },
      {
        type: "improved",
        text: "Zero-Write Fast-Path Heartbeats in memory for active online players, updating activity timestamps without marking storage dirty, broadcasting views, or consuming database quotas.",
      },
      {
        type: "improved",
        text: "10-Second WebSocket Hibernation Resilience, ensuring genuine state mutations (such as votes and lobby settings) are immediately persisted before DO hibernation eviction.",
      },
      {
        type: "improved",
        text: "Smart Alarm Synchronization with 1,000ms delta thresholding and cold-wake getAlarm() hydration, eliminating continuous polling alarms in idle rooms.",
      },
      {
        type: "improved",
        text: "Extended Client Connection Keepalive loop to 25s (HEARTBEAT_INTERVAL_MS) with graceful edge heartbeat_ack handling to prevent stale socket disconnects and schema parse errors.",
      },
      {
        type: "improved",
        text: "Selective Broadcast Projections caching player view projections and filtering recipients during engine state transitions.",
      },
      {
        type: "improved",
        text: "Restored authentic neo-brutalist typography with Archivo Black headers, Public Sans body, and IBM Plex Mono numerals.",
      },
      {
        type: "improved",
        text: "Full accessibility compliance with prefers-reduced-motion media query support to disable high-intensity animations on demand.",
      },
      {
        type: "improved",
        text: "Streamlined layout architecture in index.astro and play.astro, eliminating redundant wrappers and dead CSS rules.",
      },
    ],
  },
  {
    version: "v1.1.5",
    date: "September 2026",
    title: "Reporting & Incident Dispatch",
    summary:
      "Direct GitHub dispatch links for incident reports, feature requests, and refined post-elimination verdict displays.",
    items: [
      {
        type: "new",
        text: "Direct incident reporting and feature request templates linked in the game header and footer.",
      },
      {
        type: "improved",
        text: "Refined post-elimination verdict cards with resilient text wrapping and prominent true identity badges.",
      },
      {
        type: "improved",
        text: "Streamlined Host Management modal with clear suspect action choices (Pass the Crown / Kick).",
      },
      {
        type: "improved",
        text: "Optimized image assets and repository documentation for faster asset loading and onboarding.",
      },
      {
        type: "fixed",
        text: "Addressed tie-round status presentation during deadlocked eliminations.",
      },
    ],
  },
  {
    version: "v1.1.0",
    date: "September 2026",
    title: "The Disguise & Alias Expansion",
    summary:
      "Client-side disguise collections, seeded PRNG fairness, and refined Mr. White fuzzy deduction logic.",
    items: [
      {
        type: "new",
        text: "Disguised operative alias generator with instant re-roll dice button for quick aliases.",
      },
      {
        type: "new",
        text: "CC0 Lorelei disguise style alongside client-side SVG avatar rendering without external API dependencies.",
      },
      {
        type: "improved",
        text: "Enhanced Mr. White guessing engine with fuzzy matching, plural normalization, and diacritic handling.",
      },
      {
        type: "improved",
        text: "Categorized word pairs into Easy, Medium, Hard, and Fan Favorites banks.",
      },
      {
        type: "improved",
        text: "Playwright end-to-end multi-player test suite covering lobby creation, joining, and in-game voting cycles.",
      },
      {
        type: "fixed",
        text: "Seeded PRNG improvements ensuring fair, unpredictable word and role distribution across rounds.",
      },
    ],
  },
  {
    version: "v1.0.0",
    date: "September 2026",
    title: "Initial Declassification",
    summary:
      "Initial launch of Undercover: real-time zero-login social deduction party game for browser and mobile calls.",
    items: [
      {
        type: "new",
        text: "Zero-login real-time party gameplay powered by Cloudflare Durable Objects and WebSockets.",
      },
      {
        type: "new",
        text: "Instant 6-letter room code creation with Web Share API and offline QR code scan-to-join.",
      },
      {
        type: "new",
        text: "Bouncer mode with host approval gate and real-time knock-on-door notifications.",
      },
      {
        type: "new",
        text: "Complete round lifecycle: secret word delivery, discussion timer, simultaneous voting, and Mr. White final guess.",
      },
      {
        type: "new",
        text: "SQLite persistence layer with state hydration and recovery across Durable Object hibernation cycles.",
      },
    ],
  },
];

export const CURRENT_VERSION = PATCH_NOTES[0].version;
