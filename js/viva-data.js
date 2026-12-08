/**
 * Viva Voce Questions & Answers Database
 * Comprehensive technical interview and final-year viva questions
 * with detailed answers, formulas, and biomedical engineering rationales.
 */

const VIVA_QUESTIONS = [
  {
    id: 1,
    category: "Architecture",
    q: "What is an Instrumentation Amplifier (In-Amp) and how does it differ from a standard differential amplifier?",
    a: `An <strong>Instrumentation Amplifier</strong> is a specialized precision differential amplifier with buffered inputs, providing extremely high input impedance (typically $> 10^{10}\\,\\Omega$), very high Common-Mode Rejection Ratio (CMRR $> 100\\text{ dB}$), low DC offset, low noise, and single-resistor gain adjustment.
    <br><br>
    In contrast, a <strong>standard 1-op-amp differential amplifier</strong> suffers from:
    <ul style="margin-top:6px; padding-left:1.25rem;">
      <li>Low and unequal input impedance at the inverting and non-inverting terminals ($R_{in+} = R_1 + R_2$, while $R_{in-} = R_1$), which loads high-impedance biological signal sources.</li>
      <li>Gain adjustments require changing two matched resistors simultaneously; any resistance mismatch immediately degrades CMRR.</li>
    </ul>`
  },
  {
    id: 2,
    category: "ECG Fundamentals",
    q: "What are the typical amplitude and frequency characteristics of human ECG signals?",
    a: `The human electrocardiogram (ECG) is a micro-potential biopotential recording:
    <ul style="margin-top:6px; padding-left:1.25rem;">
      <li><strong>Amplitude:</strong> Peak-to-peak amplitude typically ranges from <strong>$0.5\\text{ mV}$ to $4.0\\text{ mV}$</strong> (Lead II R-peak is typically $\\sim 1.0 - 1.6\\text{ mV}$).</li>
      <li><strong>Frequency Range:</strong> Clinical diagnostic bandwidth is <strong>$0.05\\text{ Hz}$ to $150\\text{ Hz}$</strong> (per AHA/AAMI guidelines). Patient monitoring bandwidth is typically <strong>$0.5\\text{ Hz}$ to $40\\text{ Hz}$</strong> to reduce motion artifact and baseline drift.</li>
    </ul>`
  },
  {
    id: 3,
    category: "Circuit Design",
    q: "Derive and state the voltage gain equation for the 3-op-amp instrumentation amplifier.",
    a: `The total differential voltage gain $A_d$ is the product of the first (buffer) stage and second (differential subtractor) stage:
    <div style="background:var(--bg-card); padding:0.75rem; border-radius:6px; margin:0.5rem 0; font-family:var(--font-mono);">
      $$\\text{Gain} = \\left(1 + \\frac{2R}{R_g}\\right) \\times \\left(\\frac{R_3}{R_2}\\right)$$
    </div>
    <strong>Stage 1 (Buffers $A_1, A_2$):</strong> The differential gain is $A_{d1} = 1 + \\frac{2R}{R_g}$. Because the common-mode voltage appears identically at both inverting terminals, no common-mode current flows through $R_g$, giving a common-mode gain $A_{cm1} = 1$.
    <br><br>
    <strong>Stage 2 (Subtractor $A_3$):</strong> Configured with matched resistors $R_2$ and $R_3$, producing differential gain $A_{d2} = \\frac{R_3}{R_2}$.`
  },
  {
    id: 4,
    category: "CMRR & Noise",
    q: "What is Common-Mode Rejection Ratio (CMRR) and why is CMRR > 100 dB essential for ECG extraction?",
    a: `<strong>CMRR</strong> is the ratio of differential voltage gain ($A_d$) to common-mode voltage gain ($A_{cm}$):
    $$\\text{CMRR} = 20 \\log_{10}\\left|\\frac{A_d}{A_{cm}}\\right|$$
    The human body acts as an antenna that capacitively couples displacement currents from $50\\text{ Hz}/60\\text{ Hz}$ AC powerlines, inducing common-mode noise of <strong>$1.0\\text{ V}$ to $3.0\\text{ V}$</strong> on both electrode leads.
    <br><br>
    To detect a $1.0\\text{ mV}$ ECG signal with $< 1\\%$ noise corruption ($10\\,\\mu\\text{V}$), the common-mode rejection factor must be at least:
    $$\\text{CMRR} \\ge 20 \\log_{10}\\left(\\frac{1.0\\text{ V}}{10\\,\\mu\\text{V}}\\right) = 100\\text{ dB}$$
    A circuit with lower CMRR would produce output waveforms completely dominated by 50Hz hum.`
  },
  {
    id: 5,
    category: "Circuit Design",
    q: "Why does tuning a single resistor (Rg) allow gain adjustment without degrading CMRR?",
    a: `In a 3-Op-Amp Instrumentation Amplifier, $R_g$ is connected strictly between the two inverting inputs of the input stage buffers.
    <br><br>
    Because $R_g$ carries <em>only differential current</em> ($I_g = \\frac{V_1 - V_2}{R_g}$) and <strong>zero common-mode current</strong> ($V_{cm} - V_{cm} = 0$), altering $R_g$ scales the differential gain without disturbing resistor bridge balance or common-mode symmetry. Hence, CMRR remains protected across wide gain variations.`
  },
  {
    id: 6,
    category: "Biopotentials",
    q: "Explain the physiological significance of the P wave, QRS complex, and T wave.",
    a: `The ECG waveform represents the electrical depolarization and repolarization vectors of the myocardial tissue:
    <ul style="margin-top:6px; padding-left:1.25rem;">
      <li><strong>P Wave:</strong> Depolarization of right and left atria initiated by the Sinoatrial (SA) node ($80-100\\text{ ms}$).</li>
      <li><strong>PR Interval:</strong> Time delay through the Atrioventricular (AV) node ($120-200\\text{ ms}$) permitting ventricles to fill with blood.</li>
      <li><strong>QRS Complex:</strong> Rapid ventricular depolarization through the His-Purkinje system ($70-110\\text{ ms}$, amplitude $1-3.5\\text{ mV}$).</li>
      <li><strong>ST Segment & T Wave:</strong> Ventricular repolarization ($160-200\\text{ ms}$); ST-segment elevation or depression is a critical diagnostic indicator of myocardial ischemia or infarction.</li>
    </ul>`
  },
  {
    id: 7,
    category: "Noise & Filtering",
    q: "What causes baseline wander in ECG recordings and how is it eliminated?",
    a: `<strong>Baseline wander</strong> is low-frequency ($0.15\\text{ Hz} - 0.5\\text{ Hz}$) signal oscillation caused by:
    <ol style="margin-top:6px; padding-left:1.25rem;">
      <li>Patient respiration altering thoracic cavity volume and electrode contact pressure.</li>
      <li>Electrode-electrolyte impedance changes during slight patient movement.</li>
    </ol>
    It is eliminated by placing a <strong>high-pass filter (HPF)</strong> with a $-3\\text{ dB}$ cutoff frequency at $0.05\\text{ Hz}$ (for clinical diagnostic fidelity) or $0.5\\text{ Hz}$ (for monitoring).`
  },
  {
    id: 8,
    category: "Architecture",
    q: "What is the Right-Leg Drive (RLD) circuit and what problem does it solve?",
    a: `The <strong>Right Leg Drive (RLD)</strong> circuit actively suppresses common-mode voltage on the patient's body:
    <br><br>
    Instead of connecting the patient directly to ground, the common-mode voltage is sensed by averaging the buffer outputs via two equal resistors, inverted and amplified through an auxiliary op-amp, and driven back into the patient's right leg.
    <br><br>
    This creates active negative feedback that drives the patient's common-mode potential close to zero, boosting effective CMRR by an additional $20\\text{ dB} - 30\\text{ dB}$ while enhancing patient electrical safety.`
  },
  {
    id: 9,
    category: "Circuit Design",
    q: "How does resistor tolerance mismatch affect the overall CMRR of the instrumentation amplifier?",
    a: `The CMRR of the second (subtractor) stage is strictly determined by resistor matching. If the resistors have a tolerance mismatch $\\epsilon = \\Delta R / R$:
    $$\\text{CMRR}_{stage 2} \\approx \\frac{1 + A_{d2}}{4 \\times \\epsilon}$$
    For unity subtractor gain ($A_{d2}=1$) with $1\\%$ tolerance resistors ($\\epsilon = 0.01$), Stage 2 CMRR is limited to only $\\frac{2}{0.04} = 50\\text{ (or } 34\\text{ dB)}$.
    <br><br>
    However, the overall In-Amp CMRR is multiplied by Stage 1 gain ($A_{d1}$):
    $$\\text{CMRR}_{total} \\approx A_{d1} \\times \\text{CMRR}_{stage 2}$$
    This is why Stage 1 is designed with high differential gain, and precision $0.1\\%$ or laser-trimmed on-chip resistors are utilized.`
  },
  {
    id: 10,
    category: "Practical Op-Amps",
    q: "What commercial ICs implement the 3-op-amp instrumentation amplifier?",
    a: `Common monolithic instrumentation amplifier ICs in biomedical engineering include:
    <ul style="margin-top:6px; padding-left:1.25rem;">
      <li><strong>AD620 (Analog Devices):</strong> Classic low-cost, low-power In-Amp, gain set by single external resistor $G = 1 + \\frac{49.4\\text{ k}\\Omega}{R_g}$, CMRR $> 100\\text{ dB}$.</li>
      <li><strong>INA128 / INA129 (Texas Instruments):</strong> Precision low-noise In-Amp, $G = 1 + \\frac{50\\text{ k}\\Omega}{R_g}$, input bias current $< 5\\text{ nA}$, CMRR up to $120\\text{ dB}$.</li>
      <li><strong>INA333 (Texas Instruments):</strong> Micro-power ($50\\,\\mu\\text{A}$), zero-drift rail-to-rail CMOS In-Amp optimized for portable/battery-operated wearables.</li>
      <li><strong>AD8232 (Analog Devices):</strong> Complete single-lead ECG front-end IC integrating In-Amp, high-pass filter, and RLD amplifier on a single silicon chip.</li>
    </ul>`
  },
  {
    id: 11,
    category: "Biopotentials",
    q: "What is electrode half-cell potential and why does it risk saturating the amplifier?",
    a: `When a metallic electrode (e.g. Ag/AgCl) contacts electrolyte gel on human skin, chemical oxidation-reduction reactions establish an electrical double layer producing a DC <strong>half-cell potential</strong> typically between <strong>$100\\text{ mV}$ and $300\\text{ mV}$</strong>.
    <br><br>
    Because two electrodes never have identical chemical interfaces, a differential DC offset of $\\pm 20\\text{ mV}$ to $\\pm 100\\text{ mV}$ exists. If an amplifier had a gain of $1000\\times$, a $50\\text{ mV}$ DC offset would require a $50\\text{ V}$ output, instantly saturating the op-amp against its supply rails ($\pm 12\\text{V}$).
    <br><br>
    <strong>Solution:</strong> The In-Amp gain is kept moderate ($10\\times - 50\\times$), followed by an AC coupling high-pass filter before second-stage amplification.`
  },
  {
    id: 12,
    category: "Circuit Design",
    q: "For the example values R = 10 kΩ, Rg = 1 kΩ, R2 = 10 kΩ, R3 = 10 kΩ, calculate the gain and output for a 1 mV ECG input.",
    a: `Using the formula $\\text{Gain} = \\left(1 + \\frac{2R}{R_g}\\right) \\times \\left(\\frac{R_3}{R_2}\\right)$:
    <ol style="margin-top:6px; padding-left:1.25rem;">
      <li>Buffer Stage Gain: $A_{d1} = 1 + \\frac{2 \\times 10\\text{ k}\\Omega}{1\\text{ k}\\Omega} = 1 + 20 = 21$</li>
      <li>Differential Stage Gain: $A_{d2} = \\frac{10\\text{ k}\\Omega}{10\\text{ k}\\Omega} = 1$</li>
      <li>Total Differential Gain: $A_d = 21 \\times 1 = \\mathbf{21}$</li>
      <li>Gain in dB: $20 \\log_{10}(21) = \\mathbf{26.44\\text{ dB}}$</li>
      <li>Output Voltage: $V_{out} = 21 \\times 1.0\\text{ mV} = \\mathbf{21.0\\text{ mV}}$</li>
    </ol>`
  }
];

