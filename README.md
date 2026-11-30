# Resonance Radio — Series LCR Circuit Simulator

An offline, interactive **Class 12 Physics (Chapter 7: Alternating Current)** educational game built with vanilla **HTML, CSS, and JavaScript**. Players tune a series **LCR circuit** to match target AM radio frequencies, interpret live reactance diagnostics, and sharpen circuit selectivity ($Q$-factor) to reject adjacent interfering stations.

---

## Physics Concepts Covered

- **Inductive & Capacitive Reactance:** $X_L = 2\pi f L$ and $X_C = \frac{1}{2\pi f C}$
- **Impedance & Current:** $Z = \sqrt{R^2 + (X_L - X_C)^2}$ and $I_{\text{rms}} = \frac{V_{\text{rms}}}{Z}$
- **Resonant Frequency:** $f_0 = \frac{1}{2\pi \sqrt{LC}}$ (depends only on $L$ and $C$, independent of $R$)
- **Resonance Condition:** At $f = f_0$, $X_L = X_C$, impedance reaches its minimum $Z = R$, and current peaks
- **Capacitive vs. Inductive Regimes:** Below $f_0$, $X_C > X_L$ (capacitive); above $f_0$, $X_L > X_C$ (inductive)
- **Selectivity & Quality Factor:** $Q = \frac{1}{R}\sqrt{\frac{L}{C}}$ and half-power bandwidth $\Delta f = \frac{f_0}{Q}$ (lowering $R$ increases peak height and narrows $\Delta f$ without shifting $f_0$)

---

## Missions & Gameplay

1. **Mission 1 — Capacitor Tuning (`710 kHz`):** Tune capacitance $C$ alone with $L = 200\,\mu\text{H}$ and $R = 25\,\Omega$ locked.
2. **Mission 2 — Coupled $L$ & $C$ Balance (`1180 kHz`):** Balance both $L$ and $C$ when the trimmer capacitor range (`70–160 pF`) cannot reach resonance without adjusting $L$.
3. **Mission 3 — Selectivity & Bandwidth (`1000 kHz`):** Match $f_0$ and lower $R$ to narrow bandwidth $\Delta f$ and reject an adjacent `1035 kHz` jammer ($\text{SIR} \ge 4.5\times$).
4. **Mission 4 — Crowded Band Rescue (`1420 kHz`):** Isolate a beacon flanked by two interferers at `1395 kHz` and `1445 kHz` ($\text{SIR} \ge 4.8\times$) via high-$Q$ tuning.
5. **Lab Sandbox — Open Spectrum (`500–1600 kHz`):** Freely adjust driving frequency $f$, $L$, $C$, and $R$ to explore resonance curves.

---

## Key Features

- **Live Oscilloscope Graph (`<canvas>`):** Plots $I_{\text{rms}}(f)$ from `450–1650 kHz` with shaded $-3\,\text{dB}$ bandwidth, target/interferer markers, and an interactive mouse/touch probe displaying $X_L$, $X_C$, $Z$, and $I_{\text{rms}}$ at any frequency.
- **Analog AM Dial & Animated Schematic:** Shows $f_0$ needle alignment on the `500–1600 kHz` band alongside a live SVG series LCR loop and reactance balance indicator.
- **Diagnostic Conceptual Feedback:** Explains whether the circuit is capacitive ($X_C > X_L$) or inductive ($X_L > X_C$) at the station frequency and which way to adjust $L$, $C$, or $R$.
- **Formulas & Units Drawer:** Displays formatted governing equations with live substituted SI values (`kHz → 10³ Hz`, `μH → 10⁻⁶ H`, `pF → 10⁻¹² F`).
- **Optional Web Audio Radio Synth:** Generates AM static that clears into a carrier tone as Signal Clarity approaches `100%`.
- **100% Offline & Responsive:** Zero external dependencies; runs directly from `index.html` via `file://` on laptops, tablets, and phones.

---

## Project Structure

- `index.html` — Application layout, Formula drawer, schematic SVG, and modals
- `physics.js` — SI-unit series LCR calculations, curve generation, reception SIR, and diagnostics
- `missions.js` — Mission progression data and Lab Sandbox configuration
- `audio.js` — Web Audio API radio static, carrier tone, and lock chime
- `app.js` — UI controller, canvas graph renderer, dial updates, and pointer/touch probe
- `styles.css` — Responsive dark-lab styling

## How to Run

Clone or download the repository and open `index.html` directly in any modern browser—no build step or internet connection required.
