import type { SkyPalette } from "@/lib/gl/DeepFieldRenderer";

export interface SectorItem {
  id: string;
  /** Original stock film in /public/video, untouched (mp4 + jpg poster share the name) */
  video: string;
  index: string;
  spaceName: string;
  label: string;
  href: string;
  description: string;
  /** Accent for this sector, always from the warm accretion family. */
  color: string;
  /** Orbital index: which ring and where on it. */
  ring: 1 | 2 | 3;
  angleDeg: number;
  sizePx: number;
  /** The ambient sky behind this sector (linear RGB). */
  sky: SkyPalette;
}

const sky = (
  c1: [number, number, number],
  c2: [number, number, number],
  c3: [number, number, number],
  intensity = 1
): SkyPalette => ({ c1, c2, c3, intensity });

export const ORIGIN_SKY = sky([0.05, 0.03, 0.022], [0.3, 0.16, 0.09], [0.9, 0.55, 0.26], 0.9);

export const SECTORS: SectorItem[] = [
  {
    id: "about",
    video: "black_hole3",
    index: "01",
    spaceName: "Event Horizon",
    label: "About",
    href: "/about",
    description: "Who I am, past the point of no return.",
    color: "#E3B062",
    ring: 1,
    angleDeg: 20,
    sizePx: 14,
    sky: sky([0.06, 0.022, 0.014], [0.36, 0.13, 0.06], [1.0, 0.5, 0.2], 1.0),
  },
  {
    id: "skills",
    video: "space2",
    index: "02",
    spaceName: "Constellations",
    label: "Skills",
    href: "/skills",
    description: "A star chart of the tools I navigate by.",
    color: "#C9A27E",
    ring: 1,
    angleDeg: 140,
    sizePx: 12,
    sky: sky([0.04, 0.03, 0.04], [0.22, 0.13, 0.16], [0.78, 0.52, 0.45], 1.0),
  },
  {
    id: "projects",
    video: "chip",
    index: "03",
    spaceName: "Missions",
    label: "Projects",
    href: "/projects",
    description: "Silicon, signals and hardware I have flown.",
    color: "#D9822B",
    ring: 1,
    angleDeg: 260,
    sizePx: 18,
    sky: sky([0.05, 0.035, 0.02], [0.3, 0.19, 0.08], [0.95, 0.68, 0.32], 1.0),
  },
  {
    id: "research",
    video: "canvas_lab",
    index: "04",
    spaceName: "CANVAS Lab",
    label: "Research",
    href: "/research",
    description: "Papers, findings and open questions.",
    color: "#CDBB98",
    ring: 2,
    angleDeg: 60,
    sizePx: 13,
    sky: sky([0.035, 0.032, 0.03], [0.19, 0.16, 0.12], [0.82, 0.7, 0.52], 0.95),
  },
  {
    id: "articles",
    video: "thought_nebula",
    index: "05",
    spaceName: "Thought Nebula",
    label: "Articles",
    href: "/articles",
    description: "Articles on zero, infinity and the shape of time.",
    color: "#B97F76",
    ring: 2,
    angleDeg: 180,
    sizePx: 14,
    sky: sky([0.05, 0.022, 0.028], [0.34, 0.13, 0.13], [0.95, 0.58, 0.44], 1.05),
  },
  {
    id: "poems",
    video: "stardust",
    index: "06",
    spaceName: "Stardust",
    label: "Poems",
    href: "/poems",
    description: "Three poems, in Hindi and English.",
    color: "#C9968C",
    ring: 2,
    angleDeg: 300,
    sizePx: 11,
    sky: sky([0.04, 0.02, 0.035], [0.25, 0.1, 0.17], [0.9, 0.55, 0.58], 1.0),
  },
  {
    id: "timeline",
    video: "space_travelling",
    index: "07",
    spaceName: "Trajectory",
    label: "Experience",
    href: "/timeline",
    description: "The flight path so far.",
    color: "#C46F45",
    ring: 3,
    angleDeg: 12,
    sizePx: 12,
    sky: sky([0.05, 0.026, 0.016], [0.3, 0.14, 0.07], [0.95, 0.52, 0.3], 1.0),
  },
  {
    id: "memories",
    video: "worm_hole",
    index: "08",
    spaceName: "Time Capsule",
    label: "Memories",
    href: "/memories",
    description: "Photographs from along the timeline.",
    color: "#B8893F",
    ring: 3,
    angleDeg: 84,
    sizePx: 11,
    sky: sky([0.045, 0.035, 0.025], [0.26, 0.19, 0.11], [0.88, 0.7, 0.45], 0.95),
  },
  {
    id: "certificates",
    video: "certificates",
    index: "09",
    spaceName: "Achievements",
    label: "Certificates",
    href: "/certificates",
    description: "Credentials, awards and milestones.",
    color: "#E6C27A",
    ring: 3,
    angleDeg: 156,
    sizePx: 11,
    sky: sky([0.05, 0.04, 0.02], [0.3, 0.22, 0.09], [1.0, 0.8, 0.42], 0.95),
  },
  {
    id: "beyond-orbit",
    video: "beyond_orbit",
    index: "10",
    spaceName: "Beyond Orbit",
    label: "Hobbies",
    href: "/beyond-orbit",
    description: "Music, cinema, badminton and chess.",
    color: "#A8664F",
    ring: 3,
    angleDeg: 228,
    sizePx: 12,
    sky: sky([0.045, 0.025, 0.03], [0.27, 0.12, 0.12], [0.9, 0.5, 0.4], 1.0),
  },
  {
    id: "contact",
    video: "transmission",
    index: "11",
    spaceName: "Transmission",
    label: "Contact",
    href: "/contact",
    description: "Send a signal. I answer every one.",
    color: "#F1D6A6",
    ring: 3,
    angleDeg: 304,
    sizePx: 13,
    sky: sky([0.05, 0.03, 0.02], [0.32, 0.18, 0.09], [1.0, 0.66, 0.32], 1.0),
  },
];

export const PRIMARY_NAV_IDS = ["about", "skills", "projects", "research", "articles", "poems", "contact"];

export function sectorForPath(pathname: string): SectorItem | null {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/") return null;
  return SECTORS.find((s) => clean === s.href || clean.startsWith(`${s.href}/`)) ?? null;
}

export function getSector(id: string): SectorItem {
  const s = SECTORS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown sector ${id}`);
  return s;
}
