/**
 * Instrumentation Amplifier Mathematical Engine
 * Computes Stage 1 Gain (1 + 2R/Rg), Stage 2 Gain (R3/R2), Total Gain (linear & dB),
 * Practical CMRR with resistor tolerance mismatch, common-mode residual, and rail headroom.
 */

class InAmpCalculator {
  constructor() {
    this.state = {
      R: 10000,       // Ohms (10 kOhm)
      Rg: 1000,       // Ohms (1 kOhm)
      R2: 10000,      // Ohms (10 kOhm)
      R3: 10000,      // Ohms (10 kOhm)
      Vin: 1.0,       // mV (differential ECG)
      Vcm: 1.0,       // V (50/60 Hz common-mode interference)
      tolerance: 0.1, // % resistor mismatch
      Vsupply: 12.0   // ±Vcc (Volts)
    };
    this.results = {};
    this.listeners = [];
  }

  init() {
    this.bindInputs();
    this.bindPresets();
    this.calculate();
  }

  bindInputs() {
    const inputs = [
      { id: 'input-R', key: 'R', mult: 1000 },
      { id: 'input-Rg', key: 'Rg', mult: 1 },
      { id: 'input-R2', key: 'R2', mult: 1000 },
      { id: 'input-R3', key: 'R3', mult: 1000 },
      { id: 'input-Vin', key: 'Vin', mult: 1 },
      { id: 'input-Vcm', key: 'Vcm', mult: 1 },
      { id: 'input-tolerance', key: 'tolerance', mult: 1 }
    ];

    inputs.forEach((item) => {
      const slider = document.getElementById(item.id);
      const numInput = document.getElementById(`${item.id}-num`);
      if (slider && numInput) {
        slider.addEventListener('input', (e) => {
          const val = parseFloat(e.target.value);
          if (!isNaN(val) && val > 0) {
            numInput.value = val;
            this.state[item.key] = val * item.mult;
            this.calculate();
          }
        });
        numInput.addEventListener('input', (e) => {
          const val = parseFloat(e.target.value);
          if (!isNaN(val) && val >= 0) {
            if (item.key === 'Rg' && val < 20) return;
            slider.value = val;
            this.state[item.key] = val * item.mult;
            this.calculate();
          }
        });
      }
    });

    // Bidirectional Target Gain control (updates Rg automatically)
    const gainSlider = document.getElementById('input-Gain');
    const gainNum = document.getElementById('input-Gain-num');
    const applyTargetGain = (targetG) => {
      const ad2 = this.state.R3 / this.state.R2;
      const minG = ad2 * 1.05;
      const clampedG = Math.max(minG, Math.min(2000, targetG));
      const ad1Target = clampedG / ad2;
      const newRg = Math.max(20, Math.min(50000, (2 * this.state.R) / Math.max(0.05, ad1Target - 1)));
      this.state.Rg = Math.round(newRg);
      this.updateUIField('input-Rg', this.state.Rg);
      this.calculate();
    };

    if (gainSlider && gainNum) {
      gainSlider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (!isNaN(val)) {
          gainNum.value = val;
          applyTargetGain(val);
        }
      });
      gainNum.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (!isNaN(val) && val > 1) {
          gainSlider.value = Math.min(1000, val);
          applyTargetGain(val);
        }
      });
    }

    const vSupplySelect = document.getElementById('input-Vsupply-select');
    if (vSupplySelect) {
      vSupplySelect.addEventListener('change', (e) => {
        const val = parseFloat(e.target.value);
        if (!isNaN(val)) {
          this.state.Vsupply = val;
          this.calculate();
        }
      });
    }
  }

  bindPresets() {
    const presets = {
      'preset-default': { R: 10000, Rg: 1000, R2: 10000, R3: 10000, Vin: 1.0, Vcm: 1.0 },
      'preset-medium':  { R: 10000, Rg: 200,  R2: 10000, R3: 10000, Vin: 1.0, Vcm: 1.0 },
      'preset-high':    { R: 10000, Rg: 200,  R2: 10000, R3: 50000, Vin: 1.0, Vcm: 1.0 },
      'preset-ad620':   { R: 24700, Rg: 500,  R2: 10000, R3: 10000, Vin: 1.2, Vcm: 1.0 }
    };

    Object.keys(presets).forEach((presetId) => {
      const btn = document.getElementById(presetId);
      if (btn) {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.preset-chip').forEach((c) => c.classList.remove('active'));
          btn.classList.add('active');
          this.setValues(presets[presetId]);
        });
      }
    });
  }

  setValues(newVals) {
    Object.assign(this.state, newVals);
    this.updateUIField('input-R', this.state.R / 1000);
    this.updateUIField('input-Rg', this.state.Rg);
    this.updateUIField('input-R2', this.state.R2 / 1000);
    this.updateUIField('input-R3', this.state.R3 / 1000);
    this.updateUIField('input-Vin', this.state.Vin);
    this.updateUIField('input-Vcm', this.state.Vcm);
    this.calculate();
  }

  resetDefaults() {
    this.state = {
      R: 10000,
      Rg: 1000,
      R2: 10000,
      R3: 10000,
      Vin: 1.0,
      Vcm: 1.0,
      tolerance: 0.1,
      Vsupply: 12.0
    };
    this.updateUIField('input-R', 10);
    this.updateUIField('input-Rg', 1000);
    this.updateUIField('input-R2', 10);
    this.updateUIField('input-R3', 10);
    this.updateUIField('input-Vin', 1.0);
    this.updateUIField('input-Vcm', 1.0);
    this.updateUIField('input-tolerance', 0.1);
    const vSupplySelect = document.getElementById('input-Vsupply-select');
    if (vSupplySelect) vSupplySelect.value = '12';
    document.querySelectorAll('.preset-chip').forEach((c) => c.classList.remove('active'));
    const defBtn = document.getElementById('preset-default');
    if (defBtn) defBtn.classList.add('active');
    this.calculate();
  }

  updateUIField(id, val) {
    const slider = document.getElementById(id);
    const numInput = document.getElementById(`${id}-num`);
    if (slider) slider.value = val;
    if (numInput) numInput.value = val;
  }

  calculate() {
    const { R, Rg, R2, R3, Vin, Vcm, tolerance, Vsupply } = this.state;

    const Ad1 = 1 + (2 * R) / Rg;
    const Ad2 = R3 / R2;
    const totalGain = Ad1 * Ad2;
    const gainDB = 20 * Math.log10(Math.max(1e-6, totalGain));

    const Vin_V = Vin / 1000;
    const Vout_diff = totalGain * Vin_V;

    // Practical CMRR governed by Stage 2 resistor mismatch tolerance (eps = tol / 100)
    const delta = Math.max(0.0001, (tolerance || 0.1) / 100);
    const cmrrDiffStageLinear = (1 + Ad2) / (4 * delta);
    const cmrrTotalLinear = Math.min(1.77e6, Ad1 * cmrrDiffStageLinear); // capped near 125 dB practical IC limit
    const cmrrDB = 20 * Math.log10(Math.max(1, cmrrTotalLinear));

    const Acm = totalGain / cmrrTotalLinear;
    const Vout_cm = Vcm * Acm;

    const Vmax_out = Math.max(0.5, Vsupply - 1.2);
    const isSaturated = Math.abs(Vout_diff) > Vmax_out;
    const saturationMargin = Vmax_out - Math.abs(Vout_diff);

    this.results = {
      R, Rg, R2, R3, Vin, Vcm, tolerance, Vsupply,
      Ad1, Ad2, totalGain, gainDB, Vin_V,
      Vout_diff, Vout_cm,
      cmrrTotalLinear, cmrrDB, Acm,
      isSaturated, Vmax_out, saturationMargin
    };

    this.renderOutputs();
    this.notifyListeners();
  }

  renderOutputs() {
    const r = this.results;

    // Sync Target Gain controls without triggering loop
    const gainSlider = document.getElementById('input-Gain');
    const gainNum = document.getElementById('input-Gain-num');
    if (gainSlider && document.activeElement !== gainSlider) {
      gainSlider.value = Math.min(1000, r.totalGain.toFixed(1));
    }
    if (gainNum && document.activeElement !== gainNum) {
      gainNum.value = r.totalGain.toFixed(1);
    }

    const eqEl = document.getElementById('sim-gain-equation-live');
    if (eqEl) {
      const rgStr = r.Rg >= 1000 ? `${(r.Rg / 1000).toFixed(2)} kΩ` : `${r.Rg.toFixed(0)} Ω`;
      eqEl.innerHTML = `
        <div><strong>G = (1 + 2R / Rg) × (R₃ / R₂)</strong></div>
        <div style="font-family:var(--font-mono); font-size:0.84rem; margin-top:0.25rem; color:var(--vl-blue-dark);">
          G = (1 + 2×${(r.R / 1000).toFixed(1)}kΩ / ${rgStr}) × (${(r.R3 / 1000).toFixed(1)}kΩ / ${(r.R2 / 1000).toFixed(1)}kΩ)
          = <strong>${r.Ad1.toFixed(2)} × ${r.Ad2.toFixed(2)} = ${r.totalGain.toFixed(2)}× (${r.gainDB.toFixed(2)} dB)</strong>
        </div>
      `;
    }

    const satBadge = document.getElementById('calc-sat-indicator');
    if (satBadge) {
      if (r.isSaturated) {
        satBadge.className = 'vl-badge vl-badge-red';
        satBadge.textContent = `Rail Clipped: Vout (${r.Vout_diff.toFixed(2)} V) > ±${r.Vmax_out.toFixed(1)} V`;
      } else {
        satBadge.className = 'vl-badge vl-badge-green';
        satBadge.textContent = `Linear Operation (Headroom: +${r.saturationMargin.toFixed(2)} V)`;
      }
    }
  }

  onChange(listener) {
    this.listeners.push(listener);
  }

  notifyListeners() {
    this.listeners.forEach((fn) => fn(this.results));
  }
}

window.InAmpCalculator = InAmpCalculator;
