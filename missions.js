(function (global) {
  'use strict';

  const MISSIONS = [
    {
      id: 'm1',
      number: 1,
      title: 'Mission 1: Capacitor Tuning',
      stationName: 'Classics AM',
      targetFreq_kHz: 710,
      freqTolerance_kHz: 6,
      minSIR: null,
      interferers: [],
      conceptTag: 'f₀ = 1 / (2π√LC) — Tuning C alone',
      brief:
        'Inductance L (200 μH) and Resistance R (25 Ω) are fixed on this receiver board. ' +
        'Adjust the variable Capacitor C until resonant frequency f₀ matches the 710 kHz station.',
      initial: { L_uH: 200, C_pF: 420, R_ohm: 25, V_rms: 10 },
      ranges: {
        L: { min: 100, max: 360, step: 1 },
        C: { min: 40, max: 500, step: 1 },
        R: { min: 10, max: 120, step: 1 }
      },
      locks: { L: true, C: false, R: true }
    },
    {
      id: 'm2',
      number: 2,
      title: 'Mission 2: Coupled L & C Balance',
      stationName: 'Coastal Weather Beacon',
      targetFreq_kHz: 1180,
      freqTolerance_kHz: 6,
      minSIR: null,
      interferers: [],
      conceptTag: 'Balancing L & C to hit X_L = X_C',
      brief:
        'This marine receiver uses a trimmer capacitor limited to 70–160 pF. ' +
        'With L = 320 μH, even minimum C cannot reach 1180 kHz! Adjust BOTH L and C so f₀ = 1180 kHz.',
      initial: { L_uH: 320, C_pF: 140, R_ohm: 20, V_rms: 10 },
      ranges: {
        L: { min: 80, max: 360, step: 1 },
        C: { min: 70, max: 160, step: 1 },
        R: { min: 10, max: 120, step: 1 }
      },
      locks: { L: false, C: false, R: true }
    },
    {
      id: 'm3',
      number: 3,
      title: 'Mission 3: Selectivity & Bandwidth',
      stationName: 'Deep Space Telemetry',
      targetFreq_kHz: 1000,
      freqTolerance_kHz: 5,
      minSIR: 4.5,
      interferers: [
        { freq_kHz: 1035, name: 'Static Jammer', strength: 1.0 }
      ],
      conceptTag: 'Quality Factor Q = (1/R)√(L/C) & Selectivity',
      brief:
        'A strong jammer at 1035 kHz is drowning out the 1000 kHz telemetry feed! ' +
        'Tune f₀ to 1000 kHz, then adjust Resistance R to sharpen Q and narrow bandwidth Δf until SIR ≥ 4.5×.',
      initial: { L_uH: 200, C_pF: 150, R_ohm: 95, V_rms: 10 },
      ranges: {
        L: { min: 100, max: 350, step: 1 },
        C: { min: 40, max: 350, step: 1 },
        R: { min: 10, max: 120, step: 1 }
      },
      locks: { L: false, C: false, R: false }
    },
    {
      id: 'm4',
      number: 4,
      title: 'Mission 4: Crowded Band Rescue',
      stationName: 'Hydrogen Line Beacon',
      targetFreq_kHz: 1420,
      freqTolerance_kHz: 5,
      minSIR: 4.8,
      interferers: [
        { freq_kHz: 1395, name: 'Lower Crosstalk', strength: 1.0 },
        { freq_kHz: 1445, name: 'Upper Crosstalk', strength: 1.0 }
      ],
      conceptTag: 'High-Q Isolation (R, L & C Mastery)',
      brief:
        'Two adjacent stations (±25 kHz) flank the weak 1420 kHz beacon. ' +
        'Lock f₀ onto 1420 kHz and maximize Q (lower R, higher L/C ratio) to achieve SIR ≥ 4.8×.',
      initial: { L_uH: 260, C_pF: 110, R_ohm: 80, V_rms: 10 },
      ranges: {
        L: { min: 100, max: 360, step: 1 },
        C: { min: 30, max: 300, step: 0.5 },
        R: { min: 10, max: 120, step: 1 }
      },
      locks: { L: false, C: false, R: false }
    },
    {
      id: 'sandbox',
      number: 5,
      isSandbox: true,
      title: 'Lab Sandbox: Open Spectrum',
      stationName: 'Signal Generator',
      targetFreq_kHz: 1000,
      freqTolerance_kHz: 5,
      minSIR: null,
      interferers: [],
      conceptTag: 'Free Exploration — Adjust f, L, C & R',
      brief:
        'Experiment freely across the AM band (500–1600 kHz). Notice how changing L or C shifts f₀, ' +
        'while changing R alters peak height and sharpness (Q) without shifting f₀.',
      initial: { L_uH: 200, C_pF: 127, R_ohm: 25, V_rms: 10 },
      ranges: {
        L: { min: 60, max: 400, step: 1 },
        C: { min: 30, max: 550, step: 1 },
        R: { min: 10, max: 150, step: 1 },
        F: { min: 500, max: 1600, step: 5 }
      },
      locks: { L: false, C: false, R: false }
    }
  ];

  global.ResonanceMissions = MISSIONS;
})(window);
