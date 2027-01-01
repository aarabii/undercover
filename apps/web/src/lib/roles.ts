import type { IconType } from "react-icons";
import { GiGhost, GiHoodedFigure, GiSpy } from "react-icons/gi";
import type { Role } from "@game/types";
import type { BadgeProps } from "@/components/ui/badge";
import type { Tone } from "@/components/ui/panel";

interface RoleLook {
  label: string;
  Icon: IconType;
  /** The strong colour, for icons, tags and bars. */
  fill: string;
  /** The softer one, for a large surface like the secret word. */
  tint: string;
  /** The glass a whole panel about this role is made of. */
  tone: Tone;
  badge: BadgeProps["variant"];
}

/** How each role looks, everywhere it appears. Mr. White is dashed, so no role relies on colour alone. */
export const ROLES: Record<Role, RoleLook> = {
  CIVILIAN: {
    label: "Civilian",
    Icon: GiSpy,
    fill: "bg-amber-base",
    tint: "bg-amber-tint",
    tone: "amber",
    badge: "amber",
  },
  UNDERCOVER: {
    label: "Undercover",
    Icon: GiHoodedFigure,
    fill: "bg-sky-base",
    tint: "bg-sky-tint",
    tone: "sky",
    badge: "sky",
  },
  MR_WHITE: {
    label: "Mr. White",
    Icon: GiGhost,
    fill: "bg-paper border-dashed",
    tint: "bg-paper",
    tone: "blank",
    badge: "blank",
  },
};
