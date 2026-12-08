/**
 * Virtual Lab Master Controller
 * Manages section navigation (AIM -> THEORY -> PRETEST -> PROCEDURE -> SIMULATION -> POSTTEST -> REFERENCES -> FEEDBACK),
 * interactive ECG explorer, procedure checklist, 3D viewer, DSP simulator, charts, quizzes, and feedback form.
 */

const SECTION_ORDER = [
  { id: 'aim',        label: 'Aim' },
  { id: 'theory',     label: 'Theory' },
  { id: 'pretest',    label: 'Pretest' },
  { id: 'procedure',  label: 'Procedure' },
  { id: 'simulation', label: 'Simulation' },
  { id: 'posttest',   label: 'Posttest' },
  { id: 'references', label: 'References' },
  { id: 'feedback',   label: 'Feedback' }
];

document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initECGExplorer();
  initProcedureChecklist();
  initQuizzes();
  initFeedbackForm();

  // Initialize Circuit Diagram in Theory
  const circuit = new CircuitDiagram('circuit-svg-container');
  window.circuitDiagram = circuit;

  // Initialize Simulation Modules
  const calculator = new InAmpCalculator();
  calculator.init();
  const threeViewer = new ThreeLabViewer('three-lab-canvas');
  const charts = new AnalysisCharts();

  const simulator = new ECGSimulator({
    canvasId: 'sim-scope-canvas',
    onTelemetryUpdate: (metrics, sim) => updateSimulationResultsUI(metrics, calculator.results, sim)
  });

  window.inAmpCalc = calculator;
  window.threeViewer = threeViewer;
  window.ecgSim = simulator;
  window.analysisCharts = charts;
  charts.init({
    gainDB: calculator.results.gainDB,
    ad1: calculator.results.Ad1,
    ad2: calculator.results.Ad2,
    tolerance: calculator.results.tolerance,
    hpfCutoff: simulator.params.hpfCutoff,
    lpfCutoff: simulator.params.lpfCutoff,
    notchEnabled: simulator.params.notchEnabled,
    lineFreq: simulator.params.lineFreq
  });

  // Wire Calculator -> Simulator, 3D Viewer, Charts, Theory Circuit
  calculator.onChange((res) => {
    simulator.updateParams({
      amplitude: res.Vin,
      gain: res.totalGain,
      cmrrDb: res.cmrrDB,
      vcm: res.Vcm,
      vSupply: res.Vsupply
    });

    if (threeViewer) {
      threeViewer.syncState({
        running: simulator.isRunning,
        vinMv: res.Vin,
        vcmV: res.Vcm,
        gain: res.totalGain,
        rgOhms: res.Rg,
        rOhms: res.R,
        r2Ohms: res.R2,
        r3Ohms: res.R3,
        vSupply: res.Vsupply,
        vOutV: res.Vout_diff,
        cmrrDb: res.cmrrDB,
        saturated: res.isSaturated
      });
    }

    charts.update({
      gainDB: res.gainDB,
      ad1: res.Ad1,
      ad2: res.Ad2,
      tolerance: res.tolerance
    });

    circuit.updateValues({
      R: res.R,
      Rg: res.Rg,
      R2: res.R2,
      R3: res.R3,
      Vin: res.Vin_V,
      Vcm: res.Vcm
    });

    updateSimulationResultsUI(simulator.computeMetrics(), res, simulator);
  });

  // Initial sync to Simulator & 3D Viewer
  calculator.calculate();

  bindSimulationControls(simulator, calculator, threeViewer, charts);
  bindThreeViewerControls(threeViewer);
  initObservationLogger(simulator, calculator);

  // Render KaTeX equations across document
  renderKatexIn(document.body);
});

/* ==========================================================================
   VIRTUAL LABS SECTION NAVIGATION
   ========================================================================== */
