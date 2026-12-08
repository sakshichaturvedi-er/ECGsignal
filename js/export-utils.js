/**
 * Export Utilities for Virtual Lab Simulation Data
 * Exports circuit parameters, theoretical gain/CMRR, and 4-trace oscilloscope samples to CSV.
 */

class ExportUtils {
  static downloadCSV(calcResults, simInstance, metrics) {
    const timestamp = new Date().toISOString();
    let csv = `VIRTUAL LAB REPORT: DESIGN AND ANALYSIS OF AN INSTRUMENTATION AMPLIFIER FOR ECG SIGNAL EXTRACTION\n`;
    csv += `Generated: ${timestamp}\n`;
    csv += `Note: Software-based educational simulation\n\n`;

    csv += `[CIRCUIT & AMPLIFIER PARAMETERS]\n`;
    csv += `Parameter,Value,Unit\n`;
    csv += `Buffer Feedback Resistor (R),${calcResults.R},Ohms\n`;
    csv += `Gain Setting Resistor (Rg),${calcResults.Rg},Ohms\n`;
    csv += `Subtractor Resistor (R2),${calcResults.R2},Ohms\n`;
    csv += `Subtractor Feedback Resistor (R3),${calcResults.R3},Ohms\n`;
    csv += `Resistor Matching Tolerance,${calcResults.tolerance},%\n`;
    csv += `Supply Rails (±Vcc),±${calcResults.Vsupply},V\n`;
    csv += `Stage 1 Gain (Ad1),${calcResults.Ad1.toFixed(4)},linear\n`;
    csv += `Stage 2 Gain (Ad2),${calcResults.Ad2.toFixed(4)},linear\n`;
    csv += `Total Gain (G),${calcResults.totalGain.toFixed(4)},linear\n`;
    csv += `Total Gain (dB),${calcResults.gainDB.toFixed(2)},dB\n`;
    csv += `Practical CMRR,${calcResults.cmrrDB.toFixed(2)},dB\n\n`;

    if (metrics) {
      csv += `[MEASURED SIMULATION METRICS]\n`;
      csv += `Input ECG Peak-to-Peak,${metrics.inPkPkMv.toFixed(3)},mV\n`;
      csv += `Output ECG Peak-to-Peak,${metrics.outPkPkV.toFixed(4)},V\n`;
      csv += `Residual Common-Mode Output,${metrics.residualCmOutMv.toFixed(4)},mV\n`;
      csv += `Input SNR,${metrics.inSnrDb.toFixed(2)},dB\n`;
      csv += `Post-Filter Output SNR,${metrics.postFiltSnrDb.toFixed(2)},dB\n`;
      csv += `Net SNR Improvement,${metrics.snrImprovementDb.toFixed(2)},dB\n\n`;
    }

    if (simInstance && simInstance.cleanBuffer) {
      csv += `[OSCILLOSCOPE WAVEFORM SAMPLES (LAST 120 SAMPLES @ 250 Hz)]\n`;
      csv += `Sample,Time_s,Original_ECG_mV,Noisy_Input_mV,Amplified_PreFilter_V,Filtered_Output_V\n`;
      const len = Math.min(120, simInstance.bufferLength);
      const curr = simInstance.currentIndex;
      for (let i = 0; i < len; i++) {
        const idx = (curr - len + i + simInstance.bufferLength) % simInstance.bufferLength;
        const t = (i * simInstance.dt).toFixed(4);
        csv += `${i + 1},${t},${simInstance.cleanBuffer[idx].toFixed(4)},${simInstance.noisyBuffer[idx].toFixed(4)},${simInstance.ampBuffer[idx].toFixed(5)},${simInstance.filtBuffer[idx].toFixed(5)}\n`;
      }
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `ECG_VirtualLab_Simulation_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

window.ExportUtils = ExportUtils;