class VivaManager {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.activeCategory = 'All';
    this.searchQuery = '';
  }

  init() {
    if (!this.container) return;
    this.render();
    this.bindEvents();
  }

  render() {
    const categories = ['All', ...new Set(VIVA_QUESTIONS.map(q => q.category))];

    const filtered = VIVA_QUESTIONS.filter(item => {
      const matchCat = this.activeCategory === 'All' || item.category === this.activeCategory;
      const matchQuery = this.searchQuery === '' ||
        item.q.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        item.a.toLowerCase().includes(this.searchQuery.toLowerCase());
      return matchCat && matchQuery;
    });

    this.container.innerHTML = `
      <div style="margin-bottom:1.5rem; display:flex; flex-wrap:wrap; gap:1rem; justify-content:space-between; align-items:center;">
        <div style="display:flex; flex-wrap:wrap; gap:0.4rem;">
          ${categories.map(cat => `
            <button class="viva-filter-chip ${cat === this.activeCategory ? 'active' : ''}" data-cat="${cat}">
              ${cat}
            </button>
          `).join('')}
        </div>
        <div style="position:relative; width:260px;">
          <input type="text" id="viva-search-input" placeholder="Search viva questions..." value="${this.searchQuery}" 
            style="width:100%; padding:0.45rem 0.85rem; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary); font-size:0.85rem;">
        </div>
      </div>

      <div class="accordion" id="viva-accordion-list">
        ${filtered.map(item => `
          <div class="accordion-item" data-id="${item.id}">
            <div class="accordion-header">
              <div style="display:flex; align-items:center; gap:0.75rem;">
                <span class="badge badge-blue" style="font-size:0.7rem;">${item.category}</span>
                <span>Q${item.id}: ${item.q}</span>
              </div>
              <span class="accordion-icon">▼</span>
            </div>
            <div class="accordion-content">
              ${item.a}
            </div>
          </div>
        `).join('')}
      </div>
      ${filtered.length === 0 ? '<div style="text-align:center; padding:2rem; color:var(--text-muted);">No matching viva questions found.</div>' : ''}
    `;

    // Render KaTeX for rendered formulas
    if (window.renderMathInElement) {
      window.renderMathInElement(this.container, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false
      });
    }
  }

  bindEvents() {
    this.container.addEventListener('click', (e) => {
      // Filter chip click
      if (e.target.classList.contains('viva-filter-chip')) {
        this.activeCategory = e.target.getAttribute('data-cat');
        this.render();
        this.bindEvents();
        return;
      }

      // Accordion header toggle
      const header = e.target.closest('.accordion-header');
      if (header) {
        const item = header.parentElement;
        item.classList.toggle('active');
      }
    });

    const searchInput = document.getElementById('viva-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value;
        this.render();
        this.bindEvents();
        // keep focus
        const newSearch = document.getElementById('viva-search-input');
        if (newSearch) {
          newSearch.focus();
          newSearch.selectionStart = newSearch.selectionEnd = newSearch.value.length;
        }
      });
    }
  }
}

// Global expose
window.VivaManager = VivaManager;
