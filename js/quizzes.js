/**
 * Interactive Pretest & Posttest Assessment Engine
 * 10 MCQs for Pretest + 10 MCQs for Posttest with automatic grading,
 * percentage score, Pass/Fail status (Posttest >= 60%), explanations, and retake.
 */

const PRETEST_QUESTIONS = [
  {
    q: 'What is the typical peak-to-peak differential amplitude range of a surface human ECG signal?',
    options: [
      '0.5 mV to 4.0 mV',
      '50 mV to 200 mV',
      '1.0 V to 5.0 V',
      '5 µV to 20 µV'
    ],
    answer: 0,
    explanation: 'Surface ECG biopotentials measured across standard limb leads typically range between 0.5 mV and 4.0 mV peak-to-peak (with Lead II R-wave peaks around 1.0–1.6 mV).'
  },
  {
    q: 'Which diagnostic frequency bandwidth is recommended by AHA/AAMI standards for clinical electrocardiography?',
    options: [
      '50 Hz to 500 Hz',
      '0.05 Hz to 150 Hz',
      '1 kHz to 10 kHz',
      '0 Hz to 5 Hz'
    ],
    answer: 1,
    explanation: 'Diagnostic ECG requires 0.05 Hz to 150 Hz to preserve low-frequency ST-segment fidelity without distortion while capturing sharp QRS high-frequency edges.'
  },
  {
    q: 'Why is a standard single-op-amp difference amplifier unsuitable as a direct ECG front-end?',
    options: [
      'It cannot amplify DC signals',
      'It has low and unequal input impedances that load high-impedance skin electrodes',
      'It requires three separate power supplies',
      'It produces infinite gain at all frequencies'
    ],
    answer: 1,
    explanation: 'Human skin-electrode contact impedance ranges from 10 kΩ to 100 kΩ. A 1-op-amp subtractor has low, unequal input impedances, causing signal attenuation and severe CMRR degradation.'
  },
  {
    q: 'In a three-op-amp instrumentation amplifier, what is the primary function of the first stage (Op-Amps A1 and A2)?',
    options: [
      'To act as a 50 Hz notch filter',
      'To convert differential signals to single-ended output',
      'To provide ultra-high input impedance (>10 GΩ) and differential gain with unity common-mode gain',
      'To attenuate the ECG signal before digitization'
    ],
    answer: 2,
    explanation: 'The non-inverting input buffers A1 and A2 isolate the patient electrodes (>10 GΩ input impedance) and amplify differential signals by (1 + 2R/Rg) while passing common-mode signals at unity gain (Acm1 = 1).'
  },
  {
    q: 'Which resistor controls the differential gain of a classic 3-op-amp instrumentation amplifier without upsetting resistor bridge balance?',
    options: [
      'Load resistor RL',
      'Gain-setting resistor Rg',
      'Power-supply decoupling resistor',
      'Reference ground resistor'
    ],
    answer: 1,
    explanation: 'Only differential current flows through Rg (Ig = (V1 - V2)/Rg). Common-mode voltages produce zero current through Rg, so changing Rg adjusts gain without harming CMRR.'
  },
  {
    q: 'What does Common-Mode Rejection Ratio (CMRR) measure in an instrumentation amplifier?',
    options: [
      'The ratio of supply voltage to output voltage',
      'The ability to amplify differential signals while rejecting signals common to both inputs',
      'The maximum slew rate of the output stage',
      'The ratio of input resistance to output resistance'
    ],
    answer: 1,
    explanation: 'CMRR = 20 log10(|Ad / Acm|). It quantifies how effectively the amplifier suppresses common-mode interference (like 50/60 Hz mains hum) present equally on both leads.'
  },
  {
    q: 'What is the dominant source of 50 Hz / 60 Hz common-mode interference in ECG recordings?',
    options: [
      'Internal thermal noise of the heart muscle',
      'Capacitive coupling of AC mains power lines onto the human body',
      'High-frequency RF interference from cardiac pacemakers',
      'Quantization noise of the oscilloscope'
    ],
    answer: 1,
    explanation: 'The human body acts as an antenna capacitively coupled to surrounding 50/60 Hz AC wiring, inducing common-mode voltages of 1–3 V relative to earth ground.'
  },
  {
    q: 'For the 3-op-amp instrumentation amplifier formula G = (1 + 2R/Rg) × (R3/R2), what is G if R = 10 kΩ, Rg = 1 kΩ, R2 = 10 kΩ, and R3 = 10 kΩ?',
    options: [
      '11',
      '20',
      '21',
      '42'
    ],
    answer: 2,
    explanation: 'Ad1 = 1 + (2 × 10 kΩ)/1 kΩ = 1 + 20 = 21; Ad2 = 10 kΩ / 10 kΩ = 1; Total Gain G = 21 × 1 = 21.'
  },
  {
    q: 'Which ECG waveform component corresponds to rapid ventricular depolarization?',
    options: [
      'P wave',
      'QRS complex',
      'T wave',
      'PR segment'
    ],
    answer: 1,
    explanation: 'The QRS complex represents rapid electrical depolarization of the right and left ventricles via the His-Purkinje system.'
  },
  {
    q: 'Which type of noise causes slow wandering of the ECG baseline at frequencies below 0.5 Hz?',
    options: [
      'Respiration and patient movement artifact',
      '50 Hz mains power hum',
      'Op-amp shot noise',
      'Thermal resistor noise'
    ],
    answer: 0,
    explanation: 'Breathing and slight electrode-skin movement produce low-frequency baseline drift (~0.15–0.5 Hz), removed using a high-pass filter.'
  }
];