function initNavigation() {
  const navButtons = document.querySelectorAll('.vl-nav-btn[data-section]');
  const sections = document.querySelectorAll('.vl-section');
  const breadcrumbCurrent = document.getElementById('vl-breadcrumb-current');
  const sidebar = document.getElementById('vl-sidebar');
  const mobileBtn = document.getElementById('vl-mobile-menu-btn');

  function activateSection(sectionId, pushHash = true) {
    const valid = SECTION_ORDER.some((s) => s.id === sectionId);
    const targetId = valid ? sectionId : 'aim';

    navButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-section') === targetId);
    });

    sections.forEach((sec) => {
      sec.classList.toggle('active', sec.id === `section-${targetId}`);
    });

    const meta = SECTION_ORDER.find((s) => s.id === targetId);
    if (breadcrumbCurrent && meta) {
      breadcrumbCurrent.textContent = meta.label;
    }

    if (pushHash) {
      history.replaceState(null, '', `#${targetId}`);
    }

    if (sidebar) sidebar.classList.remove('open');

    // Trigger canvas resize when Simulation opens
    if (targetId === 'simulation') {
      setTimeout(() => {
        if (window.threeViewer) window.threeViewer.resize();
        if (window.ecgSim) {
          window.ecgSim.resizeCanvas();
          window.ecgSim.render();
        }
      }, 60);
    }

    const activeEl = document.getElementById(`section-${targetId}`);
    if (activeEl) renderKatexIn(activeEl);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activateSection(btn.getAttribute('data-section'));
    });
  });

  // Prev / Next section buttons inside content
  document.querySelectorAll('[data-goto-section]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activateSection(btn.getAttribute('data-goto-section'));
    });
  });

  if (mobileBtn && sidebar) {
    mobileBtn.addEventListener('click', () => {
      sidebar.classList.toggle('open');
    });
  }

  // Initial hash routing
  const initialHash = window.location.hash.replace('#', '').toLowerCase();
  activateSection(initialHash || 'aim', false);

  window.addEventListener('hashchange', () => {
    const h = window.location.hash.replace('#', '').toLowerCase();
    if (h) activateSection(h, false);
  });
}

function renderKatexIn(el) {
  if (window.renderMathInElement && el) {
    window.renderMathInElement(el, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false }
      ],
      throwOnError: false
    });
  }
}

/* ==========================================================================
   INTERACTIVE ECG SEGMENT EXPLORER (THEORY)
   ========================================================================== */
const ECG_SEGMENTS = {
  pwave: {
    name: 'P Wave',
    duration: '80 – 100 ms',
    amplitude: '0.1 – 0.25 mV',
    origin: 'Sinoatrial (SA) node activation & atrial depolarization',
    clinical: 'Represents sequential depolarization of the right and left atria. Absent P waves or sawtooth baseline may indicate atrial fibrillation or flutter.'
  },
  prsegment: {
    name: 'PR Interval',
    duration: '120 – 200 ms',
    amplitude: 'Isoelectric (0 mV baseline)',
    origin: 'Atrioventricular (AV) nodal conduction delay',
    clinical: 'Allows ventricles to fill before ventricular contraction. Prolongation (> 200 ms) indicates first-degree AV nodal block.'
  },
  qrs: {
    name: 'QRS Complex',
    duration: '60 – 100 ms',
    amplitude: '1.0 – 3.5 mV (Lead II R-peak)',
    origin: 'Rapid ventricular depolarization via His-Purkinje system',
    clinical: 'Contains dominant ECG frequency energy (10–30 Hz). Used for heart rate detection (R-R interval). Widened QRS (> 120 ms) suggests bundle branch block.'
  },
  stsegment: {
    name: 'ST Segment',
    duration: '80 – 120 ms',
    amplitude: 'Isoelectric baseline',
    origin: 'Ventricular action potential plateau (Phase 2)',
    clinical: 'Critical diagnostic region: ST elevation or depression indicates myocardial ischemia/infarction. Excessive HPF cutoff (> 0.5 Hz) can distort the ST segment!'
  },
  twave: {
    name: 'T Wave',
    duration: '120 – 160 ms',
    amplitude: '0.2 – 0.5 mV',
    origin: 'Ventricular repolarization (Phase 3)',
    clinical: 'Represents recovery of ventricular myocardium. Tall peaked T waves can indicate hyperkalemia; inverted T waves may reflect ischemia.'
  },
  qtinterval: {
    name: 'QT Interval',
    duration: '360 – 440 ms',
    amplitude: 'Q onset to T end',
    origin: 'Total ventricular electrical systole',
    clinical: 'Prolonged corrected QT (QTc) increases arrhythmia risk (Torsades de Pointes).'
  }
};

