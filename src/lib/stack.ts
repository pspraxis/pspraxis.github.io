/** The toolchain, as plain lists. Edit here to update the Constellations page. */
export const STACK: { title: string; items: string[] }[] = [
  {
    title: "HDL & Code",
    items: ["Verilog", "SystemC", "C / C++", "Python", "MATLAB", "8086 / 8051 Assembly", "Bash / C-Shell", "TypeScript", "LaTeX"],
  },
  {
    title: "EDA & Silicon Flow",
    items: [
      "Cadence Genus",
      "Cadence Innovus",
      "Cadence Virtuoso",
      "Cadence Xcelium",
      "Cadence Spectre",
      "Conformal LEC",
      "GPDK045 (45 nm)",
      "Xilinx Vivado (ILA)",
      "Vitis / Vitis HLS",
      "Intel Quartus Prime",
      "Altium Designer",
      "KiCad",
      "LTspice",
      "Ansys Electronics",
    ],
  },
  {
    title: "Hardware Targets",
    items: [
      "Xilinx ZCU104 (Zynq UltraScale+) / ZCU102",
      "ZedBoard (Zynq-7000)",
      "Nexys 4 DDR (Artix-7)",
      "Vicharak Shrike Lite FPGA",
      "C-DAC Aries v3 (RISC-V)",
      "STM32F405",
      "Raspberry Pi 5 / Pi 4",
      "ESP32",
    ],
  },
  {
    title: "ML, DSP & Simulation Libraries",
    items: ["NumPy", "scikit-learn", "OpenCV", "Librosa", "ExecuTorch", "Scapy", "Stim (QEC circuits)"],
  },
  {
    title: "Core Domains",
    items: [
      "Digital VLSI & RTL-to-GDSII",
      "Approximate Computing",
      "Computer Arithmetic · FFT · CORDIC",
      "Sub-Nyquist & Wideband Sensing",
      "Radar Vital-Sign DSP",
      "Approximate FIR Filters",
      "FPGA AI Acceleration",
      "Edge AI & On-Device LLMs",
      "Backprop & Spiking Neural Networks",
      "QEC Decoder Hardware",
      "PCB Design",
    ],
  },
];
