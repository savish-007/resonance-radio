(function (global) {
  'use strict';

  const Physics = global.ResonancePhysics;
  const MISSIONS = global.ResonanceMissions;
  const AudioEngine = new global.RadioAudioEngine();

  const BAND_MIN_KHZ = 450;
  const BAND_MAX_KHZ = 1650;
  const DIAL_MIN_KHZ = 500;
  const DIAL_MAX_KHZ = 1600;
  const GRAPH_MAX_MA = 1100;

  const state = {
    missionIdx: 0,
    L_uH: 200,
    C_pF: 420,
    R_ohm: 25,
    V_rms: 10,
    sandboxFreq_kHz: 1000,
    completedIds: new Set(),
    probeFreq_kHz: null
  };

  // DOM Cache
  const els = {
    missionTabs: document.getElementById('missionTabs'),
    clearedCount: document.getElementById('clearedCount'),
    missionTag: document.getElementById('missionTag'),
    missionTargetBadge: document.getElementById('missionTargetBadge'),
    missionSirBadge: document.getElementById('missionSirBadge'),
    missionTitle: document.getElementById('missionTitle'),
    missionBrief: document.getElementById('missionBrief'),
    clarityPct: document.getElementById('clarityPct'),
    clarityBar: document.getElementById('clarityBar'),
    clarityBarWrap: document.getElementById('clarityBarWrap'),
    sirReadout: document.getElementById('sirReadout'),
    legendInterferer: document.getElementById('legendInterferer'),

    curveCanvas: document.getElementById('curveCanvas'),
    probeTooltip: document.getElementById('probeTooltip'),

    dialF0: document.getElementById('dialF0'),
    dialDelta: document.getElementById('dialDelta'),
    dialTicks: document.getElementById('dialTicks'),
    dialBwBand: document.getElementById('dialBwBand'),
    dialInterferers: document.getElementById('dialInterferers'),
    dialTargetPin: document.getElementById('dialTargetPin'),
    dialNeedle: document.getElementById('dialNeedle'),

    controlRowF: document.getElementById('controlRowF'),
    controlRowL: document.getElementById('controlRowL'),
    controlRowC: document.getElementById('controlRowC'),
    controlRowR: document.getElementById('controlRowR'),
    sliderF: document.getElementById('sliderF'),
    sliderL: document.getElementById('sliderL'),
    sliderC: document.getElementById('sliderC'),
    sliderR: document.getElementById('sliderR'),
    valF: document.getElementById('valF'),
    valL: document.getElementById('valL'),
    valC: document.getElementById('valC'),
    valR: document.getElementById('valR'),
    lockL: document.getElementById('lockL'),
    lockC: document.getElementById('lockC'),
    lockR: document.getElementById('lockR'),

    btnLock: document.getElementById('btnLock'),
    btnReset: document.getElementById('btnReset'),

    evalFreqLabel: document.getElementById('evalFreqLabel'),
    regimePill: document.getElementById('regimePill'),
    wirePulse: document.getElementById('wirePulse'),
    svgLabelR: document.getElementById('svgLabelR'),
    svgLabelL: document.getElementById('svgLabelL'),
    svgLabelC: document.getElementById('svgLabelC'),
    svgLabelI: document.getElementById('svgLabelI'),

    metXL: document.getElementById('metXL'),
    metXC: document.getElementById('metXC'),
    metZ: document.getElementById('metZ'),
    metI: document.getElementById('metI'),
    metQ: document.getElementById('metQ'),
    metBW: document.getElementById('metBW'),
    phaseReadout: document.getElementById('phaseReadout'),
    balanceMarker: document.getElementById('balanceMarker'),

    diagnosticPanel: document.getElementById('diagnosticPanel'),
    diagBadge: document.getElementById('diagBadge'),
    diagF0Small: document.getElementById('diagF0Small'),
    diagHeadline: document.getElementById('diagHeadline'),
    diagExplanation: document.getElementById('diagExplanation'),
    diagHint: document.getElementById('diagHint'),

    btnAudio: document.getElementById('btnAudio'),
    audioIcon: document.getElementById('audioIcon'),
    audioLabel: document.getElementById('audioLabel'),

    btnFormulas: document.getElementById('btnFormulas'),
    btnCloseFormulas: document.getElementById('btnCloseFormulas'),
    formulaDrawer: document.getElementById('formulaDrawer'),
    liveFormulaXL: document.getElementById('liveFormulaXL'),
    liveFormulaXC: document.getElementById('liveFormulaXC'),
    liveFormulaZ: document.getElementById('liveFormulaZ'),
    liveFormulaF0: document.getElementById('liveFormulaF0'),
    liveFormulaI: document.getElementById('liveFormulaI'),
    liveFormulaQ: document.getElementById('liveFormulaQ'),

    btnHelp: document.getElementById('btnHelp'),
    helpModal: document.getElementById('helpModal'),
    btnCloseHelp: document.getElementById('btnCloseHelp'),
    btnStartPlaying: document.getElementById('btnStartPlaying'),

    victoryModal: document.getElementById('victoryModal'),
    victoryTitle: document.getElementById('victoryTitle'),
    victorySummary: document.getElementById('victorySummary'),
    victoryStats: document.getElementById('victoryStats'),
    btnCloseVictory: document.getElementById('btnCloseVictory'),
    btnStayHere: document.getElementById('btnStayHere'),
    btnNextMission: document.getElementById('btnNextMission')
  };

  function getActiveMission() {
    const base = MISSIONS[state.missionIdx];
    if (base.isSandbox) {
      return { ...base, targetFreq_kHz: state.sandboxFreq_kHz };
    }
    return base;
  }

  function buildDialTicks() {
    els.dialTicks.innerHTML = '';
    for (let f = DIAL_MIN_KHZ; f <= DIAL_MAX_KHZ; f += 50) {
      const pct = ((f - DIAL_MIN_KHZ) / (DIAL_MAX_KHZ - DIAL_MIN_KHZ)) * 100;
      const isMajor = f % 200 === 0 || f === 500 || f === 1600;
      const tick = document.createElement('div');
      tick.className = 'dial-tick' + (isMajor ? ' major' : '');
      tick.style.left = pct + '%';
      els.dialTicks.appendChild(tick);

      if (isMajor) {
        const lbl = document.createElement('div');
        lbl.className = 'dial-tick-label';
        lbl.style.left = pct + '%';
        lbl.textContent = f;
        els.dialTicks.appendChild(lbl);
      }
    }
  }

  function renderMissionTabs() {
    els.missionTabs.innerHTML = '';
    const totalGraded = MISSIONS.filter((m) => !m.isSandbox).length;
    els.clearedCount.textContent = `${state.completedIds.size} / ${totalGraded}`;

    MISSIONS.forEach((m, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isDone = state.completedIds.has(m.id);
      const isActive = idx === state.missionIdx;
      btn.className =
        'mission-tab' +
        (isActive ? ' active' : '') +
        (isDone ? ' completed' : '') +
        (m.isSandbox ? ' sandbox-tab' : '');

      const prefix = m.isSandbox ? '🧪 ' : isDone ? '✓ ' : `M${m.number}: `;
      const shortName = m.isSandbox
        ? 'Lab Sandbox'
        : m.title.replace(/^Mission \d+:\s*/, '');
      btn.textContent = prefix + shortName;
      btn.addEventListener('click', () => loadMission(idx));
      els.missionTabs.appendChild(btn);
    });
  }

  function configureSlider(slider, rangeObj, value, locked, rowEl, lockPill, paramKey) {
    slider.min = rangeObj.min;
    slider.max = rangeObj.max;
    slider.step = rangeObj.step;
    slider.value = value;
    slider.disabled = Boolean(locked);

    if (rowEl) rowEl.classList.toggle('is-locked', Boolean(locked));
    if (lockPill) lockPill.classList.toggle('hidden', !locked);

    document.querySelectorAll(`.nudge-btn[data-param="${paramKey}"]`).forEach((btn) => {
      btn.disabled = Boolean(locked);
    });
  }

  function loadMission(idx) {
    state.missionIdx = idx;
    const m = MISSIONS[idx];

    state.L_uH = m.initial.L_uH;
    state.C_pF = m.initial.C_pF;
    state.R_ohm = m.initial.R_ohm;
    state.V_rms = m.initial.V_rms || 10;
    if (m.isSandbox) {
      state.sandboxFreq_kHz = m.targetFreq_kHz;
    }

    // Configure sliders & locks
    els.controlRowF.classList.toggle('hidden', !m.isSandbox);
    if (m.isSandbox && m.ranges.F) {
      configureSlider(els.sliderF, m.ranges.F, state.sandboxFreq_kHz, false, els.controlRowF, null, 'F');
    }
    configureSlider(els.sliderL, m.ranges.L, state.L_uH, m.locks.L, els.controlRowL, els.lockL, 'L');
    configureSlider(els.sliderC, m.ranges.C, state.C_pF, m.locks.C, els.controlRowC, els.lockC, 'C');
    configureSlider(els.sliderR, m.ranges.R, state.R_ohm, m.locks.R, els.controlRowR, els.lockR, 'R');

    // Mission briefing UI
    els.missionTag.textContent = m.conceptTag;
    els.missionTitle.textContent = m.title;
    els.missionBrief.textContent = m.brief;
    els.missionSirBadge.classList.toggle('hidden', !m.minSIR);
    if (m.minSIR) {
      els.missionSirBadge.textContent = `Required SIR ≥ ${m.minSIR}×`;
    }
    els.legendInterferer.classList.toggle('hidden', !m.interferers || m.interferers.length === 0);

    // Lock button visibility in sandbox
    els.btnLock.classList.toggle('hidden', Boolean(m.isSandbox));

    renderMissionTabs();
    updateAll();
  }

  function updateDial(mission, st) {
    const clampPct = (f) =>
      Math.max(0, Math.min(100, ((f - DIAL_MIN_KHZ) / (DIAL_MAX_KHZ - DIAL_MIN_KHZ)) * 100));

    els.dialTargetPin.style.left = clampPct(mission.targetFreq_kHz) + '%';
    els.dialNeedle.style.left = clampPct(st.f0_kHz) + '%';

    // Bandwidth band around f0
    const bwLeft = clampPct(st.f0_kHz - st.bandwidth_kHz / 2);
    const bwRight = clampPct(st.f0_kHz + st.bandwidth_kHz / 2);
    els.dialBwBand.style.left = bwLeft + '%';
    els.dialBwBand.style.width = Math.max(0.5, bwRight - bwLeft) + '%';

    // Interferer pins
    els.dialInterferers.innerHTML = '';
    (mission.interferers || []).forEach((inf) => {
      const pin = document.createElement('div');
      pin.className = 'dial-int-pin';
      pin.style.left = clampPct(inf.freq_kHz) + '%';
      pin.title = `${inf.name} (${inf.freq_kHz} kHz)`;
      els.dialInterferers.appendChild(pin);
    });

    els.dialF0.textContent = `${st.f0_kHz.toFixed(1)} kHz`;
    const diff = st.f0_kHz - mission.targetFreq_kHz;
    const sign = diff >= 0 ? '+' : '';
    els.dialDelta.textContent = `(${sign}${diff.toFixed(1)} kHz from target)`;
  }

  function updateFormulaLive(st) {
    els.liveFormulaXL.textContent =
      `2π(${st.f_kHz}×10³)(${st.L_uH}×10⁻⁶) = ${st.X_L.toFixed(1)} Ω`;
    els.liveFormulaXC.textContent =
      `1 / [2π(${st.f_kHz}×10³)(${st.C_pF}×10⁻¹²)] = ${st.X_C.toFixed(1)} Ω`;
    els.liveFormulaZ.textContent =
      `√[${st.R_ohm}² + (${st.X_L.toFixed(0)} − ${st.X_C.toFixed(0)})²] = ${st.Z.toFixed(1)} Ω`;
    els.liveFormulaF0.textContent =
      `1 / [2π√(${st.L_uH}×10⁻⁶ · ${st.C_pF}×10⁻¹²)] = ${st.f0_kHz.toFixed(1)} kHz`;
    els.liveFormulaI.textContent =
      `${st.V_rms.toFixed(1)} V / ${st.Z.toFixed(1)} Ω = ${st.I_mA.toFixed(1)} mA`;
    els.liveFormulaQ.textContent =
      `Q = ${st.Q.toFixed(1)}  |  Δf = ${st.f0_kHz.toFixed(1)} / ${st.Q.toFixed(1)} = ${st.bandwidth_kHz.toFixed(1)} kHz`;
  }

  function drawResonanceGraph(mission, st, metrics) {
    const canvas = els.curveCanvas;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dpr = global.devicePixelRatio || 1;
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = rect.height;
    const pad = { top: 24, right: 20, bottom: 38, left: 54 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    ctx.clearRect(0, 0, W, H);

    const xOf = (f) => pad.left + ((f - BAND_MIN_KHZ) / (BAND_MAX_KHZ - BAND_MIN_KHZ)) * plotW;
    const yOf = (iMa) => pad.top + plotH - (Math.min(GRAPH_MAX_MA, Math.max(0, iMa)) / GRAPH_MAX_MA) * plotH;

    // Gridlines
    ctx.strokeStyle = 'rgba(55, 79, 122, 0.35)';
    ctx.lineWidth = 1;
    ctx.font = '11px Consolas, monospace';
    ctx.fillStyle = '#7f93b5';

    for (let iVal = 0; iVal <= 1000; iVal += 200) {
      const y = yOf(iVal);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(iVal), pad.left - 8, y);
    }

    for (let fVal = 500; fVal <= 1600; fVal += 150) {
      const x = xOf(fVal);
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(String(fVal), x, pad.top + plotH + 8);
    }

    // Axis Labels
    ctx.fillStyle = '#98a9c6';
    ctx.font = '11px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Frequency f (kHz)', pad.left + plotW / 2, H - 14);

    ctx.save();
    ctx.translate(14, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Current I_rms (mA)', 0, 0);
    ctx.restore();

    // Shaded -3 dB Bandwidth around f0
    const bwStart = Math.max(BAND_MIN_KHZ, st.f0_kHz - st.bandwidth_kHz / 2);
    const bwEnd = Math.min(BAND_MAX_KHZ, st.f0_kHz + st.bandwidth_kHz / 2);
    if (bwEnd > bwStart) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.11)';
      ctx.fillRect(xOf(bwStart), pad.top, xOf(bwEnd) - xOf(bwStart), plotH);
    }

    // Compute curve
    const pts = Physics.computeResonanceCurve({
      L_uH: state.L_uH,
      C_pF: state.C_pF,
      R_ohm: state.R_ohm,
      V_rms: state.V_rms,
      fMin_kHz: BAND_MIN_KHZ,
      fMax_kHz: BAND_MAX_KHZ,
      steps: 320
    });

    // Curve area fill
    ctx.beginPath();
    pts.forEach((p, idx) => {
      const x = xOf(p.f_kHz);
      const y = yOf(p.I_mA);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(xOf(BAND_MAX_KHZ), pad.top + plotH);
    ctx.lineTo(xOf(BAND_MIN_KHZ), pad.top + plotH);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.32)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.02)');
    ctx.fillStyle = grad;
    ctx.fill();

    // Curve stroke
    ctx.beginPath();
    pts.forEach((p, idx) => {
      const x = xOf(p.f_kHz);
      const y = yOf(p.I_mA);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Interferer lines & dots
    metrics.interferers.forEach((inf) => {
      if (inf.freq_kHz < BAND_MIN_KHZ || inf.freq_kHz > BAND_MAX_KHZ) return;
      const xi = xOf(inf.freq_kHz);
      const yi = yOf(inf.I_mA);

      ctx.strokeStyle = 'rgba(244, 63, 94, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xi, pad.top);
      ctx.lineTo(xi, pad.top + plotH);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(xi, yi, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`INT ${inf.freq_kHz}`, xi, pad.top + 10);
    });

    // Target station line & dot
    const xt = xOf(mission.targetFreq_kHz);
    const yt = yOf(st.I_mA);
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xt, pad.top);
    ctx.lineTo(xt, pad.top + plotH);
    ctx.stroke();

    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(xt, yt, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 11px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${mission.targetFreq_kHz} kHz`, xt, pad.top - 9);

    // Resonant peak f0 dashed marker
    if (st.f0_kHz >= BAND_MIN_KHZ && st.f0_kHz <= BAND_MAX_KHZ) {
      const x0 = xOf(st.f0_kHz);
      const y0 = yOf(st.I_peak_mA);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(x0, pad.top);
      ctx.lineTo(x0, pad.top + plotH);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(x0, y0, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = 'bold 10.5px Consolas, monospace';
      ctx.textAlign = x0 > W - 90 ? 'right' : 'left';
      ctx.fillText(`f₀=${st.f0_kHz.toFixed(0)}`, x0 + (x0 > W - 90 ? -6 : 6), Math.max(pad.top + 14, y0 - 8));
    }

    // Interactive probe crosshair
    if (state.probeFreq_kHz !== null) {
      const xp = xOf(state.probeFreq_kHz);
      const probeSt = Physics.computeLCRState({
        f_kHz: state.probeFreq_kHz,
        L_uH: state.L_uH,
        C_pF: state.C_pF,
        R_ohm: state.R_ohm,
        V_rms: state.V_rms
      });
      const yp = yOf(probeSt.I_mA);

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xp, pad.top);
      ctx.lineTo(xp, pad.top + plotH);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(xp, yp, 4.5, 0, Math.PI * 2);
      ctx.fill();

      const regLabel =
        probeSt.regime === 'resonant'
          ? 'Resonant (X_L ≈ X_C)'
          : probeSt.regime === 'inductive'
          ? 'Inductive (X_L > X_C)'
          : 'Capacitive (X_C > X_L)';

      els.probeTooltip.innerHTML =
        `f = ${probeSt.f_kHz.toFixed(0)} kHz (${regLabel})<br>` +
        `X_L = ${probeSt.X_L.toFixed(0)} Ω | X_C = ${probeSt.X_C.toFixed(0)} Ω<br>` +
        `Z = ${probeSt.Z.toFixed(1)} Ω | I = ${probeSt.I_mA.toFixed(1)} mA`;
      els.probeTooltip.classList.remove('hidden');
    } else {
      els.probeTooltip.classList.add('hidden');
    }

    ctx.restore();
  }

  function updateAll() {
    const mission = getActiveMission();
    const params = {
      L_uH: state.L_uH,
      C_pF: state.C_pF,
      R_ohm: state.R_ohm,
      V_rms: state.V_rms
    };

    const metrics = Physics.computeReceptionMetrics(mission, params);
    const st = metrics.stationState;
    const diag = Physics.diagnoseTuning(mission, params, metrics);

    // Slider numeric labels
    els.valF.textContent = `${state.sandboxFreq_kHz} kHz`;
    els.valL.textContent = `${state.L_uH} μH`;
    els.valC.textContent = `${state.C_pF} pF`;
    els.valR.textContent = `${state.R_ohm} Ω`;

    // Target badge & clarity meter
    els.missionTargetBadge.textContent =
      mission.isSandbox
        ? `Probe Signal: ${mission.targetFreq_kHz} kHz`
        : `Target: ${mission.targetFreq_kHz} kHz (${mission.stationName})`;

    els.clarityPct.textContent = `${metrics.clarityPct}%`;
    els.clarityBar.style.width = `${metrics.clarityPct}%`;
    els.clarityBarWrap.setAttribute('aria-valuenow', String(metrics.clarityPct));

    if (mission.minSIR) {
      els.sirReadout.textContent =
        `SIR: ${metrics.worstSIR.toFixed(2)}× (need ≥ ${mission.minSIR}×) • Δf: ${st.bandwidth_kHz.toFixed(1)} kHz`;
    } else {
      els.sirReadout.textContent =
        `|f₀ − f_station| = ${metrics.freqErr_kHz.toFixed(1)} kHz • Δf = ${st.bandwidth_kHz.toFixed(1)} kHz`;
    }

    // Telemetry & SVG Schematic
    els.evalFreqLabel.textContent = `${mission.targetFreq_kHz} kHz`;
    els.svgLabelR.textContent = `R = ${state.R_ohm} Ω`;
    els.svgLabelL.textContent = `L = ${state.L_uH} μH`;
    els.svgLabelC.textContent = `C = ${state.C_pF} pF`;
    els.svgLabelI.textContent = `I = ${st.I_mA.toFixed(1)} mA`;

    // Flow animation speed reflects current
    const dur = Math.max(0.28, Math.min(2.4, 2.2 - (st.I_mA / 600) * 1.8));
    els.wirePulse.style.animationDuration = `${dur.toFixed(2)}s`;
    els.wirePulse.style.opacity = String(Math.min(1, 0.25 + st.resonanceMatch * 0.75));

    // Regime pill
    els.regimePill.className = 'regime-pill';
    if (st.regime === 'resonant') {
      els.regimePill.classList.add('regime-resonant');
      els.regimePill.textContent = 'RESONANT (X_L ≈ X_C)';
    } else if (st.regime === 'inductive') {
      els.regimePill.classList.add('regime-inductive');
      els.regimePill.textContent = 'INDUCTIVE (X_L > X_C)';
    } else {
      els.regimePill.classList.add('regime-capacitive');
      els.regimePill.textContent = 'CAPACITIVE (X_C > X_L)';
    }

    // 6-Metric grid
    els.metXL.textContent = `${st.X_L.toFixed(1)} Ω`;
    els.metXC.textContent = `${st.X_C.toFixed(1)} Ω`;
    els.metZ.textContent = `${st.Z.toFixed(1)} Ω`;
    els.metI.textContent = `${st.I_mA.toFixed(1)} mA`;
    els.metQ.textContent = st.Q.toFixed(1);
    els.metBW.textContent = `${st.bandwidth_kHz.toFixed(1)} kHz`;

    // Phase & reactance balance bar (-90 deg capacitive -> 0% | 0 deg -> 50% | +90 deg inductive -> 100%)
    const phasePct = 50 + (st.phaseDeg / 90) * 48;
    els.balanceMarker.style.left = `${Math.max(4, Math.min(96, phasePct))}%`;
    const phasePrefix = st.phaseDeg > 0.5 ? '+' : '';
    els.phaseReadout.textContent = `Phase φ = ${phasePrefix}${st.phaseDeg.toFixed(1)}°`;

    // Diagnostic Panel
    els.diagnosticPanel.className = `panel diagnostic-panel diag-${diag.status}`;
    els.diagBadge.textContent = diag.badge;
    els.diagF0Small.textContent = `f₀ = ${st.f0_kHz.toFixed(1)} kHz`;
    els.diagHeadline.textContent = diag.headline;
    els.diagExplanation.textContent = diag.explanation;
    els.diagHint.textContent = diag.actionHint;

    els.btnLock.classList.toggle('btn-ready', diag.status === 'ready');

    updateDial(mission, st);
    updateFormulaLive(st);
    drawResonanceGraph(mission, st, metrics);
    AudioEngine.updateReception(metrics.clarityPct, mission.targetFreq_kHz);
  }

  function handleLockStation() {
    const mission = getActiveMission();
    if (mission.isSandbox) return;

    const params = {
      L_uH: state.L_uH,
      C_pF: state.C_pF,
      R_ohm: state.R_ohm,
      V_rms: state.V_rms
    };
    const metrics = Physics.computeReceptionMetrics(mission, params);
    const diag = Physics.diagnoseTuning(mission, params, metrics);
    const st = metrics.stationState;

    if (diag.status !== 'ready') {
      // Flash diagnostic panel to draw attention to why attempt failed
      els.diagnosticPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      els.diagnosticPanel.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-6px)' },
          { transform: 'translateX(6px)' },
          { transform: 'translateX(0)' }
        ],
        { duration: 280 }
      );
      return;
    }

    state.completedIds.add(mission.id);
    renderMissionTabs();
    AudioEngine.playLockChime();

    const totalGraded = MISSIONS.filter((m) => !m.isSandbox).length;
    const allCleared = state.completedIds.size === totalGraded;

    els.victoryTitle.textContent = allCleared
      ? '🏆 All Stations Locked — Master Radio Engineer!'
      : `📡 ${mission.stationName} (${mission.targetFreq_kHz} kHz) Locked!`;

    els.victorySummary.textContent = allCleared
      ? 'You mastered capacitor tuning, coupled L-C balancing, and Q-factor selectivity across the AM spectrum!'
      : diag.explanation;

    els.victoryStats.innerHTML =
      `<div class="victory-stat"><span>Resonant Peak f₀</span>${st.f0_kHz.toFixed(1)} kHz</div>` +
      `<div class="victory-stat"><span>Impedance Z (≈ R)</span>${st.Z.toFixed(1)} Ω</div>` +
      `<div class="victory-stat"><span>Peak Current I_rms</span>${st.I_mA.toFixed(1)} mA</div>` +
      `<div class="victory-stat"><span>Quality Factor Q</span>${st.Q.toFixed(1)} (Δf = ${st.bandwidth_kHz.toFixed(1)} kHz)</div>`;

    const nextIdx = state.missionIdx + 1;
    const hasNextMission = nextIdx < MISSIONS.length && !MISSIONS[nextIdx].isSandbox;
    els.btnNextMission.textContent = hasNextMission
      ? `Next: Mission ${MISSIONS[nextIdx].number} →`
      : 'Explore Lab Sandbox →';

    els.victoryModal.classList.remove('hidden');
  }

  function bindEvents() {
    els.sliderF.addEventListener('input', () => {
      state.sandboxFreq_kHz = Number(els.sliderF.value);
      updateAll();
    });
    els.sliderL.addEventListener('input', () => {
      state.L_uH = Number(els.sliderL.value);
      updateAll();
    });
    els.sliderC.addEventListener('input', () => {
      state.C_pF = Number(els.sliderC.value);
      updateAll();
    });
    els.sliderR.addEventListener('input', () => {
      state.R_ohm = Number(els.sliderR.value);
      updateAll();
    });

    // Fine-nudge +/- buttons
    document.querySelectorAll('.nudge-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const param = btn.dataset.param;
        const delta = Number(btn.dataset.delta);
        const map = {
          F: { key: 'sandboxFreq_kHz', slider: els.sliderF },
          L: { key: 'L_uH', slider: els.sliderL },
          C: { key: 'C_pF', slider: els.sliderC },
          R: { key: 'R_ohm', slider: els.sliderR }
        };
        const target = map[param];
        if (!target || target.slider.disabled) return;
        const min = Number(target.slider.min);
        const max = Number(target.slider.max);
        const step = Number(target.slider.step) || 1;
        const rawNext = state[target.key] + Math.sign(delta) * step;
        const nextVal = Math.round(Math.max(min, Math.min(max, rawNext)) * 10) / 10;
        state[target.key] = nextVal;
        target.slider.value = nextVal;
        updateAll();
      });
    });

    els.btnLock.addEventListener('click', handleLockStation);
    els.btnReset.addEventListener('click', () => loadMission(state.missionIdx));

    // Audio toggle
    els.btnAudio.addEventListener('click', () => {
      const next = !AudioEngine.enabled;
      AudioEngine.setEnabled(next);
      els.btnAudio.setAttribute('aria-pressed', String(next));
      els.audioIcon.textContent = next ? '🔊' : '🔇';
      els.audioLabel.textContent = next ? 'Audio: On' : 'Audio: Off';
      updateAll();
    });

    // Formula drawer toggle
    const toggleFormulas = (open) => {
      const shouldOpen = typeof open === 'boolean' ? open : els.formulaDrawer.classList.contains('hidden');
      els.formulaDrawer.classList.toggle('hidden', !shouldOpen);
      els.btnFormulas.setAttribute('aria-expanded', String(shouldOpen));
    };
    els.btnFormulas.addEventListener('click', () => toggleFormulas());
    els.btnCloseFormulas.addEventListener('click', () => toggleFormulas(false));

    // Help modal
    els.btnHelp.addEventListener('click', () => els.helpModal.classList.remove('hidden'));
    els.btnCloseHelp.addEventListener('click', () => els.helpModal.classList.add('hidden'));
    els.btnStartPlaying.addEventListener('click', () => els.helpModal.classList.add('hidden'));

    // Victory modal
    els.btnCloseVictory.addEventListener('click', () => els.victoryModal.classList.add('hidden'));
    els.btnStayHere.addEventListener('click', () => els.victoryModal.classList.add('hidden'));
    els.btnNextMission.addEventListener('click', () => {
      els.victoryModal.classList.add('hidden');
      const nextIdx = Math.min(MISSIONS.length - 1, state.missionIdx + 1);
      loadMission(nextIdx);
    });

    // Interactive canvas probe (mouse & touch)
    const updateProbeFromClientX = (clientX) => {
      const rect = els.curveCanvas.getBoundingClientRect();
      const padLeft = 54;
      const padRight = 20;
      const plotW = rect.width - padLeft - padRight;
      const relX = clientX - rect.left - padLeft;
      if (relX < 0 || relX > plotW) {
        state.probeFreq_kHz = null;
      } else {
        const frac = relX / plotW;
        state.probeFreq_kHz = BAND_MIN_KHZ + frac * (BAND_MAX_KHZ - BAND_MIN_KHZ);
      }
      updateAll();
    };

    els.curveCanvas.addEventListener('pointermove', (e) => updateProbeFromClientX(e.clientX));
    els.curveCanvas.addEventListener('pointerdown', (e) => updateProbeFromClientX(e.clientX));
    els.curveCanvas.addEventListener('pointerleave', () => {
      state.probeFreq_kHz = null;
      updateAll();
    });

    global.addEventListener('resize', () => updateAll());
  }

  function init() {
    buildDialTicks();
    bindEvents();
    loadMission(0);
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