function initECGExplorer() {
  const buttons = document.querySelectorAll('.seg-btn');
  const titleEl = document.getElementById('seg-title');
  const durEl = document.getElementById('seg-duration');
  const ampEl = document.getElementById('seg-amplitude');
  const originEl = document.getElementById('seg-origin');
  const clinEl = document.getElementById('seg-clinical');

  function selectSegment(segKey) {
    const data = ECG_SEGMENTS[segKey];
    if (!data) return;
    buttons.forEach((b) => b.classList.toggle('active', b.getAttribute('data-segment') === segKey));
    if (titleEl) titleEl.textContent = data.name;
    if (durEl) durEl.textContent = data.duration;
    if (ampEl) ampEl.textContent = data.amplitude;
    if (originEl) originEl.textContent = data.origin;
    if (clinEl) clinEl.textContent = data.clinical;

    document.querySelectorAll('.ecg-svg-region').forEach((r) => {
      const match = r.getAttribute('data-seg') === segKey;
      r.setAttribute('opacity', match ? '0.35' : '0.08');
    });
  }

  buttons.forEach((btn) => btn.addEventListener('click', () => selectSegment(btn.getAttribute('data-segment'))));
  document.querySelectorAll('.ecg-svg-clickable').forEach((el) => {
    el.addEventListener('click', () => selectSegment(el.getAttribute('data-seg')));
  });
  selectSegment('qrs');
}

/* ==========================================================================
   PROCEDURE CHECKLIST
   ========================================================================== */
function initProcedureChecklist() {
  const checkboxes = document.querySelectorAll('.proc-check');
  const countEl = document.getElementById('proc-progress-count');

  const updateCount = () => {
    let done = 0;
    checkboxes.forEach((cb) => {
      const card = cb.closest('.proc-step-card');
      if (cb.checked) {
        done++;
        if (card) card.classList.add('done');
      } else if (card) {
        card.classList.remove('done');
      }
    });
    if (countEl) countEl.textContent = `${done} / ${checkboxes.length} steps completed`;
  };

  checkboxes.forEach((cb) => cb.addEventListener('change', updateCount));
  updateCount();
}

/* ==========================================================================
   PRETEST & POSTTEST QUIZZES
   ========================================================================== */
function initQuizzes() {
  new QuizManager({
    containerId: 'pretest-container',
    questions: window.PRETEST_QUESTIONS,
    title: 'Pretest',
    passingPercent: null,
    storageKey: 'pretest'
  });

  new QuizManager({
    containerId: 'posttest-container',
    questions: window.POSTTEST_QUESTIONS,
    title: 'Posttest',
    passingPercent: 60,
    storageKey: 'posttest'
  });
}

/* ==========================================================================
   SIMULATION CONTROLS & RESULTS WIRING
   ========================================================================== */
