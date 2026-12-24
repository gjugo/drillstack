import { badges, type Tier } from "@/domain/rewards";
import { cn } from "@/lib/utils";

const star = "M26 14.5l3.5 7.6l8.3 1l-6.1 5.7l1.6 8.2l-7.3-4.1l-7.3 4.1l1.6-8.2l-6.1-5.7l8.3-1z";

/** From Monday to Sunday, like `badges`. */
const badgeArt = [
  { color: "fill-review", path: "M24 9c6 5 7 11 7 16l4 5v5l-6-3h-10l-6 3v-5l4-5c0-5 1-11 7-16zM22 35h4l-2 6z" },
  { color: "fill-mix", path: "M28 8L13 27h9l-3 14 16-20h-9z" },
  { color: "fill-success", path: "M8 36l11-20 6 10 4-6 11 16z" },
  { color: "fill-tutorial", path: "M16 12h16l7 9-15 18L9 21z" },
  { color: "fill-design", path: "M25 8c1 7 9 9 9 18a10 10 0 0 1-20 0c0-5 3-7 5-10c0 4 1 5 3 6c3-4 1-9 3-14z" },
  { color: "fill-code", path: "M12 33a12 12 0 0 1 24 0zM22.5 10h3v7h-3zM9 17l2.2-2.2 5 5-2.2 2.2zM39 17l-2.2-2.2-5 5 2.2 2.2zM8 36h32v3H8z" },
  { color: "fill-gold-deep", path: "M12 34l-2-16 8 6 6-11 6 11 8-6-2 16z" },
];

const metal: Record<Tier, { light: string; deep: string; line: string }> = {
  bronze: { light: "fill-bronze", deep: "fill-bronze-deep", line: "stroke-bronze-deep" },
  silver: { light: "fill-silver", deep: "fill-silver-deep", line: "stroke-silver-deep" },
  gold: { light: "fill-gold", deep: "fill-gold-deep", line: "stroke-gold-deep" },
};

const scallops = Array.from({ length: 73 }, (_, i) => {
  const angle = (i / 72) * Math.PI * 2;
  const radius = 21.6 + 1.5 * Math.cos(angle * 12);
  return `${i ? "L" : "M"}${(24 + radius * Math.cos(angle)).toFixed(1)} ${(24 + radius * Math.sin(angle)).toFixed(1)}`;
}).join("");

type Art = { isLocked?: boolean; className?: string };
const svg = ({ isLocked, className }: Art) => ({
  viewBox: "0 0 48 48",
  "aria-hidden": true,
  className: cn("size-14 shrink-0", isLocked && "opacity-35 grayscale", className),
});

/** The badge of a weekday, from 0 for Monday. */
export function BadgeArt({ weekday, ...art }: Art & { weekday: number }) {
  const { color, path } = badgeArt[weekday];
  return (
    <svg {...svg(art)}>
      <path d={`${scallops}z`} className={color} />
      <circle cx={24} cy={24} r={18.5} className="fill-none stroke-background/60" strokeWidth={1.2} />
      <path d={path} className="fill-background" transform="translate(24 24) scale(.72) translate(-24 -24)" />
    </svg>
  );
}

export const badgeName = (weekday: number) => badges[weekday];

export function MedalArt({ tier = "bronze", ...art }: Art & { tier?: Tier }) {
  const { light, deep } = metal[tier];
  return (
    <svg {...svg(art)}>
      <path d="M13 2h9l5 15h-8z" className="fill-review" />
      <path d="M35 2h-9l-5 15h8z" className="fill-destructive" />
      <circle cx={24} cy={31} r={14.5} className={deep} />
      <circle cx={24} cy={31} r={11.5} className={light} />
      <path d={star} className="fill-background" transform="translate(24 31) scale(.62) translate(-26 -26)" />
    </svg>
  );
}

export function TrophyArt({ tier = "bronze", ...art }: Art & { tier?: Tier }) {
  const { light, deep, line } = metal[tier];
  return (
    <svg {...svg(art)}>
      <path d="M12 9H5c0 9 4 14 10 15M36 9h7c0 9-4 14-10 15" className={cn("fill-none", line)} strokeWidth={3.2} strokeLinecap="round" />
      <path d="M11 5h26c0 13-3 23-13 23S11 18 11 5z" className={light} />
      <path d="M21.5 27h5v8h-5zM14 35h20v4H14zM11 39h26v6H11z" className={deep} />
      <path d={star} className="fill-background" transform="translate(24 15) scale(.6) translate(-26 -26)" />
    </svg>
  );
}

export function StarArt({ className }: { className?: string }) {
  return (
    <svg viewBox="13 12 26 26" aria-hidden className={cn("fill-gold", className)}>
      <path d={star} />
    </svg>
  );
}
