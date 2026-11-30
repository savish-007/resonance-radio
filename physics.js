(function (global) {
  'use strict';

  const TWO_PI = 2 * Math.PI;

  /**
   * Computes complete series LCR circuit quantities at a given driving frequency.
   * All internal calculations use SI units (Hz, H, F, Ohm, V, A).
   *
   * @param {Object} params
   * @param {number} params.f_kHz - Driving/station frequency in kHz
   * @param {number} params.L_uH  - Inductance in microhenries (uH)
   * @param {number} params.C_pF  - Capacitance in picofarads (pF)
   * @param {number} params.R_ohm - Resistance in ohms
   * @param {number} [params.V_rms=10] - RMS source voltage in volts
   * @returns {Object} Full SI and display-friendly physics state
   */
  function computeLCRState({ f_kHz, L_uH, C_pF, R_ohm, V_rms = 10 }) {
    const f = Math.max(1e-3, f_kHz) * 1e3;       // Hz
    const L = Math.max(1e-6, L_uH) * 1e-6;       // H
    const C = Math.max(1e-6, C_pF) * 1e-12;      // F
    const R = Math.max(0.1, R_ohm);              // Ohm

    const X_L = TWO_PI * f * L;                  // Inductive reactance (Ohm)
    const X_C = 1 / (TWO_PI * f * C);            // Capacitive reactance (Ohm)
    const X_net = X_L - X_C;                     // Net reactance (Ohm)
    const Z = Math.hypot(R, X_net);              // Impedance (Ohm)

    const I_rms = V_rms / Z;                     // RMS current (A)
    const I_mA = I_rms * 1000;                   // RMS current (mA)
    const I_peak_A = V_rms / R;                  // Peak RMS current at resonance (A)
    const I_peak_mA = I_peak_A * 1000;           // Peak RMS current at resonance (mA)

    const f0_Hz = 1 / (TWO_PI * Math.sqrt(L * C));
    const f0_kHz = f0_Hz / 1000;

    const Q = (1 / R) * Math.sqrt(L / C);        // Quality factor
    const bandwidth_kHz = f0_kHz / Q;            // -3 dB bandwidth = f0 / Q = R / (2*pi*L*1000)

    const phaseRad = Math.atan2(X_net, R);
    const phaseDeg = (phaseRad * 180) / Math.PI;

    // Power factor / resonance match (1.0 at exact resonance where Z = R)
    const resonanceMatch = R / Z;

    // Regime classification based on X_L vs X_C
    const relDiff = Math.abs(X_L - X_C) / Math.max(X_L, X_C, 1);
    let regime = 'resonant';
    if (relDiff >= 0.005) {
      regime = X_L > X_C ? 'inductive' : 'capacitive';
    }

    return {
      f_kHz,
      f_Hz: f,
      L_uH,
      L_H: L,
      C_pF,
      C_F: C,
      R_ohm: R,
      V_rms,
      X_L,
      X_C,
      X_net,
      Z,
      I_rms,
      I_mA,
      I_peak_mA,
      f0_Hz,
      f0_kHz,
      Q,
      bandwidth_kHz,
      phaseDeg,
      resonanceMatch,
      regime
    };
  }

  /**
   * Generates a frequency-response curve I_rms(f) across [fMin_kHz, fMax_kHz].
   */
  function computeResonanceCurve({
    L_uH,
    C_pF,
    R_ohm,
    V_rms = 10,
    fMin_kHz = 400,
    fMax_kHz = 1750,
    steps = 300
  }) {
    const points = [];
    const span = fMax_kHz - fMin_kHz;
    for (let i = 0; i <= steps; i++) {
      const f_kHz = fMin_kHz + (span * i) / steps;
      const st = computeLCRState({ f_kHz, L_uH, C_pF, R_ohm, V_rms });
      points.push({
        f_kHz,
        I_mA: st.I_mA,
        Z: st.Z,
        X_L: st.X_L,
        X_C: st.X_C
      });
    }
    return points;
  }

  /**
   * Computes Signal-to-Interference metrics for a mission with optional interferers.
   */
  function computeReceptionMetrics(mission, { L_uH, C_pF, R_ohm, V_rms = 10 }) {
    const stationState = computeLCRState({
      f_kHz: mission.targetFreq_kHz,
      L_uH,
      C_pF,
      R_ohm,
      V_rms
    });

    const interferers = (mission.interferers || []).map((inf) => {
      const infState = computeLCRState({
        f_kHz: inf.freq_kHz,
        L_uH,
        C_pF,
        R_ohm,
        V_rms
      });
      const ratio = stationState.I_mA / Math.max(infState.I_mA * (inf.strength || 1), 1e-6);
      return {
        ...inf,
        I_mA: infState.I_mA,
        Z: infState.Z,
        sir: ratio
      };
    });

    const worstSIR = interferers.length
      ? Math.min(...interferers.map((i) => i.sir))
      : Infinity;

    // Clarity 0..100 combining resonance match and interference rejection
    const freqErr_kHz = Math.abs(stationState.f0_kHz - mission.targetFreq_kHz);
    const tuneScore = stationState.resonanceMatch; // 0..1
    let selectivityScore = 1;
    if (interferers.length && mission.minSIR) {
      selectivityScore = Math.min(1, worstSIR / mission.minSIR);
    }
    const clarityPct = Math.round(100 * tuneScore * selectivityScore);

    return {
      stationState,
      interferers,
      worstSIR,
      freqErr_kHz,
      clarityPct
    };
  }

  /**
   * Produces conceptual physics diagnostics explaining why the current tuning
   * succeeds or which parameter direction brings the circuit to resonance & selectivity.
   */
  function diagnoseTuning(mission, params, metrics) {
    const st = metrics.stationState;
    const fTarget = mission.targetFreq_kHz;
    const f0 = st.f0_kHz;
    const diff_kHz = f0 - fTarget;
    const tol_kHz = mission.freqTolerance_kHz || 8;

    const lockedL = mission.locks && mission.locks.L;
    const lockedC = mission.locks && mission.locks.C;
    const lockedR = mission.locks && mission.locks.R;

    let status = 'tuning'; // 'tuning' | 'selectivity' | 'ready'
    let badge = '';
    let headline = '';
    let explanation = '';
    let actionHint = '';

    if (Math.abs(diff_kHz) > tol_kHz) {
      if (f0 < fTarget) {
        // f_station > f0 -> above resonance -> inductive (X_L > X_C)
        badge = 'INDUCTIVE (X_L > X_C)';
        headline = `At ${fTarget} kHz, X_L (${st.X_L.toFixed(0)} Ω) > X_C (${st.X_C.toFixed(0)} Ω)`;
        explanation =
          `Your resonant peak f₀ = ${f0.toFixed(1)} kHz is BELOW the station (${fTarget} kHz), ` +
          `so the station drives the circuit ABOVE resonance where inductive reactance dominates and current lags voltage.`;
        if (lockedL && !lockedC) {
          actionHint = `Decrease Capacitance C to raise X_C and shift f₀ upward toward ${fTarget} kHz.`;
        } else if (lockedC && !lockedL) {
          actionHint = `Decrease Inductance L to lower X_L and shift f₀ upward toward ${fTarget} kHz.`;
        } else {
          actionHint = `Decrease C or L (since f₀ = 1/(2π√LC)) to raise f₀ up to ${fTarget} kHz.`;
        }
      } else {
        // f_station < f0 -> below resonance -> capacitive (X_C > X_L)
        badge = 'CAPACITIVE (X_C > X_L)';
        headline = `At ${fTarget} kHz, X_C (${st.X_C.toFixed(0)} Ω) > X_L (${st.X_L.toFixed(0)} Ω)`;
        explanation =
          `Your resonant peak f₀ = ${f0.toFixed(1)} kHz is ABOVE the station (${fTarget} kHz), ` +
          `so the station drives the circuit BELOW resonance where capacitive reactance dominates and current leads voltage.`;
        if (lockedL && !lockedC) {
          actionHint = `Increase Capacitance C to lower X_C and shift f₀ downward toward ${fTarget} kHz.`;
        } else if (lockedC && !lockedL) {
          actionHint = `Increase Inductance L to raise X_L and shift f₀ downward toward ${fTarget} kHz.`;
        } else {
          actionHint = `Increase C or L (since f₀ = 1/(2π√LC)) to lower f₀ down to ${fTarget} kHz.`;
        }
      }
    } else if (mission.minSIR && metrics.worstSIR < mission.minSIR) {
      status = 'selectivity';
      badge = 'BROAD BANDWIDTH (LOW Q)';
      headline = `f₀ matches ${fTarget} kHz, but adjacent interference is bleeding through!`;
      explanation =
        `X_L ≈ X_C at ${fTarget} kHz, yet Q = ${st.Q.toFixed(1)} gives a wide bandwidth ` +
        `Δf = ${st.bandwidth_kHz.toFixed(1)} kHz. Nearby stations still induce strong current (${metrics.worstSIR.toFixed(1)}× SIR, need ≥ ${mission.minSIR}×).`;
      actionHint = !lockedR
        ? `Lower Resistance R to raise Q = (1/R)√(L/C) and narrow Δf without shifting f₀.`
        : `Adjust L higher and C proportionally lower to boost √(L/C) and raise Q.`;
    } else {
      status = 'ready';
      badge = 'RESONANCE LOCKED (X_L ≈ X_C)';
      headline = `Minimum impedance Z ≈ R (${st.Z.toFixed(1)} Ω) at ${fTarget} kHz — Current Peaks!`;
      explanation =
        `At f = f₀ (${f0.toFixed(1)} kHz), X_L (${st.X_L.toFixed(0)} Ω) cancels X_C (${st.X_C.toFixed(0)} Ω), ` +
        `giving Z = ${st.Z.toFixed(1)} Ω, I_rms = ${st.I_mA.toFixed(1)} mA, and Q = ${st.Q.toFixed(1)}.` +
        (mission.minSIR ? ` Interferers rejected (${metrics.worstSIR.toFixed(1)}× SIR).` : '');
      actionHint = `Signal is crystal clear! Click "Lock Station" to complete this mission.`;
    }

    return { status, badge, headline, explanation, actionHint };
  }

  global.ResonancePhysics = {
    computeLCRState,
    computeResonanceCurve,
    computeReceptionMetrics,
    diagnoseTuning
  };
})(window);