function bindSimulationControls(simulator, calculator, threeViewer, charts) {
  const btnStart = document.getElementById('sim-btn-start');
  const btnStop = document.getElementById('sim-btn-stop');
  const btnReset = document.getElementById('sim-btn-reset');
  const btnResetResults = document.getElementById('sim-btn-reset-again');
  const statusBadge = document.getElementById('sim-run-status');

  const syncRunBadge = () => {
    if (statusBadge) {
      statusBadge.className = simulator.isRunning ? 'vl-badge vl-badge-green' : 'vl-badge vl-badge-amber';
      statusBadge.textContent = simulator.isRunning ? 'Running (250 Hz)' : 'Stopped';
    }
    if (threeViewer) {
      threeViewer.syncState({ running: simulator.isRunning });
    }
  };

  if (btnStart) {
    btnStart.addEventListener('click', () => {
      simulator.start();
      syncRunBadge();
    });
  }

  if (btnStop) {
    btnStop.addEventListener('click', () => {
      simulator.stop();
      syncRunBadge();
    });
  }

  const doFullReset = () => {
    calculator.resetDefaults();
    const bpmEl = document.getElementById('sim-bpm');
    const noiseEl = document.getElementById('sim-noise-level');
    const lineFreqEl = document.getElementById('sim-line-freq');
    const hpfEl = document.getElementById('sim-hpf-select');
    const lpfEl = document.getElementById('sim-lpf-select');
    const notchEl = document.getElementById('sim-notch-toggle');

    if (bpmEl) bpmEl.value = 72;
    if (noiseEl) noiseEl.value = 45;
    if (lineFreqEl) lineFreqEl.value = '50';
    if (hpfEl) hpfEl.value = '0.5';
    if (lpfEl) lpfEl.value = '40';
    if (notchEl) notchEl.checked = true;

    const bpmLbl = document.getElementById('sim-bpm-val');
    if (bpmLbl) bpmLbl.textContent = '72 BPM (1.20 Hz)';
    const noiseLbl = document.getElementById('sim-noise-val');
    if (noiseLbl) noiseLbl.textContent = '45%';

    simulator.updateParams({
      bpm: 72,
      noiseLevel: 0.45,
      lineFreq: 50,
      hpfCutoff: 0.5,
      lpfCutoff: 40,
      notchEnabled: true
    });
    charts.update({ hpfCutoff: 0.5, lpfCutoff: 40, notchEnabled: true, lineFreq: 50 });
    simulator.prepopulateBuffer();
    simulator.start();
    syncRunBadge();
    if (threeViewer) threeViewer.syncState({ bpm: 72, running: true });
  };

  if (btnReset) btnReset.addEventListener('click', doFullReset);
  if (btnResetResults) btnResetResults.addEventListener('click', doFullReset);

  // Heart Rate (BPM)
  const bpmSlider = document.getElementById('sim-bpm');
  const bpmVal = document.getElementById('sim-bpm-val');
  if (bpmSlider) {
    bpmSlider.addEventListener('input', (e) => {
      const bpm = parseInt(e.target.value, 10);
      if (bpmVal) bpmVal.textContent = `${bpm} BPM (${(bpm / 60).toFixed(2)} Hz)`;
      simulator.updateParams({ bpm });
      if (threeViewer) threeViewer.syncState({ bpm });
    });
  }

  // Differential Noise Level (Drift + EMG)
  const noiseSlider = document.getElementById('sim-noise-level');
  const noiseVal = document.getElementById('sim-noise-val');
  if (noiseSlider) {
    noiseSlider.addEventListener('input', (e) => {
      const pct = parseInt(e.target.value, 10);
      if (noiseVal) noiseVal.textContent = `${pct}%`;
      simulator.updateParams({ noiseLevel: pct / 100 });
    });
  }

  // Power-line frequency (50 / 60 Hz)
  const lineFreqSelect = document.getElementById('sim-line-freq');
  if (lineFreqSelect) {
    lineFreqSelect.addEventListener('change', (e) => {
      const f = parseInt(e.target.value, 10);
      simulator.updateParams({ lineFreq: f });
      charts.update({ lineFreq: f });
    });
  }

  // Filters: HPF, LPF, Notch
  const hpfSelect = document.getElementById('sim-hpf-select');
  if (hpfSelect) {
    hpfSelect.addEventListener('change', (e) => {
      const fc = parseFloat(e.target.value);
      simulator.updateParams({ hpfCutoff: fc });
      charts.update({ hpfCutoff: fc });
    });
  }

  const lpfSelect = document.getElementById('sim-lpf-select');
  if (lpfSelect) {
    lpfSelect.addEventListener('change', (e) => {
      const fc = parseFloat(e.target.value);
      simulator.updateParams({ lpfCutoff: fc });
      charts.update({ lpfCutoff: fc });
    });
  }

  const notchToggle = document.getElementById('sim-notch-toggle');
  if (notchToggle) {
    notchToggle.addEventListener('change', (e) => {
      simulator.updateParams({ notchEnabled: e.target.checked });
      charts.update({ notchEnabled: e.target.checked });
    });
  }

  // Trace visibility checkboxes
  ['clean', 'noisy', 'amp', 'filt'].forEach((key) => {
    const cb = document.getElementById(`trace-toggle-${key}`);
    if (cb) {
      cb.addEventListener('change', (e) => {
        simulator.visibleTraces[key] = e.target.checked;
        simulator.render();
      });
    }
  });

  // Scope display mode (Stacked vs Overlay)
  const modeSelect = document.getElementById('scope-display-mode');
  if (modeSelect) {
    modeSelect.addEventListener('change', (e) => {
      simulator.displayMode = e.target.value;
      simulator.render();
    });
  }

  syncRunBadge();
}

