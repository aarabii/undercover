import { useEffect, useState } from "react";
import type { AvatarConfig } from "@game/types";
import {
  AVATAR_FALLBACK_URI,
  AVATAR_PLACEHOLDER_URI,
  getAvatarDataUri,
  loadAvatarStyle,
} from "@/lib/avatar";

/** The avatar's picture, with a same-size stand-in while its style is on the way. */
export function useAvatarDataUri(avatar: AvatarConfig): string {
  const [failedStyle, setFailedStyle] = useState<string | null>(null);
  const [, redraw] = useState(0);
  const uri = getAvatarDataUri(avatar);

  useEffect(() => {
    if (getAvatarDataUri(avatar)) return;
    let mounted = true;
    void loadAvatarStyle(avatar.style).then((ok) => {
      if (!mounted) return;
      setFailedStyle(ok ? null : avatar.style);
      redraw((n) => n + 1);
    });
    return () => {
      mounted = false;
    };
  }, [avatar]);

  return uri ?? (failedStyle === avatar.style ? AVATAR_FALLBACK_URI : AVATAR_PLACEHOLDER_URI);
}