const POSTTEST_QUESTIONS = [
  {
    q: 'If R = 10 kΩ, R2 = 10 kΩ, R3 = 10 kΩ, and you decrease Rg from 1 kΩ to 200 Ω, what happens to the total differential gain G?',
    options: [
      'It decreases from 21 to 5',
      'It increases from 21 to 101',
      'It remains constant at 21',
      'It increases from 21 to 201'
    ],
    answer: 1,
    explanation: 'G = (1 + 2R/Rg) × (R3/R2) = (1 + 20,000 / 200) × 1 = 1 + 100 = 101.'
  },
  {
    q: 'In the simulation, why does setting a high instrumentation amplifier gain (e.g., G = 5000) with a 3 mV ECG input cause flat-topping on the output trace?',
    options: [
      'The high-pass filter blocks the R-wave',
      'The amplified output exceeds the op-amp ±Vcc rail headroom (saturation)',
      'CMRR drops to zero at high gain',
      'The sampling rate becomes too high'
    ],
    answer: 1,
    explanation: '3 mV × 5000 = 15 V peak, which exceeds typical ±12 V supply rail headroom (~±10.8 V max), causing output clipping/saturation.'
  },
  {
    q: 'Suppose a 1.0 V (50 Hz) common-mode signal is present at both inputs of an instrumentation amplifier with Gain G = 100 and CMRR = 100 dB. What is the residual 50 Hz common-mode output amplitude?',
    options: [
      '100 V',
      '1.0 V',
      '1.0 mV',
      '10 µV'
    ],
    answer: 2,
    explanation: 'CMRR = 100 dB corresponds to 10^(100/20) = 10^5. Common-mode gain Acm = G / CMRR = 100 / 10^5 = 10^-3. Thus Vcm_out = 1.0 V × 10^-3 = 1.0 mV.'
  },
  {
    q: 'How does increasing resistor tolerance mismatch (ΔR/R) in the Stage 2 subtractor (R2, R3) affect the instrumentation amplifier?',
    options: [
      'It increases input impedance',
      'It significantly degrades CMRR, allowing more 50/60 Hz hum into the output',
      'It lowers the high-pass cutoff frequency',
      'It eliminates baseline wander'
    ],
    answer: 1,
    explanation: 'Subtractor CMRR is inversely proportional to resistor mismatch ε = ΔR/R: CMRR ≈ Ad1(1 + Ad2) / (4ε). Poor matching leaks common-mode noise into the output.'
  },
  {
    q: 'In the signal conditioning chain, what is the specific role of the 0.5 Hz High-Pass Filter (HPF)?',
    options: [
      'To remove high-frequency EMG muscle noise',
      'To remove DC offset and low-frequency respiratory baseline wander',
      'To boost the R-wave amplitude by 20 dB',
      'To reject 50 Hz power-line interference'
    ],
    answer: 1,
    explanation: 'A high-pass filter blocks DC polarization offsets and slow baseline drift (< 0.5 Hz) while passing the higher-frequency P-QRS-T components.'
  },
  {
    q: 'Why is a 40 Hz (or 150 Hz) Low-Pass Filter applied after the instrumentation amplifier?',
    options: [
      'To attenuate high-frequency EMG muscle tremor and out-of-band noise',
      'To reject 0.25 Hz respiration drift',
      'To increase common-mode voltage',
      'To double the input impedance'
    ],
    answer: 0,
    explanation: 'Electromyogram (EMG) muscle artifacts span 20 Hz to several hundred Hz. A low-pass filter limits bandwidth to the ECG band, improving output SNR.'
  },
  {
    q: 'What happens to the -3 dB upper cutoff frequency (bandwidth) of an op-amp stage with GBWP = 1 MHz when its gain is increased from 20 to 200?',
    options: [
      'Bandwidth increases from 50 kHz to 500 kHz',
      'Bandwidth decreases from 50 kHz to 5 kHz',
      'Bandwidth stays constant at 1 MHz',
      'Bandwidth becomes 0.05 Hz'
    ],
    answer: 1,
    explanation: 'By constant Gain-Bandwidth Product (BW = GBWP / Gain), increasing gain by 10× reduces the -3 dB bandwidth by 10× (from 50 kHz to 5 kHz).'
  },
  {
    q: 'Why must Ag/AgCl electrode half-cell DC potentials (±100 to ±300 mV) be considered when choosing first-stage gain?',
    options: [
      'Because excessive DC gain in Stage 1 can saturate the op-amps before AC coupling can remove the DC offset',
      'Because half-cell potentials improve CMRR',
      'Because DC offsets are always common-mode and never differential',
      'Because half-cell potentials occur at 50 Hz'
    ],
    answer: 0,
    explanation: 'Differential electrode offset (tens of mV) is amplified along with the ECG; keeping front-end gain moderate (e.g., 10–50×) before AC coupling prevents rail saturation.'
  },
  {
    q: 'What additional benefit does a Right-Leg Drive (RLD) circuit provide in clinical ECG front-ends?',
    options: [
      'It replaces the need for power supplies',
      'It senses, inverts, and feeds back common-mode body voltage to actively cancel 50/60 Hz interference',
      'It converts analog ECG directly into USB packets',
      'It amplifies only the T-wave'
    ],
    answer: 1,
    explanation: 'The RLD circuit forms an active common-mode feedback loop on the patient, reducing common-mode displacement voltage by an extra 20–30 dB and improving patient safety.'
  },
  {
    q: 'In our experiment, which combination of stages yields the cleanest extracted P-QRS-T waveform in the presence of 50 Hz hum, drift, and EMG noise?',
    options: [
      '1-op-amp subtractor with 5% resistors and no filters',
      '3-op-amp In-Amp (high CMRR, matched resistors) followed by HPF, LPF, and 50/60 Hz Notch filter',
      'Unity-gain buffer with LPF set to 1 Hz',
      'High gain (G = 10,000) with ±5 V supply rails'
    ],
    answer: 1,
    explanation: 'The 3-op-amp In-Amp rejects common-mode mains hum while buffering high skin impedance, and subsequent HPF + LPF + Notch filtering removes drift, EMG, and residual mains interference.'
  }
];

