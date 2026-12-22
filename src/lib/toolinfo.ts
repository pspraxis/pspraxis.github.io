/**
 * Pop-up text for the toolchain chips on the Constellations page:
 * a one-line intro and where each tool or topic is actually used.
 * Keys must match the strings in src/lib/stack.ts.
 */

export interface UsedIn {
  label: string;
  href: string;
}

const W = {
  isvlsi: { label: "ISVLSI ’26 approximate adder", href: "/research#isvlsi-2026-approximate-rca" },
  compass: { label: "CoMPASS spectrum sensing", href: "/research#compass-wideband-sensing" },
  wss: { label: "Wideband spectrum sensing (ongoing)", href: "/research#approximate-dsp-filters" },
  cwss: { label: "Co-operative wideband sensing (ongoing)", href: "/research#approximate-restoring-divider" },
  specax: { label: "SpecAx approximate FIR (ongoing)", href: "/projects/specax-approximate-fir" },
  orbit: { label: "ORBIT QEC decoder (ongoing)", href: "/projects/orbit-qec-decoder" },
  sccordic: { label: "SC-CORDIC radar vital signs (ongoing)", href: "/projects/sc-cordic-radar-vital-signs" },
  harvard: { label: "8-bit Harvard RISC, RTL → GDSII", href: "/projects/harvard-8bit-rtl-to-gdsii" },
  cells: { label: "RTL Libraries: script-built cell library", href: "/projects/rtl-libraries" },
  tle: { label: "Timed-Lane Engine protocol ASIC (ongoing)", href: "/projects/timed-lane-engine" },
  ann: { label: "Neural nets from scratch (ANN · CNN · SNN)", href: "/projects/ann-symbol-detection" },
  yolo: { label: "YOLOv3-Tiny FPGA accelerator", href: "/projects/yolov3-tiny-fpga-accelerator" },
  av: { label: "Audio-visual zooming (SP Cup ’26)", href: "/projects/av-zooming-sp-cup-2026" },
  shravan: { label: "Shravan hearing aid", href: "/projects/shravan-hearing-aid" },
  pcb: { label: "TwinRail 5 V / 3.3 V supply", href: "/projects/pcb-power-electronics" },
  sajag: { label: "Sajag on-device threat detection", href: "/projects/sajag" },
  canvas: { label: "CANVAS Research Lab", href: "/timeline" },
  labs: { label: "Electronix Club workshops", href: "/timeline" },
  site: { label: "This website", href: "/" },
} satisfies Record<string, UsedIn>;

