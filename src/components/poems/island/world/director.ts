/**
 * What the page tells the scene and what the scene tells the page. A plain
 * object, read every frame, so moving the view never re-renders React.
 */

export type Command =
  | { to: "whole" }
  | { to: "place"; id: string }
  | { to: "ground"; x: number; z: number };

export type Mode = "orbit" | "stand" | "fly";

export const TIMES = [
  { id: "dawn", name: "Dawn", hour: 6.55 },
  { id: "day", name: "Day", hour: 10.6 },
  { id: "dusk", name: "Dusk", hour: 18.45 },
  { id: "night", name: "Night", hour: 22.4 },
] as const;

export class Director {
  /** time of day, 0..24 */
  hour = 18.5;
  /** time passes by itself */
  auto = true;
  /** hour the clock is racing toward, or null */
  goal: number | null = null;
  /** snowfall asked for, and the amount in the air right now */
  snow = 0.5;
  still = false;

  mode: Mode = "orbit";
  place: string | null = null;
  command: Command | null = null;
  /** true once the first shot has played */
  arrived = false;

  /** drag in pixels since the last frame */
  dragX = 0;
  dragY = 0;
  dragging = false;
  /** pointer in the stage, pixels; null when it is elsewhere */
  pointer: { x: number; y: number } | null = null;
  click: { x: number; y: number } | null = null;
  keys = new Set<string>();

  /** lantern under the pointer or focused on the page */
  hot: { current: number | null } = { current: null };
  hotLabel: number | null = null;

  /** for the sound: metres to the waterfall, 0..1 night */
  fallDistance = 90;
  night = 0;

  onChange: (() => void) | null = null;
  onOpen: ((i: number) => void) | null = null;

  /** where the visitor was standing, kept while they read a poem */
  pose: { x: number; z: number; yaw: number; pitch: number } | null = null;

  setTime(hour: number) {
    this.goal = hour;
    this.auto = false;
  }

  tick(dt: number) {
    if (this.goal !== null) {
      // always runs forward, like a time lapse
      let left = (this.goal - this.hour + 24) % 24;
      if (left > 23.9) left = 0;
      const step = this.still ? left : Math.min(left, dt * Math.min(5, 0.25 + left * 1.6));
      this.hour = (this.hour + step) % 24;
      if (left - step < 0.01) this.goal = null;
    } else if (this.auto && !this.still) {
      // twilight and day pass at an easy pace, the night lingers
      const speed = this.hour > 20 || this.hour < 4.5 ? 0.035 : 0.075;
      this.hour = (this.hour + dt * speed) % 24;
    }
  }
}
