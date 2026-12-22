import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { SceneProps } from "./kit";

type Scene = ComponentType<SceneProps>;
const d = (load: () => Promise<{ default: Scene }>) => dynamic(load, { ssr: false });

/**
 * One opening scene per project. A project added later only needs its own
 * scene file and a line here; without one it gets the generic die scene.
 */
export const SCENES: Record<string, Scene> = {
  "yolov3-tiny-fpga-accelerator": d(() => import("./scenes/YoloScene")),
  "orbit-qec-decoder": d(() => import("./scenes/OrbitScene")),
  "sc-cordic-radar-vital-signs": d(() => import("./scenes/CordicScene")),
  "specax-approximate-fir": d(() => import("./scenes/SpecaxScene")),
  "backprop-neural-network": d(() => import("./scenes/BackpropScene")),
  sajag: d(() => import("./scenes/SajagScene")),
  "harvard-8bit-rtl-to-gdsii": d(() => import("./scenes/LayoutScene")),
  "rtl-libraries": d(() => import("./scenes/CellScene")),
  "timed-lane-engine": d(() => import("./scenes/LaneScene")),
  "ann-symbol-detection": d(() => import("./scenes/NeuralScene")),
  "av-zooming-sp-cup-2026": d(() => import("./scenes/AvZoomScene")),
  "pcb-power-electronics": d(() => import("./scenes/PcbScene")),
  "shravan-hearing-aid": d(() => import("./scenes/ShravanScene")),
  "air-purifier": d(() => import("./scenes/AirScene")),
};

export const FALLBACK_SCENE: Scene = d(() => import("./scenes/LayoutScene"));