function updateSimulationResultsUI(m, r, sim) {
  if (!m || !r) return;

  const setTxt = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };

  // Telemetry strip under oscilloscope
  setTxt('tel-in-vpp', `${m.inPkPkMv.toFixed(2)} mV`);
  setTxt('tel-out-vpp', m.outPkPkV >= 1 ? `${m.outPkPkV.toFixed(3)} V` : `${(m.outPkPkV * 1000).toFixed(1)} mV`);
  setTxt('tel-cmrr', `${r.cmrrDB.toFixed(1)} dB`);
  setTxt('tel-snr-out', `${m.postFiltSnrDb.toFixed(1)} dB`);

  // Noise Rejection Demonstration panel
  setTxt('nr-in-vcm', `${r.Vcm.toFixed(2)} V pk (${m.vcmRmsV.toFixed(2)} V rms @ ${sim.params.lineFreq} Hz)`);
  setTxt('nr-out-vcm', m.residualCmOutMv < 1 ? `${(m.residualCmOutMv * 1000).toFixed(1)} µV` : `${m.residualCmOutMv.toFixed(3)} mV`);
  setTxt('nr-cmrr', `${r.cmrrDB.toFixed(1)} dB (${Math.round(r.cmrrTotalLinear).toLocaleString()}×)`);
  setTxt('nr-snr-in', `${m.inSnrDb.toFixed(1)} dB`);
  setTxt('nr-snr-pre', `${m.preFiltSnrDb.toFixed(1)} dB`);
  setTxt('nr-snr-post', `${m.postFiltSnrDb.toFixed(1)} dB`);
  setTxt('nr-snr-gain', `+${m.snrImprovementDb.toFixed(1)} dB`);

  // Final Simulation Results Card
  setTxt('res-in-v', `${r.Vin.toFixed(2)} mV pk (${m.inSignalRmsMv.toFixed(2)} mV rms)`);
  setTxt('res-out-v', `${r.Vout_diff >= 1 ? r.Vout_diff.toFixed(3) + ' V' : (r.Vout_diff * 1000).toFixed(2) + ' mV'} (Measured Pk-Pk: ${m.outPkPkV.toFixed(3)} V)`);
  setTxt('res-gain', `${r.totalGain.toFixed(2)}× (${r.gainDB.toFixed(2)} dB)`);
  setTxt('res-cmrr', `${r.cmrrDB.toFixed(1)} dB`);
  const cmAttenPct = Math.max(0, (1 - (m.residualCmOutMv / Math.max(0.001, r.Vcm * 1000))) * 100);
  setTxt('res-noise-red', `CM Rejection: ${cmAttenPct.toFixed(4)}% | ΔSNR: +${m.snrImprovementDb.toFixed(1)} dB`);
  setTxt('res-wf-comp', `Pre-Filter Residual Noise: ${m.preFiltNoiseRmsMv.toFixed(2)} mV rms → Post-Filter: ${m.postFiltNoiseRmsMv.toFixed(2)} mV rms`);

  const obsEl = document.getElementById('res-final-obs');
  if (obsEl) {
    const notes = [];
    if (m.saturated) {
      notes.push(`Warning: Output is clipping at ±${m.vMax.toFixed(1)} V supply rails. Reduce Rg-driven gain or Vin amplitude.`);
    } else if (r.Vout_diff < 0.2) {
      notes.push(`Output amplitude (${(r.Vout_diff * 1000).toFixed(1)} mV) is relatively small for typical ADC ranges; try lowering Rg to raise Stage 1 gain.`);
    } else {
      notes.push(`Clean linear amplification achieved (${r.Vout_diff.toFixed(3)} V peak) within ±${m.vMax.toFixed(1)} V headroom.`);
    }
    if (r.cmrrDB < 75) {
      notes.push(`Notice: Resistor mismatch (±${r.tolerance}%) degraded CMRR to ${r.cmrrDB.toFixed(1)} dB, leaking ${m.residualCmOutMv.toFixed(2)} mV of ${sim.params.lineFreq} Hz interference.`);
    } else {
      notes.push(`Common-mode ${sim.params.lineFreq} Hz interference (${r.Vcm.toFixed(1)} V) is suppressed to ${m.residualCmOutMv < 1 ? (m.residualCmOutMv * 1000).toFixed(1) + ' µV' : m.residualCmOutMv.toFixed(2) + ' mV'} via CMRR = ${r.cmrrDB.toFixed(1)} dB.`);
    }
    notes.push(
      sim.params.hpfCutoff > 0 || sim.params.lpfCutoff > 0 || sim.params.notchEnabled
        ? `Post-filtering improves SNR from ${m.inSnrDb.toFixed(1)} dB to ${m.postFiltSnrDb.toFixed(1)} dB while preserving P-QRS-T morphology.`
        : `Post-filters are disabled; enable HPF/LPF/Notch to suppress differential drift and EMG noise.`
    );
    obsEl.innerHTML = notes.map((n) => `<li>${n}</li>`).join('');
  }
}

