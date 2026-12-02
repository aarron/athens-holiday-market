import { createElement } from "react";
import {
  GhostIcon,
  CatIcon,
  RobotIcon,
  AlienIcon,
  OwlIcon,
  RocketIcon,
  CrownIcon,
  BalloonIcon,
  CookiesIcon,
  PizzaIcon,
  BunnyHatIcon,
  BugFaceIcon,
} from "@/components/icons";

const COLORS = ["#3f7d22", "#d21c96", "#17a898", "#f07f22", "#9c1c50", "#45bced"];

const AVATAR_ICONS = [
  GhostIcon,
  CatIcon,
  RobotIcon,
  AlienIcon,
  OwlIcon,
  RocketIcon,
  CrownIcon,
  BalloonIcon,
  CookiesIcon,
  PizzaIcon,
  BunnyHatIcon,
  BugFaceIcon,
];

function hash(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h;
}

export function avatarColor(seed: string) {
  return COLORS[hash(seed) % COLORS.length];
}

export function avatarIcon(seed: string) {
  // Offset the seed so the icon and color aren't picked in lockstep.
  return AVATAR_ICONS[hash(seed + "🎨") % AVATAR_ICONS.length];
}

/**
 * A staff member's avatar: a colored circle with a playful icon, both derived
 * from their email so it's the same everywhere (account menu, jury notes).
 */
export function UserAvatar({ email, size = 36 }: { email: string; size?: number }) {
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full text-white ring-1 ring-black/10"
      style={{ backgroundColor: avatarColor(email.toLowerCase()), width: size, height: size }}
    >
      {createElement(avatarIcon(email.toLowerCase()), { size: Math.round(size * 0.55), "aria-hidden": true })}
    </span>
  );
}
