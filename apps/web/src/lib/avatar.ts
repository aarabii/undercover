import { Avatar, Style } from "@dicebear/core";
import loreleiUrl from "@dicebear/styles/lorelei.json?url";
import micahUrl from "@dicebear/styles/micah.json?url";
import openPeepsUrl from "@dicebear/styles/open-peeps.json?url";
import voxelArtUrl from "@dicebear/styles/voxel-art.json?url";
import adventurerUrl from "@dicebear/styles/adventurer.json?url";
import toonHeadUrl from "@dicebear/styles/toon-head.json?url";
import type { AvatarConfig } from "@game/types";

export const ALLOWED_AVATAR_STYLES = [
  { id: "lorelei", label: "Lorelei" },
  { id: "micah", label: "Micah" },
  { id: "openPeeps", label: "Open peeps" },
  { id: "voxelArt", label: "Voxel Art" },
  { id: "adventurer", label: "Adventurer" },
  { id: "toonHead", label: "Toon Head" },
] as const;

export type AllowedAvatarStyleId = (typeof ALLOWED_AVATAR_STYLES)[number]["id"];

// Fetched as files, not import()ed: browsers may remember a failed import for the
// life of the page, so it could never be retried.
const STYLE_URLS: Record<AllowedAvatarStyleId, string> = {
  lorelei: loreleiUrl,
  micah: micahUrl,
  openPeeps: openPeepsUrl,
  voxelArt: voxelArtUrl,
  adventurer: adventurerUrl,
  toonHead: toonHeadUrl,
};

const STYLE_MAP: Record<string, AllowedAvatarStyleId> = {
  lorelei: "lorelei",
  micah: "micah",
  openPeeps: "openPeeps",
  "open-peeps": "openPeeps",
  voxelArt: "voxelArt",
  "voxel-art": "voxelArt",
  adventurer: "adventurer",
  toonHead: "toonHead",
  "toon-head": "toonHead",
  // Graceful fallbacks for legacy stored avatars
  bottts: "lorelei",
  thumbs: "lorelei",
  shapes: "lorelei",
  identicon: "lorelei",
  pixelArt: "voxelArt",
  "pixel-art": "voxelArt",
  rings: "lorelei",
};

const svgUri = (body: string) =>
  `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;

export const AVATAR_PLACEHOLDER_URI = svgUri(`<circle cx="50" cy="50" r="40" fill="%23ded8ca"/>`);
export const AVATAR_FALLBACK_URI = svgUri(`<circle cx="50" cy="50" r="40" fill="%23facc15"/>`);

const loadedStyles = new Map<AllowedAvatarStyleId, Style>();
const pendingStyles = new Map<AllowedAvatarStyleId, Promise<boolean>>();
const avatarUriCache = new Map<string, string>();

const styleId = (key: string | undefined): AllowedAvatarStyleId => STYLE_MAP[key || "lorelei"] ?? "lorelei";

/** Fetches a style once, however many avatars ask. A failure is forgotten so the next call retries. */
export function loadAvatarStyle(key: string | undefined): Promise<boolean> {
  const id = styleId(key);
  if (loadedStyles.has(id)) return Promise.resolve(true);

  let pending = pendingStyles.get(id);
  if (!pending) {
    pending = fetch(STYLE_URLS[id])
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        loadedStyles.set(id, new Style((await response.json()) as any));
        return true;
      })
      .catch((err) => {
        console.warn(`Failed to load avatar style ${id}:`, err);
        return false;
      })
      .finally(() => pendingStyles.delete(id));
    pendingStyles.set(id, pending);
  }
  return pending;
}

/**
 * Renders an SVG data URI safely for use in <img> tags, or null until the style is loaded.
 * Result is cached in-memory by style, seed, and options.
 */
export function getAvatarDataUri(avatar: AvatarConfig): string | null {
  const styleKey = avatar.style || "lorelei";
  const seedKey = avatar.seed || "agent";
  const optionsKey = avatar.options ? JSON.stringify(avatar.options) : "";
  const cacheKey = `${styleKey}:${seedKey}:${optionsKey}`;

  const cached = avatarUriCache.get(cacheKey);
  if (cached) return cached;

  const styleDefinition = loadedStyles.get(styleId(styleKey));
  if (!styleDefinition) return null;

  try {
    const avatarInstance = new Avatar(styleDefinition, {
      seed: seedKey,
      ...avatar.options,
    });
    const uri = avatarInstance.toDataUri();
    avatarUriCache.set(cacheKey, uri);
    return uri;
  } catch (err) {
    console.error("Failed to render avatar:", err);
    return AVATAR_FALLBACK_URI;
  }
}

/**
 * Generates a random alphanumeric seed (up to 12 chars).
 */
export function generateRandomSeed(): string {
  return Math.random().toString(36).substring(2, 10);
}

// Most players keep the default style, so fetch it once the first screen is drawn.
if (typeof window !== "undefined") {
  const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 1000));
  idle(() => void loadAvatarStyle("lorelei"));
}
