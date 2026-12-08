/**
 * Circuit Diagram Component
 * Interactive SVG rendering of 3-Op-Amp Instrumentation Amplifier
 * with animated current flow, live node probes, and dynamic resistor labels.
 */

class CircuitDiagram {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.activeProbe = 'TP8'; // Default probe at Vout
    this.simRunning = false;
    this.params = {
      R: 10000,    // 10 kOhm
      Rg: 1000,    // 1 kOhm
      R2: 10000,   // 10 kOhm
      R3: 10000,   // 10 kOhm
      Vin: 0.001,  // 1 mV differential
      Vcm: 1.0     // 1 V common-mode
    };

    if (this.container) {
      this.init();
    }
  }

  init() {
    this.renderSVG();
    this.bindEvents();
    this.updateValues(this.params);
  }

  updateValues(newParams) {
    this.params = { ...this.params, ...newParams };

    // Calculate node voltages
    const V1 = this.params.Vcm + this.params.Vin / 2;
    const V2 = this.params.Vcm - this.params.Vin / 2;
    const Vdiff = V1 - V2; // Vin
    const Ig = Vdiff / this.params.Rg; // Amps
    const Vo1 = V1 + (this.params.R / this.params.Rg) * Vdiff;
    const Vo2 = V2 - (this.params.R / this.params.Rg) * Vdiff;
    const Ad1 = 1 + (2 * this.params.R) / this.params.Rg;
    const Ad2 = this.params.R3 / this.params.R2;
    const TotalGain = Ad1 * Ad2;
    const Vout = TotalGain * this.params.Vin;

    this.nodeVoltages = {
      TP1: { name: "Non-inverting Input (V₁)", val: V1, unit: "V", formula: "V₁ = V_{cm} + V_{in}/2", desc: "Patient electrode Lead (+), contains raw ECG microvolts superimposed on ~1V 50Hz common-mode noise." },
      TP2: { name: "Inverting Input (V₂)", val: V2, unit: "V", formula: "V₂ = V_{cm} - V_{in}/2", desc: "Patient electrode Lead (-), opposite phase ECG differential signal with identical common-mode noise." },
      TP3: { name: "Virtual Node N₁ (Op-Amp A₁ Inverting)", val: V1, unit: "V", formula: "V_{N1} \\approx V₁", desc: "By op-amp negative feedback virtual short concept, the inverting pin is maintained at potential V₁." },
      TP4: { name: "Virtual Node N₂ (Op-Amp A₂ Inverting)", val: V2, unit: "V", formula: "V_{N2} \\approx V₂", desc: "By virtual short of buffer A₂, this node tracks potential V₂ identically." },
      TP5: { name: "Gain Resistor (Rg)", val: Ig * 1e6, unit: "µA", formula: "I_g = \\frac{V₁ - V₂}{R_g}", desc: "Signal current flowing through Rg. Notice common-mode voltages (Vcm - Vcm = 0) cause ZERO current through Rg!" },
      TP6: { name: "Buffer Output A₁ (Vo1)", val: Vo1, unit: "V", formula: "V_{o1} = V₁ + \\frac{R}{R_g}(V₁ - V₂)", desc: "Amplified differential component plus unamplified common-mode voltage (gain = 1 for Vcm)." },
      TP7: { name: "Buffer Output A₂ (Vo2)", val: Vo2, unit: "V", formula: "V_{o2} = V₂ - \\frac{R}{R_g}(V₁ - V₂)", desc: "Complementary amplified output from buffer A₂." },
      TP8: { name: "Differential Output (Vout)", val: Vout, unit: "V", formula: "V_{out} = \\frac{R_3}{R_2}(V_{o2} - V_{o1})", desc: "Final instrumentation amplifier output! Common-mode hum canceled out; differential ECG amplified by total gain." }
    };

    // Update dynamic text in SVG
    const rLabel = document.getElementById('svg-val-R');
    const rBottomLabel = document.getElementById('svg-val-R-bottom');
    const rgLabel = document.getElementById('svg-val-Rg');
    const r2Label = document.getElementById('svg-val-R2');
    const r2BottomLabel = document.getElementById('svg-val-R2-bottom');
    const r3Label = document.getElementById('svg-val-R3');
    const r3BottomLabel = document.getElementById('svg-val-R3-bottom');

    if (rLabel) rLabel.textContent = `R = ${(this.params.R / 1000).toFixed(1)}kΩ`;
    if (rBottomLabel) rBottomLabel.textContent = `R = ${(this.params.R / 1000).toFixed(1)}kΩ`;
    if (rgLabel) rgLabel.textContent = `Rg = ${this.params.Rg >= 1000 ? (this.params.Rg / 1000).toFixed(1) + 'kΩ' : this.params.Rg + 'Ω'}`;
    if (r2Label) r2Label.textContent = `R₂ = ${(this.params.R2 / 1000).toFixed(1)}kΩ`;
    if (r2BottomLabel) r2BottomLabel.textContent = `R₂ = ${(this.params.R2 / 1000).toFixed(1)}kΩ`;
    if (r3Label) r3Label.textContent = `R₃ = ${(this.params.R3 / 1000).toFixed(1)}kΩ`;
    if (r3BottomLabel) r3BottomLabel.textContent = `R₃ = ${(this.params.R3 / 1000).toFixed(1)}kΩ`;

    this.showProbeToast(this.activeProbe);
  }

  renderSVG() {
    this.container.innerHTML = `
      <svg id="inamp-circuit-svg" viewBox="0 0 960 520" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="opamp-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#1e3e62" stop-opacity="0.1"/>
            <stop offset="100%" stop-color="#0284c7" stop-opacity="0.25"/>
          </linearGradient>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over"/>
          </filter>
        </defs>

        <!-- Background grid cues -->
        <g stroke="currentColor" stroke-opacity="0.05" stroke-width="1">
          <line x1="0" y1="130" x2="960" y2="130" stroke-dasharray="4 4" />
          <line x1="0" y1="390" x2="960" y2="390" stroke-dasharray="4 4" />
          <line x1="320" y1="0" x2="320" y2="520" stroke-dasharray="4 4" />
          <line x1="680" y1="0" x2="680" y2="520" stroke-dasharray="4 4" />
        </g>

        <!-- STAGE 1: INPUT BUFFERS -->
        <!-- Op-Amp A1 (Top Buffer) -->
        <polygon points="180,70 180,190 280,130" fill="url(#opamp-grad)" stroke="#0284c7" stroke-width="2.5" />
        <text x="210" y="136" font-family="sans-serif" font-weight="bold" font-size="16" fill="#0284c7">A₁</text>
        <text x="190" y="105" font-family="monospace" font-weight="bold" font-size="16" fill="#64748b">+</text>
        <text x="190" y="165" font-family="monospace" font-weight="bold" font-size="18" fill="#64748b">−</text>

        <!-- Op-Amp A2 (Bottom Buffer) -->
        <polygon points="180,330 180,450 280,390" fill="url(#opamp-grad)" stroke="#0284c7" stroke-width="2.5" />
        <text x="210" y="396" font-family="sans-serif" font-weight="bold" font-size="16" fill="#0284c7">A₂</text>
        <text x="190" y="365" font-family="monospace" font-weight="bold" font-size="18" fill="#64748b">−</text>
        <text x="190" y="425" font-family="monospace" font-weight="bold" font-size="16" fill="#64748b">+</text>

        <!-- STAGE 2: DIFFERENTIAL AMPLIFIER -->
        <!-- Op-Amp A3 (Differential Subtractor) -->
        <polygon points="680,200 680,320 780,260" fill="url(#opamp-grad)" stroke="#0284c7" stroke-width="2.5" />
        <text x="710" y="266" font-family="sans-serif" font-weight="bold" font-size="16" fill="#0284c7">A₃</text>
        <text x="690" y="235" font-family="monospace" font-weight="bold" font-size="18" fill="#64748b">−</text>
        <text x="690" y="295" font-family="monospace" font-weight="bold" font-size="16" fill="#64748b">+</text>

        <!-- WIRING TRACES -->
        <g stroke="#334155" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <!-- Input V1 trace -->
          <line x1="40" y1="100" x2="180" y2="100" />
          
          <!-- Input V2 trace -->
          <line x1="40" y1="420" x2="180" y2="420" />

          <!-- A1 Inverting feedback loop to R -->
          <line x1="180" y1="160" x2="130" y2="160" />
          <line x1="130" y1="160" x2="130" y2="40" />
          <line x1="130" y1="40" x2="340" y2="40" />
          <line x1="340" y1="40" x2="340" y2="130" />
          <line x1="280" y1="130" x2="440" y2="130" />

          <!-- Rg connection between A1(-) and A2(-) -->
          <line x1="130" y1="160" x2="130" y2="360" />
          <line x1="130" y1="360" x2="180" y2="360" />

          <!-- A2 Inverting feedback loop to R -->
          <line x1="130" y1="360" x2="130" y2="480" />
          <line x1="130" y1="480" x2="340" y2="480" />
          <line x1="340" y1="480" x2="340" y2="390" />
          <line x1="280" y1="390" x2="440" y2="390" />

          <!-- Connect Vo1 to A3 Inverting input through R2 -->
          <line x1="440" y1="130" x2="440" y2="230" />
          <line x1="440" y1="230" x2="680" y2="230" />

          <!-- A3 Inverting feedback loop through R3 -->
          <line x1="610" y1="230" x2="610" y2="170" />
          <line x1="610" y1="170" x2="820" y2="170" />
          <line x1="820" y1="170" x2="820" y2="260" />

          <!-- Connect Vo2 to A3 Non-Inverting input through R2 -->
          <line x1="440" y1="390" x2="440" y2="290" />
          <line x1="440" y1="290" x2="680" y2="290" />

          <!-- A3 Non-Inverting reference divider R3 to GND -->
          <line x1="610" y1="290" x2="610" y2="350" />
          <line x1="610" y1="350" x2="610" y2="380" />

          <!-- Output Vout trace -->
          <line x1="780" y1="260" x2="920" y2="260" />
        </g>

        <!-- RESISTOR SYMBOLS -->
        <!-- Feedback Resistor R (Top) -->
        <g transform="translate(200, 30)">
          <rect x="0" y="0" width="70" height="20" rx="3" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
          <text id="svg-val-R" x="35" y="14" font-family="monospace" font-size="11" font-weight="bold" fill="#0369a1" text-anchor="middle">R = 10kΩ</text>
        </g>

        <!-- Gain Setting Resistor Rg (Middle Vertical) -->
        <g transform="translate(118, 230)">
          <rect x="0" y="0" width="24" height="60" rx="3" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
          <text id="svg-val-Rg" x="35" y="35" font-family="monospace" font-size="12" font-weight="bold" fill="#dc2626" text-anchor="start">Rg = 1kΩ</text>
          <!-- Variable resistor arrow indicator -->
          <line x1="-8" y1="52" x2="32" y2="8" stroke="#ef4444" stroke-width="2" marker-end="url(#arrow)" />
        </g>

        <!-- Feedback Resistor R (Bottom) -->
        <g transform="translate(200, 470)">
          <rect x="0" y="0" width="70" height="20" rx="3" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
          <text id="svg-val-R-bottom" x="35" y="14" font-family="monospace" font-size="11" font-weight="bold" fill="#0369a1" text-anchor="middle">R = 10kΩ</text>
        </g>

        <!-- Resistor R2 (Top stage 2) -->
        <g transform="translate(490, 220)">
          <rect x="0" y="0" width="65" height="20" rx="3" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
          <text id="svg-val-R2" x="32" y="14" font-family="monospace" font-size="11" font-weight="bold" fill="#0369a1" text-anchor="middle">R₂ = 10kΩ</text>
        </g>

        <!-- Resistor R3 (Feedback stage 2) -->
        <g transform="translate(685, 160)">
          <rect x="0" y="0" width="65" height="20" rx="3" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
          <text id="svg-val-R3" x="32" y="14" font-family="monospace" font-size="11" font-weight="bold" fill="#0369a1" text-anchor="middle">R₃ = 10kΩ</text>
        </g>

        <!-- Resistor R2 (Bottom stage 2) -->
        <g transform="translate(490, 280)">
          <rect x="0" y="0" width="65" height="20" rx="3" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
          <text id="svg-val-R2-bottom" x="32" y="14" font-family="monospace" font-size="11" font-weight="bold" fill="#0369a1" text-anchor="middle">R₂ = 10kΩ</text>
        </g>

        <!-- Resistor R3 (GND divider stage 2) -->
        <g transform="translate(598, 325)">
          <rect x="0" y="0" width="24" height="50" rx="3" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
          <text id="svg-val-R3-bottom" x="32" y="30" font-family="monospace" font-size="11" font-weight="bold" fill="#0369a1" text-anchor="start">R₃ = 10kΩ</text>
        </g>

        <!-- GROUND SYMBOLS -->
        <g transform="translate(610, 380)">
          <line x1="-12" y1="0" x2="12" y2="0" stroke="#334155" stroke-width="2" />
          <line x1="-8" y1="4" x2="8" y2="4" stroke="#334155" stroke-width="2" />
          <line x1="-4" y1="8" x2="4" y2="8" stroke="#334155" stroke-width="2" />
          <text x="18" y="6" font-family="monospace" font-size="10" fill="#64748b">V_ref (GND)</text>
        </g>

        <!-- TERMINAL LABELS -->
        <text x="35" y="90" font-family="sans-serif" font-weight="bold" font-size="13" fill="#0284c7">V₁ (ECG IN+)</text>
        <text x="35" y="445" font-family="sans-serif" font-weight="bold" font-size="13" fill="#0284c7">V₂ (ECG IN−)</text>
        <text x="840" y="250" font-family="sans-serif" font-weight="bold" font-size="14" fill="#10b981">Vout (AMPLIFIED)</text>

        <!-- INTERACTIVE TEST PROBES (CLICKABLE HOTSPOTS) -->
        <!-- TP1 -->
        <g class="circuit-probe" data-probe="TP1" transform="translate(90, 100)" cursor="pointer">
          <circle cx="0" cy="0" r="10" fill="#0284c7" fill-opacity="0.2" class="probe-ripple" />
          <circle cx="0" cy="0" r="5" fill="#0284c7" stroke="#fff" stroke-width="1.5" />
          <text x="0" y="-12" font-family="monospace" font-size="10" font-weight="bold" fill="#0284c7" text-anchor="middle">TP1</text>
        </g>

        <!-- TP2 -->
        <g class="circuit-probe" data-probe="TP2" transform="translate(90, 420)" cursor="pointer">
          <circle cx="0" cy="0" r="10" fill="#0284c7" fill-opacity="0.2" class="probe-ripple" />
          <circle cx="0" cy="0" r="5" fill="#0284c7" stroke="#fff" stroke-width="1.5" />
          <text x="0" y="20" font-family="monospace" font-size="10" font-weight="bold" fill="#0284c7" text-anchor="middle">TP2</text>
        </g>

        <!-- TP3 -->
        <g class="circuit-probe" data-probe="TP3" transform="translate(130, 160)" cursor="pointer">
          <circle cx="0" cy="0" r="10" fill="#f59e0b" fill-opacity="0.2" class="probe-ripple" />
          <circle cx="0" cy="0" r="5" fill="#f59e0b" stroke="#fff" stroke-width="1.5" />
          <text x="-16" y="4" font-family="monospace" font-size="10" font-weight="bold" fill="#d97706" text-anchor="end">TP3 (N₁)</text>
        </g>

        <!-- TP4 -->
        <g class="circuit-probe" data-probe="TP4" transform="translate(130, 360)" cursor="pointer">
          <circle cx="0" cy="0" r="10" fill="#f59e0b" fill-opacity="0.2" class="probe-ripple" />
          <circle cx="0" cy="0" r="5" fill="#f59e0b" stroke="#fff" stroke-width="1.5" />
          <text x="-16" y="4" font-family="monospace" font-size="10" font-weight="bold" fill="#d97706" text-anchor="end">TP4 (N₂)</text>
        </g>

        <!-- TP5 (Rg) -->
        <g class="circuit-probe" data-probe="TP5" transform="translate(130, 260)" cursor="pointer">
          <circle cx="0" cy="0" r="10" fill="#ef4444" fill-opacity="0.2" class="probe-ripple" />
          <circle cx="0" cy="0" r="5" fill="#ef4444" stroke="#fff" stroke-width="1.5" />
          <text x="-16" y="4" font-family="monospace" font-size="10" font-weight="bold" fill="#dc2626" text-anchor="end">TP5 (Rg)</text>
        </g>

        <!-- TP6 (Vo1) -->
        <g class="circuit-probe" data-probe="TP6" transform="translate(390, 130)" cursor="pointer">
          <circle cx="0" cy="0" r="10" fill="#8b5cf6" fill-opacity="0.2" class="probe-ripple" />
          <circle cx="0" cy="0" r="5" fill="#8b5cf6" stroke="#fff" stroke-width="1.5" />
          <text x="0" y="-12" font-family="monospace" font-size="10" font-weight="bold" fill="#7c3aed" text-anchor="middle">TP6 (Vo₁)</text>
        </g>

        <!-- TP7 (Vo2) -->
        <g class="circuit-probe" data-probe="TP7" transform="translate(390, 390)" cursor="pointer">
          <circle cx="0" cy="0" r="10" fill="#8b5cf6" fill-opacity="0.2" class="probe-ripple" />
          <circle cx="0" cy="0" r="5" fill="#8b5cf6" stroke="#fff" stroke-width="1.5" />
          <text x="0" y="22" font-family="monospace" font-size="10" font-weight="bold" fill="#7c3aed" text-anchor="middle">TP7 (Vo₂)</text>
        </g>

        <!-- TP8 (Vout) -->
        <g class="circuit-probe" data-probe="TP8" transform="translate(860, 260)" cursor="pointer">
          <circle cx="0" cy="0" r="12" fill="#10b981" fill-opacity="0.25" class="probe-ripple" />
          <circle cx="0" cy="0" r="6" fill="#10b981" stroke="#fff" stroke-width="1.5" />
          <text x="0" y="-14" font-family="monospace" font-size="11" font-weight="bold" fill="#059669" text-anchor="middle">TP8 (Vout)</text>
        </g>
      </svg>
    `;
  }

  bindEvents() {
    // Click on probe circles
    const probes = this.container.querySelectorAll('.circuit-probe');
    probes.forEach(probe => {
      probe.addEventListener('click', (e) => {
        const probeId = probe.getAttribute('data-probe');
        this.selectProbe(probeId);
      });
      probe.addEventListener('mouseenter', (e) => {
        const probeId = probe.getAttribute('data-probe');
        this.selectProbe(probeId);
      });
    });

    // Probe legend pill buttons
    const pills = document.querySelectorAll('.probe-pill');
    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        const pId = pill.getAttribute('data-probe');
        this.selectProbe(pId);
      });
    });
  }

  selectProbe(probeId) {
    this.activeProbe = probeId;
    this.showProbeToast(probeId);

    // Highlight active probe pill in legend
    document.querySelectorAll('.probe-pill').forEach(pill => {
      if (pill.getAttribute('data-probe') === probeId) {
        pill.classList.add('active');
      } else {
        pill.classList.remove('active');
      }
    });

    // SVG visual highlight
    document.querySelectorAll('.circuit-probe').forEach(p => {
      const isCurrent = p.getAttribute('data-probe') === probeId;
      p.querySelector('circle').setAttribute('stroke-width', isCurrent ? '3' : '1.5');
      p.style.transform = isCurrent ? `${p.getAttribute('transform')} scale(1.2)` : `${p.getAttribute('transform')}`;
    });
  }

  showProbeToast(probeId) {
    const data = this.nodeVoltages ? this.nodeVoltages[probeId] : null;
    const toast = document.getElementById('circuit-probe-toast');
    if (!toast || !data) return;

    let formattedVal = "";
    if (Math.abs(data.val) >= 1) {
      formattedVal = `${data.val.toFixed(3)} ${data.unit}`;
    } else if (Math.abs(data.val) >= 1e-3) {
      formattedVal = `${(data.val * 1000).toFixed(2)} m${data.unit}`;
    } else {
      formattedVal = `${(data.val * 1e6).toFixed(1)} µ${data.unit}`;
    }

    toast.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.4rem;">
        <span style="font-weight:700; color:var(--primary); font-size:0.85rem;">${probeId}: ${data.name}</span>
        <span style="font-family:var(--font-mono); font-weight:800; font-size:0.95rem; color:var(--text-primary); background:var(--primary-light); padding:0.15rem 0.5rem; border-radius:4px;">${formattedVal}</span>
      </div>
      <div style="font-family:var(--font-mono); font-size:0.8rem; color:var(--text-muted); margin-bottom:0.35rem;">
        Formula: <code>${data.formula}</code>
      </div>
      <div style="font-size:0.82rem; color:var(--text-secondary); line-height:1.4;">
        ${data.desc}
      </div>
    `;
  }
}

// Global expose
window.CircuitDiagram = CircuitDiagram;
