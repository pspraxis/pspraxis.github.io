---
title: "Adaptive Multi-Coset and Phase-Zone Based Algorithm and Hardware Architecture for Cooperative Wideband-Spectrum Sensing"
status: "In Review"
venue: "IEEE ISCAS 2027 · under review · DVDT Lab, IIT Mandi"
date: "2026-08-31"
order: 2
note: "CoMPASS · with A. Kumar and R. Shrestha"
authors: "P. Singh, A. Kumar and R. Shrestha"
tags: ["Sub-Nyquist DSP", "Spectrum Sensing", "FFT", "CORDIC", "CFAR", "45nm CMOS", "ZCU104 FPGA"]
demo: "spectrum-sensing"
restricted: false
detailPage: false
specs: ["Pd 0.90 at −7.19 dB SNR", "+8.7 dB vs CWSS", "13 → 5 cosets · 2.61× less energy", "307.6 MHz on ZCU104", "45 nm · 5.086 mm² · 67.6 mW"]
abstract: "CoMPASS is a cooperative multicoset sub-Nyquist spectrum sensor taken from algorithm to 45 nm layout. A graded dynamic-coset ladder drops from 13 to 5 cosets as SNR rises, using 2.61× less energy per decision, and phase-zone recovery gives 8192× phase tolerance for 126 LUTs (+8.1 dB). It reaches Pd = 0.90 at −7.19 dB SNR, 8.7 dB ahead of the IEEE TCAS-II CWSS baseline. The Verilog datapath (8192-point radix-2² SDF FFT, CORDIC, Von Mises ROM CFAR) runs at 307.6 MHz on a ZCU104 and closes as 45 nm GDSII at 5.086 mm² and 67.6 mW, beating three published sensors on area-delay product by 1.2–9.2×."
---
