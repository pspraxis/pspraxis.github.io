import { AQUA, GOLD, ICE } from "./kit";

/**
 * What each mission's Stage 08 scene is about: a short title and one line of
 * meaning shown on the card. Lines for unfinished work speak of the aim,
 * never of a result.
 */
export type Story = { scene: string; accent: string; title: string; line: string };

export const STORIES: Record<string, Story> = {
  "timed-lane-engine": {
    scene: "TimedLanes",
    accent: GOLD,
    title: "Keeping time",
    line: "Three lanes, each on its own clock, and one promise to keep: every bit arrives exactly when it said it would.",
  },
  sajag: {
    scene: "SajagShield",
    accent: AQUA,
    title: "Awake, so a home can sleep",
    line: "सजग means vigilant. Scams break on the shield before they reach the people inside.",
  },
  "av-zooming-sp-cup-2026": {
    scene: "VoiceBeam",
    accent: ICE,
    title: "One voice in the room",
    line: "Two microphones, eight centimetres apart, learning to choose the one person you came to hear.",
  },
  "rtl-libraries": {
    scene: "CellScript",
    accent: GOLD,
    title: "Craft, turned into code",
    line: "One command lays down thirty cells. The care went into the script, so every cell gets it.",
  },
  "ann-symbol-detection": {
    scene: "ScratchNet",
    accent: "#C9DAFE",
    title: "Learning, by hand",
    line: "No framework to lean on. Every weight and every gradient written out until the network reads + − × ÷.",
  },
  "air-purifier": {
    scene: "WaterCurtain",
    accent: AQUA,
    title: "Washing the air",
    line: "Air passes through falling water, the way it does in rain. The dust stays behind; cool, clean air comes out.",
  },
  "orbit-qec-decoder": {
    scene: "TorusCode",
    accent: "#B8E1FF",
    title: "Symmetry as speed",
    line: "On a ring of qubits one small pattern repeats all the way round. The aim: decode it once, shift it everywhere.",
  },
  "yolov3-tiny-fpga-accelerator": {
    scene: "FixedPointEyes",
    accent: ICE,
    title: "Seeing, in fixed point",
    line: "A small FPGA learning to see: every box drawn in 16-bit numbers, ten to nineteen times faster than the CPU beside it.",
  },
  "harvard-8bit-rtl-to-gdsii": {
    scene: "TwoRoads",
    accent: GOLD,
    title: "Two memories, two roads",
    line: "Instructions and data never share a road, so the core never waits for one to use the other.",
  },
  "pcb-power-electronics": {
    scene: "TwinRails",
    accent: AQUA,
    title: "One source, two clean rails",
    line: "Nine volts in; five and three-point-three out, each rail chosen with its own jumper.",
  },
  "shravan-hearing-aid": {
    scene: "ListeningSpiral",
    accent: "#E9D3A8",
    title: "Listen first",
    line: "Still a concept: a hearing aid that would test its wearer's ears with its own tones, then tune eight bands to fit them.",
  },
  "sc-cordic-radar-vital-signs": {
    scene: "CordicHeart",
    accent: AQUA,
    title: "A heartbeat, from a distance",
    line: "Shift, add, rotate. The aim is to read breath and pulse from radar phase without a single multiplier.",
  },
  "specax-approximate-fir": {
    scene: "MaskedTaps",
    accent: GOLD,
    title: "Imperfect, inside the line",
    line: "Cheaper multipliers whose error is planned, not hoped for, so the filter can still stay under its mask. Work in progress.",
  },
  "backprop-neural-network": {
    scene: "WalkBack",
    accent: "#C9DAFE",
    title: "Walking mistakes back",
    line: "The error travels back the way the signal came, and every connection it crosses learns a little. In progress.",
  },
};
