/**
 * ECG Signal Simulator & Instrumentation Amplifier DSP Engine
 * Generates realistic Lead II P-QRS-T waveforms (Gaussian model),
 * simulates differential & common-mode noise, models 3-Op-Amp In-Amp CMRR & rail saturation,
 * applies real IIR HPF, 2nd-order Butterworth LPF, and 50/60 Hz Biquad Notch filters,
 * and computes genuine rolling-window RMS, SNR, and Noise Reduction metrics.
 */

class ECGSimulator {
  constructor(options = {}) {
    this.canvas = document.getElementById(options.canvasId || 'sim-scope-canvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;

    this.isRunning = false;
    this.time = 0;
    this.fs = 250; // 250 Hz sample rate
    this.dt = 1 / this.fs;
    this.bufferLength = 600; // 2.4 seconds window

    // 4 synchronized waveform buffers
    this.cleanBuffer = new Float32Array(this.bufferLength); // mV
    this.noisyBuffer = new Float32Array(this.bufferLength); // mV
    this.ampBuffer = new Float32Array(this.bufferLength);   // V (pre-filter)
    this.filtBuffer = new Float32Array(this.bufferLength);  // V (post-filter)
    this.idealOutBuffer = new Float32Array(this.bufferLength); // V (ideal scaled ECG for real SNR math)
    this.currentIndex = 0;

    // Trace visibility & display mode
    this.visibleTraces = {
      clean: true,
      noisy: true,
      amp: true,
      filt: true
    };
    this.displayMode = 'stacked'; // 'stacked' | 'overlay'

    // Simulation & Amplifier Parameters
    this.params = {
      bpm: 72,
      amplitude: 1.0,      // mV differential R-peak scale
      gain: 21.0,          // Total In-Amp gain (linear)
      cmrrDb: 94.4,        // Practical CMRR (dB)
      vcm: 1.0,            // Common-mode 50/60 Hz interference (V peak)
      lineFreq: 50,        // 50 Hz or 60 Hz mains
      noiseLevel: 0.45,    // Differential environmental noise factor (0..1.5)
      vSupply: 12.0,       // ±Vcc supply rails (V)
      hpfCutoff: 0.5,      // Hz (0 = Off)
      lpfCutoff: 40,       // Hz (0 = Off)
      notchEnabled: true   // 50/60 Hz notch filter
    };

    // Real IIR filter states
    this.resetFilterStates();

    // Gaussian cardiac morphology (Lead II)
    this.morphology = [
      { name: 'P', theta: -1.15, a: 0.16, b: 0.09 },
      { name: 'Q', theta: -0.22, a: -0.15, b: 0.032 },
      { name: 'R', theta: 0.0,   a: 1.00, b: 0.042 },
      { name: 'S', theta: 0.22,  a: -0.28, b: 0.035 },
      { name: 'T', theta: 1.12,  a: 0.30, b: 0.19 }
    ];

    this.animationFrameId = null;
    this.lastTimestamp = 0;
    this.onTelemetryUpdate = options.onTelemetryUpdate || null;

    if (this.canvas) {
      this.init();
    }
  }

  init() {
    this.resizeCanvas();
    window.addEventListener('resize', () => {
      this.resizeCanvas();
      this.render();
    });
    this.prepopulateBuffer();
    this.start();
  }

  resizeCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(rect.width * dpr);
      this.canvas.height = Math.floor(rect.height * dpr);
    }
  }

  resetFilterStates() {
    this.hpfPrevX = 0;
    this.hpfPrevY = 0;
    this.lpfState = { x1: 0, x2: 0, y1: 0, y2: 0 };
    this.notchState = { x1: 0, x2: 0, y1: 0, y2: 0 };
  }

  prepopulateBuffer() {
    this.time = 0;
    this.currentIndex = 0;
    this.resetFilterStates();
    for (let i = 0; i < this.bufferLength; i++) {
      this.stepSimulation();
    }
    this.render();
    this.emitMetrics();
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  stop() {
    this.isRunning = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.render();
    this.emitMetrics();
  }

  reset() {
    this.stop();
    this.prepopulateBuffer();
  }

  updateParams(partial) {
    this.params = { ...this.params, ...partial };
    // If paused/stopped, recompute window immediately so UI changes reflect live on scope
    if (!this.isRunning) {
      this.prepopulateBuffer();
    }
  }

  loop(timestamp) {
    if (!this.isRunning) return;
    const elapsed = Math.min(0.08, Math.max(0, (timestamp - this.lastTimestamp) / 1000));
    const steps = Math.max(1, Math.round(elapsed / this.dt));
    for (let i = 0; i < steps; i++) {
      this.stepSimulation();
    }
    this.render();
    this.emitMetrics();
    this.lastTimestamp = timestamp;
    this.animationFrameId = requestAnimationFrame((t) => this.loop(t));
  }

  // Deterministic pseudo-noise helper mixed with mild jitter for repeatable EMG simulation
  emgSample(t) {
    const s1 = Math.sin(2 * Math.PI * 73 * t) * 0.45;
    const s2 = Math.sin(2 * Math.PI * 119 * t + 1.1) * 0.35;
    const s3 = (Math.random() * 2 - 1) * 0.25;
    return s1 + s2 + s3;
  }

  applyHPF(x) {
    const fc = this.params.hpfCutoff;
    if (!fc || fc <= 0) return x;
    const rc = 1 / (2 * Math.PI * fc);
    const alpha = rc / (rc + this.dt);
    const y = alpha * (this.hpfPrevY + x - this.hpfPrevX);
    this.hpfPrevX = x;
    this.hpfPrevY = y;
    return y;
  }

  applyLPF(x) {
    const fc = this.params.lpfCutoff;
    if (!fc || fc <= 0 || fc >= this.fs * 0.48) return x;
    // 2nd-order Butterworth IIR LPF via bilinear transform
    const ita = 1 / Math.tan((Math.PI * fc) / this.fs);
    const q = Math.SQRT2;
    const b0 = 1 / (1 + q * ita + ita * ita);
    const b1 = 2 * b0;
    const b2 = b0;
    const a1 = 2 * (ita * ita - 1) * b0;
    const a2 = -(1 - q * ita + ita * ita) * b0;

    const st = this.lpfState;
    const y = b0 * x + b1 * st.x1 + b2 * st.x2 + a1 * st.y1 + a2 * st.y2;
    st.x2 = st.x1;
    st.x1 = x;
    st.y2 = st.y1;
    st.y1 = y;
    return y;
  }

  applyNotch(x) {
    if (!this.params.notchEnabled) return x;
    const f0 = this.params.lineFreq || 50;
    const w0 = (2 * Math.PI * f0) / this.fs;
    const Q = 10;
    const alpha = Math.sin(w0) / (2 * Q);
    const cosW0 = Math.cos(w0);

    const b0 = 1;
    const b1 = -2 * cosW0;
    const b2 = 1;
    const a0 = 1 + alpha;
    const a1 = -2 * cosW0;
    const a2 = 1 - alpha;

    const st = this.notchState;
    const y = (b0 / a0) * x + (b1 / a0) * st.x1 + (b2 / a0) * st.x2
            - (a1 / a0) * st.y1 - (a2 / a0) * st.y2;
    st.x2 = st.x1;
    st.x1 = x;
    st.y2 = st.y1;
    st.y1 = y;
    return y;
  }

  stepSimulation() {
    this.time += this.dt;
    const T = 60 / this.params.bpm;
    const phase = ((this.time % T) / T) * 2 * Math.PI - Math.PI;

    // 1. Clean differential ECG signal (mV)
    let cleanEcg = 0;
    for (let i = 0; i < this.morphology.length; i++) {
      const w = this.morphology[i];
      let dTheta = phase - w.theta;
      while (dTheta > Math.PI) dTheta -= 2 * Math.PI;
      while (dTheta < -Math.PI) dTheta += 2 * Math.PI;
      cleanEcg += w.a * Math.exp(-(dTheta * dTheta) / (2 * w.b * w.b));
    }
    cleanEcg *= this.params.amplitude;

    // 2. Noise components
    const nl = this.params.noiseLevel;
    const driftMv = nl * 0.35 * Math.sin(2 * Math.PI * 0.25 * this.time); // 0.25 Hz baseline wander (mV)
    const emgMv = nl * 0.16 * this.emgSample(this.time);                 // EMG tremor (mV)
    // Coupled mains pickup on raw lead (for noisy input visibility, ~0.2% capacitive coupling of Vcm)
    const coupledHumMv = this.params.vcm * 1.8 * Math.sin(2 * Math.PI * this.params.lineFreq * this.time);

    const noisyInputMv = cleanEcg + driftMv + emgMv + coupledHumMv;

    // 3. Instrumentation Amplifier Stage
    // True Common-Mode Rejection: Vcm_out = Vcm * (Gain / CMRR_linear)
    const cmrrLinear = Math.pow(10, this.params.cmrrDb / 20);
    const acm = this.params.gain / cmrrLinear;
    const cmResidualV = this.params.vcm * acm * Math.sin(2 * Math.PI * this.params.lineFreq * this.time);

    // Ideal amplified signal (V)
    const idealOutV = (cleanEcg * this.params.gain) / 1000;

    // Pre-filter amplified output (V): amplified differential ECG + drift + EMG + CM residual
    let ampOutV = ((cleanEcg + driftMv + emgMv) * this.params.gain) / 1000 + cmResidualV;

    // Supply rail saturation
    const vMax = Math.max(0.5, this.params.vSupply - 1.2);
    ampOutV = Math.max(-vMax, Math.min(vMax, ampOutV));

    // 4. Signal Conditioning Filters (HPF -> LPF -> Notch)
    let filtOutV = this.applyHPF(ampOutV);
    filtOutV = this.applyLPF(filtOutV);
    filtOutV = this.applyNotch(filtOutV);
    filtOutV = Math.max(-vMax, Math.min(vMax, filtOutV));

    // Store in ring buffers
    this.cleanBuffer[this.currentIndex] = cleanEcg;
    this.noisyBuffer[this.currentIndex] = noisyInputMv;
    this.ampBuffer[this.currentIndex] = ampOutV;
    this.filtBuffer[this.currentIndex] = filtOutV;
    this.idealOutBuffer[this.currentIndex] = Math.max(-vMax, Math.min(vMax, idealOutV));

    this.currentIndex = (this.currentIndex + 1) % this.bufferLength;
  }

  computeMetrics() {
    const N = this.bufferLength;
    let sumCleanSq = 0;
    let sumInNoiseSq = 0;
    let sumIdealOutSq = 0;
    let sumPreNoiseSq = 0;
    let sumPostNoiseSq = 0;

    let minIn = Infinity, maxIn = -Infinity;
    let minOut = Infinity, maxOut = -Infinity;

    for (let i = 0; i < N; i++) {
      const c = this.cleanBuffer[i];
      const nIn = this.noisyBuffer[i] - c;
      const idealV = this.idealOutBuffer[i];
      const ampV = this.ampBuffer[i];
      const filtV = this.filtBuffer[i];

      sumCleanSq += c * c;
      sumInNoiseSq += nIn * nIn;
      sumIdealOutSq += idealV * idealV;
      sumPreNoiseSq += (ampV - idealV) * (ampV - idealV);
      sumPostNoiseSq += (filtV - idealV) * (filtV - idealV);

      if (c < minIn) minIn = c;
      if (c > maxIn) maxIn = c;
      if (filtV < minOut) minOut = filtV;
      if (filtV > maxOut) maxOut = filtV;
    }

    const inSignalRmsMv = Math.sqrt(sumCleanSq / N);
    const inDiffNoiseRmsMv = Math.sqrt(sumInNoiseSq / N);
    const vcmRmsV = this.params.vcm / Math.SQRT2;
    const totalInNoiseRmsMv = Math.hypot(inDiffNoiseRmsMv, vcmRmsV * 1000);

    const outSignalRmsV = Math.sqrt(sumIdealOutSq / N);
    const preFiltNoiseRmsV = Math.sqrt(sumPreNoiseSq / N);
    const postFiltNoiseRmsV = Math.sqrt(sumPostNoiseSq / N);

    // Input SNR (differential + common-mode interference environment)
    const inSnrDb = 20 * Math.log10(Math.max(1e-6, inSignalRmsMv) / Math.max(1e-6, totalInNoiseRmsMv));
    const preFiltSnrDb = 20 * Math.log10(Math.max(1e-6, outSignalRmsV) / Math.max(1e-6, preFiltNoiseRmsV));
    const postFiltSnrDb = 20 * Math.log10(Math.max(1e-6, outSignalRmsV) / Math.max(1e-6, postFiltNoiseRmsV));

    const cmrrLinear = Math.pow(10, this.params.cmrrDb / 20);
    const residualCmOutMv = (this.params.vcm * (this.params.gain / cmrrLinear)) * 1000;
    const snrImprovementDb = postFiltSnrDb - inSnrDb;
    const vMax = Math.max(0.5, this.params.vSupply - 1.2);
    const saturated = (this.params.amplitude * this.params.gain / 1000) > vMax;

    return {
      inPkPkMv: maxIn - minIn,
      inSignalRmsMv,
      vcmRmsV,
      residualCmOutMv,
      outPkPkV: maxOut - minOut,
      outSignalRmsV,
      preFiltNoiseRmsMv: preFiltNoiseRmsV * 1000,
      postFiltNoiseRmsMv: postFiltNoiseRmsV * 1000,
      inSnrDb,
      preFiltSnrDb,
      postFiltSnrDb,
      snrImprovementDb,
      saturated,
      vMax
    };
  }

  emitMetrics() {
    if (this.onTelemetryUpdate) {
      this.onTelemetryUpdate(this.computeMetrics(), this);
    }
  }

  render() {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return;

    // Background & Oscilloscope Reticle
    ctx.fillStyle = '#04101d';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#0e2a45';
    ctx.lineWidth = 1;
    const cols = 12;
    const rows = 8;
    for (let i = 1; i < cols; i++) {
      ctx.beginPath();
      ctx.moveTo((i / cols) * w, 0);
      ctx.lineTo((i / cols) * w, h);
      ctx.stroke();
    }
    for (let j = 1; j < rows; j++) {
      ctx.beginPath();
      ctx.moveTo(0, (j / rows) * h);
      ctx.lineTo(w, (j / rows) * h);
      ctx.stroke();
    }

    const traces = [
      { key: 'clean', label: '1. Original ECG Input (mV)', color: '#38bdf8', buffer: this.cleanBuffer, unit: 'mV' },
      { key: 'noisy', label: '2. Noisy ECG Input (mV)', color: '#f59e0b', buffer: this.noisyBuffer, unit: 'mV' },
      { key: 'amp',   label: '3. Amplified Output (Pre-Filter, V)', color: '#c084fc', buffer: this.ampBuffer, unit: 'V' },
      { key: 'filt',  label: '4. Filtered ECG Output (V)', color: '#10b981', buffer: this.filtBuffer, unit: 'V' }
    ].filter((t) => this.visibleTraces[t.key]);

    if (traces.length === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Select at least one waveform trace above to display.', w / 2, h / 2);
      return;
    }

    const inRangeMv = Math.max(1.2, this.params.amplitude * 1.45 + this.params.vcm * 2.0 + this.params.noiseLevel * 0.6);
    const outRangeV = Math.max(0.05, Math.min(this.params.vSupply, (this.params.amplitude * this.params.gain / 1000) * 1.45 + 0.02));

    if (this.displayMode === 'stacked') {
      const bandH = h / traces.length;
      traces.forEach((tr, idx) => {
        const yTop = idx * bandH;
        const cy = yTop + bandH * 0.56;
        const range = tr.unit === 'mV' ? inRangeMv : outRangeV;
        const scaleY = (bandH * 0.36) / range;

        // Band divider & zero line
        if (idx > 0) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
          ctx.beginPath();
          ctx.moveTo(0, yTop);
          ctx.lineTo(w, yTop);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(0, cy);
        ctx.lineTo(w, cy);
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw trace
        ctx.strokeStyle = tr.color;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let i = 0; i < this.bufferLength; i++) {
          const bufIdx = (this.currentIndex + i) % this.bufferLength;
          const x = (i / (this.bufferLength - 1)) * w;
          const y = Math.max(yTop + 18, Math.min(yTop + bandH - 6, cy - tr.buffer[bufIdx] * scaleY));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Channel Label
        ctx.fillStyle = tr.color;
        ctx.font = 'bold 12px "Fira Code", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${tr.label}  [±${range.toFixed(tr.unit === 'mV' ? 1 : 2)} ${tr.unit}]`, 10, yTop + 16);
      });
    } else {
      // Normalized overlay mode (all traces normalized to their peak scale so shapes can be directly compared)
      const cy = h * 0.54;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();

      traces.forEach((tr, idx) => {
        const range = tr.unit === 'mV' ? inRangeMv : outRangeV;
        const scaleY = (h * 0.36) / range;
        ctx.strokeStyle = tr.color;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let i = 0; i < this.bufferLength; i++) {
          const bufIdx = (this.currentIndex + i) % this.bufferLength;
          const x = (i / (this.bufferLength - 1)) * w;
          const y = Math.max(24, Math.min(h - 10, cy - tr.buffer[bufIdx] * scaleY));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.fillStyle = tr.color;
        ctx.font = 'bold 12px "Fira Code", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(tr.label, 12, 20 + idx * 16);
      });
    }

    // Status corner watermark
    ctx.fillStyle = this.isRunning ? '#10b981' : '#f59e0b';
    ctx.font = 'bold 12px "Fira Code", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(this.isRunning ? '● LIVE SWEEP (250 Hz)' : '■ STOPPED / PAUSED', w - 12, 18);
  }
}

window.ECGSimulator = ECGSimulator;