/* ==========================================================================
   3D VIEWER CONTROLS & A-FRAME VR MODAL
   ========================================================================== */
function bindThreeViewerControls(viewer) {
  if (!viewer) return;

  document.querySelectorAll('[data-cam-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-cam-preset]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      viewer.setCameraPreset(btn.getAttribute('data-cam-preset'));
    });
  });

  const btnZoomIn = document.getElementById('three-zoom-in');
  const btnZoomOut = document.getElementById('three-zoom-out');
  const btnReset = document.getElementById('three-reset-cam');
  const btnLabels = document.getElementById('three-toggle-labels');

  if (btnZoomIn) btnZoomIn.addEventListener('click', () => viewer.zoomBy(0.82));
  if (btnZoomOut) btnZoomOut.addEventListener('click', () => viewer.zoomBy(1.22));
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      viewer.setCameraPreset('overview');
      document.querySelectorAll('[data-cam-preset]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-cam-preset') === 'overview');
      });
    });
  }
  if (btnLabels) {
    btnLabels.addEventListener('click', () => {
      const visible = viewer.toggleLabels();
      btnLabels.textContent = visible ? 'Hide Labels' : 'Show Labels';
    });
  }

  document.querySelectorAll('.hotspot-pill[data-comp]').forEach((pill) => {
    pill.addEventListener('click', () => viewer.selectComponent(pill.getAttribute('data-comp')));
  });

  // Optional local CAD file loader (.glb, .gltf, .obj, .stl)
  const fileInput = document.getElementById('three-local-file');
  const restoreBtn = document.getElementById('three-restore-workbench');
  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (f) {
        viewer.loadLocalModelFile(f);
        if (restoreBtn) restoreBtn.style.display = 'inline-flex';
      }
    });
  }
  if (restoreBtn) {
    restoreBtn.addEventListener('click', () => {
      viewer.restoreDefaultWorkbench();
      restoreBtn.style.display = 'none';
      if (fileInput) fileInput.value = '';
    });
  }

  // A-Frame original VR room modal
  const openVrBtn = document.getElementById('btn-open-aframe-vr');
  const closeVrBtn = document.getElementById('btn-close-aframe-vr');
  const vrModal = document.getElementById('aframe-vr-modal');
  const vrFrame = document.getElementById('aframe-vr-iframe');

  if (openVrBtn && vrModal && vrFrame) {
    openVrBtn.addEventListener('click', () => {
      if (!vrFrame.src) vrFrame.src = 'https://sakshichaturvedi-er.github.io/ECGsignal/';
      vrModal.classList.add('active');
    });
  }
  if (closeVrBtn && vrModal) {
    closeVrBtn.addEventListener('click', () => vrModal.classList.remove('active'));
  }
}