export const TOOL_INFO: Record<string, { intro: string; used: UsedIn[] }> = {
  // HDL & Code
  Verilog: { intro: "The hardware description language I write all my RTL in, from approximate adders to an 8192-point FFT.", used: [W.compass, W.isvlsi, W.harvard, W.tle] },
  SystemC: { intro: "A C++ library for modelling hardware at a higher level before committing to RTL.", used: [] },
  "C / C++": { intro: "Low-level code for HLS kernels, firmware and fast pre- and post-processing.", used: [W.yolo, W.shravan] },
  Python: { intro: "My modelling language: algorithm prototypes, bit-true references, sweeps and plots.", used: [W.av, W.sajag, W.compass, W.sccordic, W.specax, W.ann, W.tle] },
  MATLAB: { intro: "Signal-processing models and reference results to check RTL and firmware against.", used: [W.compass, W.shravan] },
  "8086 / 8051 Assembly": { intro: "Instruction-level programming on classic microprocessors and microcontrollers.", used: [] },
  "Bash / C-Shell": { intro: "Scripting the EDA flow: batch synthesis and place-and-route runs, and report parsing.", used: [W.harvard, W.compass, W.cells] },
  TypeScript: { intro: "Typed JavaScript. This portfolio is built with it on Next.js.", used: [W.site] },
  LaTeX: { intro: "Papers and reports in IEEE format.", used: [W.isvlsi, W.compass] },

  // EDA & Silicon Flow
  "Cadence Genus": { intro: "Logic synthesis: turns RTL into a 45 nm gate netlist with area, power and timing reports.", used: [W.isvlsi, W.harvard, W.compass] },
  "Cadence Innovus": { intro: "Place and route: floorplan, placement, clock tree and routing down to GDSII.", used: [W.harvard, W.compass] },
  "Cadence Virtuoso": { intro: "Transistor-level schematics and custom layout, driven by my own SKILL scripts.", used: [W.cells, W.canvas] },
  "Cadence Xcelium": { intro: "Fast RTL simulation for testbench runs.", used: [] },
  "Cadence Spectre": { intro: "Analog circuit simulation for transistor-level checks.", used: [W.cells] },
  "Conformal LEC": { intro: "Formal equivalence checking: proves the netlist still matches the RTL after synthesis.", used: [] },
  "GPDK045 (45 nm)": { intro: "Cadence's generic 45 nm process kit, the technology behind my ASIC numbers.", used: [W.isvlsi, W.harvard, W.compass, W.orbit, W.cells] },
  "Xilinx Vivado (ILA)": { intro: "FPGA synthesis and implementation, with live on-chip debug through the Integrated Logic Analyzer.", used: [W.compass, W.harvard, W.tle] },
  "Vitis / Vitis HLS": { intro: "High-level synthesis: C/C++ compiled into FPGA hardware.", used: [W.yolo] },
  "Intel Quartus Prime": { intro: "Intel's FPGA flow, used for fair cross-vendor resource comparisons.", used: [W.compass] },
  "Altium Designer": { intro: "Professional schematic and PCB design.", used: [W.pcb] },
  KiCad: { intro: "Open-source schematic and PCB design.", used: [W.pcb] },
  LTspice: { intro: "Quick analog and power-circuit simulation.", used: [W.pcb] },
  "Ansys Electronics": { intro: "Electromagnetic and RF simulation.", used: [] },

  // Hardware Targets
  "Xilinx ZCU104 (Zynq UltraScale+) / ZCU102": { intro: "Zynq UltraScale+ MPSoC boards. CoMPASS runs here at up to 307.6 MHz with live ILA capture.", used: [W.compass, W.orbit, W.sccordic, W.tle] },
  "ZedBoard (Zynq-7000)": { intro: "A Zynq-7000 board with ARM cores beside the FPGA fabric.", used: [W.yolo, W.tle] },
  "Nexys 4 DDR (Artix-7)": { intro: "An Artix-7 board for RTL bring-up and hands-on teaching.", used: [W.labs] },
  "Vicharak Shrike Lite FPGA": { intro: "A small, low-cost FPGA board made in India.", used: [W.labs] },
  "C-DAC Aries v3 (RISC-V)": { intro: "C-DAC's Indian RISC-V board: THEJAS32 SoC with a VEGA ET1031 RV32IM core at 100 MHz.", used: [W.shravan] },
  STM32F405: { intro: "An ARM Cortex-M4 microcontroller for real-time firmware.", used: [] },
  "Raspberry Pi 5 / Pi 4": { intro: "A Pi 4 (Cortex-A72) is Sajag's Home Hub: Wi-Fi hotspot, DNS blocking, checkers and Llama, fully offline.", used: [W.sajag] },
  ESP32: { intro: "A Wi-Fi microcontroller for connected sensors.", used: [] },

  // ML, DSP & Simulation Libraries
  NumPy: { intro: "The numerical core of my Python models.", used: [W.av, W.compass, W.specax, W.sccordic, W.ann] },
  "scikit-learn": { intro: "Classic machine-learning models and evaluation.", used: [W.sajag] },
  OpenCV: { intro: "Image and video processing.", used: [W.av, W.isvlsi, W.ann] },
  Librosa: { intro: "Audio analysis and feature extraction.", used: [W.av] },
  ExecuTorch: { intro: "PyTorch's runtime for running models on-device, here a quantised Llama 3.2 1B on Arm.", used: [W.sajag] },
  Scapy: { intro: "Packet capture and crafting in Python; Sajag's network monitor reads the same traffic as NFStream flows.", used: [W.sajag] },
  "Stim (QEC circuits)": { intro: "A fast simulator that builds the detector error model a QEC decoder runs on.", used: [W.orbit] },

  // Core Domains
  "Digital VLSI & RTL-to-GDSII": { intro: "Taking a design from RTL through synthesis and place and route to a layout: 45 nm with Cadence, 130 nm with the open-source LibreLane flow.", used: [W.harvard, W.compass, W.isvlsi, W.cells, W.tle] },
  "Approximate Computing": { intro: "Trading a sliver of accuracy for big savings in delay, area and power.", used: [W.isvlsi, W.specax] },
  "Computer Arithmetic · FFT · CORDIC": { intro: "Adders, multipliers, dividers, FFTs and CORDIC engines built for hardware.", used: [W.compass, W.harvard, W.sccordic] },
  "Sub-Nyquist & Wideband Sensing": { intro: "Sensing a wide spectrum while sampling far below the Nyquist rate.", used: [W.compass, W.wss, W.cwss] },
  "Radar Vital-Sign DSP": { intro: "Pulling breathing and heartbeat out of radar phase with a self-calibrating CORDIC.", used: [W.sccordic] },
  "Approximate FIR Filters": { intro: "Approximate filters that still meet their frequency mask, for a wearable ECG front end.", used: [W.specax] },
  "FPGA AI Acceleration": { intro: "Running neural networks fast and efficiently on FPGA fabric.", used: [W.yolo] },
  "Edge AI & On-Device LLMs": { intro: "Models that run fully offline on small Arm boards.", used: [W.sajag] },
  "Backprop & Spiking Neural Networks": { intro: "Backpropagation networks and spiking accelerators for EEG seizure prediction.", used: [W.ann, W.canvas] },
  "QEC Decoder Hardware": { intro: "Real-time decoders that keep a quantum computer's error correction up to speed.", used: [W.orbit] },
  "PCB Design": { intro: "From schematic to a working board, including power stages.", used: [W.pcb] },
};