class QuizManager {
  constructor({ containerId, questions, title, passingPercent = null, storageKey }) {
    this.container = document.getElementById(containerId);
    this.questions = questions;
    this.title = title;
    this.passingPercent = passingPercent; // null for Pretest, 60 for Posttest
    this.storageKey = storageKey;
    this.submitted = false;
    this.userAnswers = new Array(questions.length).fill(null);

    if (this.container) {
      this.render();
    }
  }

  render() {
    let bannerHtml = '';
    if (this.submitted) {
      const score = this.questions.reduce((acc, q, i) => acc + (this.userAnswers[i] === q.answer ? 1 : 0), 0);
      const pct = Math.round((score / this.questions.length) * 100);
      const hasThreshold = this.passingPercent !== null;
      const passed = !hasThreshold || pct >= this.passingPercent;

      bannerHtml = `
        <div class="quiz-result-banner" style="background:${passed ? 'var(--vl-green-bg)' : 'var(--vl-red-bg)'}; border-color:${passed ? '#8fd1a2' : '#f1a7a7'};">
          <div>
            <h4 style="margin:0 0 0.25rem; color:${passed ? 'var(--vl-green)' : 'var(--vl-red)'}; font-size:1.1rem;">
              ${this.title} Result: ${score} / ${this.questions.length} (${pct}%)
            </h4>
            <div style="font-size:0.88rem; color:var(--vl-text);">
              ${hasThreshold
                ? `Passing Threshold: <strong>${this.passingPercent}%</strong> &nbsp;|&nbsp; Status: <strong style="color:${passed ? 'var(--vl-green)' : 'var(--vl-red)'};">${passed ? 'PASS' : 'FAIL — Review Theory & Retake'}</strong>`
                : 'Review the explanations below before proceeding to the Procedure and Simulation.'}
            </div>
          </div>
          <button type="button" class="vl-btn vl-btn-orange quiz-retake-btn">Retake ${this.title}</button>
        </div>
      `;
    }

    const qHtml = this.questions.map((item, idx) => {
      const chosen = this.userAnswers[idx];
      let cardClass = 'quiz-question-card';
      if (this.submitted) {
        cardClass += chosen === item.answer ? ' correct' : ' incorrect';
      }

      const optsHtml = item.options.map((opt, optIdx) => {
        let optClass = 'quiz-option-label';
        if (this.submitted) {
          if (optIdx === item.answer) optClass += ' opt-correct';
          else if (optIdx === chosen && chosen !== item.answer) optClass += ' opt-wrong';
        }
        const checkedAttr = chosen === optIdx ? 'checked' : '';
        const disabledAttr = this.submitted ? 'disabled' : '';
        const letter = String.fromCharCode(65 + optIdx);

        return `
          <label class="${optClass}">
            <input type="radio" name="${this.storageKey}-q-${idx}" value="${optIdx}" ${checkedAttr} ${disabledAttr}>
            <span><strong>${letter}.</strong> ${opt}</span>
          </label>
        `;
      }).join('');

      const expHtml = this.submitted
        ? `<div class="quiz-explanation"><strong>Explanation:</strong> ${item.explanation}</div>`
        : '';

      return `
        <div class="${cardClass}">
          <div class="quiz-q-title">Q${idx + 1}. ${item.q}</div>
          <div class="quiz-options">${optsHtml}</div>
          ${expHtml}
        </div>
      `;
    }).join('');

    const actionsHtml = !this.submitted
      ? `
        <div style="display:flex; align-items:center; gap:1rem; flex-wrap:wrap; margin-top:1rem;">
          <button type="button" class="vl-btn vl-btn-primary quiz-submit-btn">Submit ${this.title}</button>
          <span class="quiz-warn-msg" style="color:var(--vl-red); font-size:0.86rem; font-weight:600;"></span>
        </div>
      `
      : `
        <div style="margin-top:1rem;">
          <button type="button" class="vl-btn vl-btn-orange quiz-retake-btn">Retake ${this.title}</button>
        </div>
      `;

    this.container.innerHTML = `${bannerHtml}${qHtml}${actionsHtml}`;
    this.bindEvents();
  }

  bindEvents() {
    this.container.querySelectorAll('input[type="radio"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        const parts = e.target.name.split('-q-');
        const qIdx = parseInt(parts[1], 10);
        this.userAnswers[qIdx] = parseInt(e.target.value, 10);
      });
    });

    const submitBtn = this.container.querySelector('.quiz-submit-btn');
    if (submitBtn) {
      submitBtn.addEventListener('click', () => {
        const unanswered = this.userAnswers.filter((v) => v === null).length;
        if (unanswered > 0) {
          const warn = this.container.querySelector('.quiz-warn-msg');
          if (warn) warn.textContent = `Please answer all questions before submitting (${unanswered} remaining).`;
          return;
        }
        this.submitted = true;
        this.render();
        this.container.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    this.container.querySelectorAll('.quiz-retake-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.submitted = false;
        this.userAnswers = new Array(this.questions.length).fill(null);
        this.render();
      });
    });
  }
}

window.PRETEST_QUESTIONS = PRETEST_QUESTIONS;
window.POSTTEST_QUESTIONS = POSTTEST_QUESTIONS;
window.QuizManager = QuizManager;
