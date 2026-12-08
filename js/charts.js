/**
 * Analytical Charts Module (Chart.js)
 * 1. Frequency Response (Bode Magnitude Plot) reacting live to Gain + HPF/LPF/Notch
 * 2. CMRR vs Frequency Characteristic Curve reacting to Stage 1 gain & resistor mismatch
 */

class AnalysisCharts {
  constructor() {
    this.bodeChart = null;
    this.cmrrChart = null;
    this.state = {
      gainDB: 26.44,
      ad1: 21,
      ad2: 1,
      tolerance: 0.1,
      hpfCutoff: 0.5,
      lpfCutoff: 40,
      notchEnabled: true,
      lineFreq: 50
    };
  }

  init(initialState = {}) {
    this.state = { ...this.state, ...initialState };
    this.renderBodePlot();
    this.renderCMRRPlot();
  }

  update(partial) {
    this.state = { ...this.state, ...partial };
    if (this.bodeChart) {
      const freqs = this.getBodeFreqs();
      this.bodeChart.data.datasets[0].data = this.generateBodeData(freqs);
      this.bodeChart.update('none');
    }
    if (this.cmrrChart) {
      const freqs = this.getCmrrFreqs();
      this.cmrrChart.data.datasets[0].data = this.generateCmrrData(freqs);
      this.cmrrChart.update('none');
    }
  }

  getBodeFreqs() {
    return [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 30, 40, 50, 60, 80, 100, 150, 300, 500, 1000, 5000, 10000];
  }

  generateBodeData(freqs) {
    const gbw = 1000000; // 1 MHz op-amp GBWP
    const linearGain = Math.pow(10, this.state.gainDB / 20);
    const fOpAmp = gbw / Math.max(1, linearGain);
    const fHpf = this.state.hpfCutoff > 0 ? this.state.hpfCutoff : 0;
    const fLpf = this.state.lpfCutoff > 0 ? this.state.lpfCutoff : 1e6;
    const fNotch = this.state.lineFreq || 50;

    return freqs.map((f) => {
      const hpf = fHpf > 0 ? f / Math.sqrt(f * f + fHpf * fHpf) : 1;
      // 2nd-order Butterworth LPF magnitude
      const lpf = this.state.lpfCutoff > 0 ? 1 / Math.sqrt(1 + Math.pow(f / fLpf, 4)) : 1;
      const opAmpRoll = 1 / Math.sqrt(1 + Math.pow(f / fOpAmp, 2));

      let notch = 1;
      if (this.state.notchEnabled) {
        const bw = fNotch / 10; // Q = 10
        const num = Math.abs(f * f - fNotch * fNotch);
        const den = Math.sqrt(num * num + Math.pow(f * bw, 2));
        notch = Math.max(0.02, num / Math.max(1e-6, den));
      }

      const mag = linearGain * hpf * lpf * opAmpRoll * notch;
      return 20 * Math.log10(Math.max(1e-4, mag));
    });
  }

  renderBodePlot() {
    const ctx = document.getElementById('bode-chart-canvas');
    if (!ctx) return;

    const freqs = this.getBodeFreqs();
    this.bodeChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: freqs.map((f) => (f >= 1000 ? `${f / 1000}k` : `${f}`)),
        datasets: [
          {
            label: 'System Transfer Gain |H(f)| (dB)',
            data: this.generateBodeData(freqs),
            borderColor: '#1565c0',
            backgroundColor: 'rgba(21, 101, 192, 0.1)',
            fill: true,
            tension: 0.2,
            borderWidth: 2.2,
            pointRadius: 2.5,
            pointBackgroundColor: '#1565c0'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#334155', font: { size: 11 } } },
          tooltip: {
            callbacks: {
              title: (c) => `Frequency: ${c[0].label} Hz`,
              label: (c) => `Magnitude: ${c.raw.toFixed(2)} dB`
            }
          }
        },
        scales: {
          x: {
            title: { display: true, text: 'Frequency (Hz)', color: '#475569' },
            ticks: { color: '#475569', maxRotation: 45 }
          },
          y: {
            title: { display: true, text: 'Gain (dB)', color: '#475569' },
            ticks: { color: '#475569' },
            suggestedMin: -20,
            suggestedMax: 60
          }
        }
      }
    });
  }

  getCmrrFreqs() {
    return [1, 5, 10, 25, 50, 60, 100, 200, 500, 1000, 5000, 10000];
  }

  generateCmrrData(freqs) {
    const eps = Math.max(0.0001, (this.state.tolerance || 0.1) / 100);
    const cmrrLow = 20 * Math.log10(Math.max(1, (this.state.ad1 * (1 + this.state.ad2)) / (4 * eps)));
    const dcCmrr = Math.min(125, cmrrLow);
    const fPole = 150;
    return freqs.map((f) => dcCmrr - 10 * Math.log10(1 + Math.pow(f / fPole, 2)));
  }

  renderCMRRPlot() {
    const ctx = document.getElementById('cmrr-chart-canvas');
    if (!ctx) return;

    const freqs = this.getCmrrFreqs();
    this.cmrrChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: freqs.map((f) => (f >= 1000 ? `${f / 1000}k` : `${f}`)),
        datasets: [
          {
            label: 'Common-Mode Rejection Ratio (dB)',
            data: this.generateCmrrData(freqs),
            borderColor: '#f37021',
            backgroundColor: 'rgba(243, 112, 33, 0.1)',
            fill: true,
            tension: 0.2,
            borderWidth: 2.2,
            pointRadius: 2.5,
            pointBackgroundColor: '#f37021'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#334155', font: { size: 11 } } },
          tooltip: {
            callbacks: {
              title: (c) => `Frequency: ${c[0].label} Hz`,
              label: (c) => `CMRR: ${c.raw.toFixed(1)} dB (${Math.round(Math.pow(10, c.raw / 20)).toLocaleString()}×)`
            }
          }
        },
        scales: {
          x: {
            title: { display: true, text: 'Frequency (Hz)', color: '#475569' },
            ticks: { color: '#475569' }
          },
          y: {
            title: { display: true, text: 'CMRR (dB)', color: '#475569' },
            ticks: { color: '#475569' },
            suggestedMin: 30,
            suggestedMax: 125
          }
        }
      }
    });
  }
}

window.AnalysisCharts = AnalysisCharts;