/* ==========================================================================
   OBSERVATION TABLE & CSV EXPORT
   ========================================================================== */
function initObservationLogger(simulator, calculator) {
  const obsRows = [];
  const tbody = document.getElementById('sim-obs-tbody');
  const btnRecord = document.getElementById('btn-record-obs');
  const btnClear = document.getElementById('btn-clear-obs');
  const btnCsv = document.getElementById('btn-export-csv');

  const renderObs = () => {
    if (!tbody) return;
    if (obsRows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:var(--vl-text-muted);">No observations recorded yet. Adjust Rg, Vin, or Vcm and click "Record Observation".</td></tr>';
      return;
    }
    tbody.innerHTML = obsRows.map((row, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${row.rg}</td>
        <td>${row.gain}</td>
        <td>${row.vin}</td>
        <td>${row.vout}</td>
        <td>${row.cmrr}</td>
        <td>${row.snr}</td>
      </tr>
    `).join('');
  };

  if (btnRecord) {
    btnRecord.addEventListener('click', () => {
      const r = calculator.results;
      const m = simulator.computeMetrics();
      obsRows.push({
        rg: r.Rg >= 1000 ? `${(r.Rg / 1000).toFixed(2)} kΩ` : `${r.Rg.toFixed(0)} Ω`,
        gain: `${r.totalGain.toFixed(2)}× (${r.gainDB.toFixed(1)} dB)`,
        vin: `${r.Vin.toFixed(2)} mV`,
        vout: r.Vout_diff >= 1 ? `${r.Vout_diff.toFixed(3)} V` : `${(r.Vout_diff * 1000).toFixed(1)} mV`,
        cmrr: `${r.cmrrDB.toFixed(1)} dB`,
        snr: `${m.postFiltSnrDb.toFixed(1)} dB`
      });
      renderObs();
    });
  }

  if (btnClear) {
    btnClear.addEventListener('click', () => {
      obsRows.length = 0;
      renderObs();
    });
  }

  if (btnCsv) {
    btnCsv.addEventListener('click', () => {
      ExportUtils.downloadCSV(calculator.results, simulator, simulator.computeMetrics());
    });
  }

  renderObs();
}

/* ==========================================================================
   FEEDBACK FORM
   ========================================================================== */
function initFeedbackForm() {
  const form = document.getElementById('vl-feedback-form');
  const confirmBox = document.getElementById('feedback-confirm-box');
  const anotherBtn = document.getElementById('feedback-another-btn');

  if (!form || !confirmBox) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('fb-name').value.trim();
    const email = document.getElementById('fb-email').value.trim();
    const ratingEl = form.querySelector('input[name="fb-rating"]:checked');
    const exp = document.getElementById('fb-experience').value;
    const suggestions = document.getElementById('fb-suggestions').value.trim();

    if (!name) return;

    const rating = ratingEl ? ratingEl.value : '5';
    try {
      const list = JSON.parse(localStorage.getItem('ecg_vlab_feedback_session') || '[]');
      list.push({ name, email, rating, exp, suggestions, at: new Date().toISOString() });
      localStorage.setItem('ecg_vlab_feedback_session', JSON.stringify(list));
    } catch (_) { /* ignore storage errors */ }

    document.getElementById('fb-confirm-summary').innerHTML = `
      <strong>Submitted Summary:</strong><br>
      Student Name: ${escapeHtml(name)}<br>
      ${email ? `Email: ${escapeHtml(email)}<br>` : ''}
      Experiment Rating: ${rating} / 5 &nbsp;|&nbsp; Learning Experience: ${escapeHtml(exp)}
    `;

    form.style.display = 'none';
    confirmBox.style.display = 'block';
  });

  if (anotherBtn) {
    anotherBtn.addEventListener('click', () => {
      form.reset();
      confirmBox.style.display = 'none';
      form.style.display = 'block';
    });
  }
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}
