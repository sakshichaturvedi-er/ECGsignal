/**
 * Interactive 3D Instrumentation Amplifier & ECG Virtual Lab Workbench
 * Built with Three.js + OrbitControls.
 * Recreates and upgrades the 3D bench apparatus from the ECGsignal A-Frame model:
 *  - Lab Bench, Dual-Rail DC Power Supply, ECG Patient Simulator & RA/LA/RL Leads
 *  - Solderless Breadboard with 3-Op-Amp Topology (A1, A2, A3), R, R2, R3, rotating Rg knob, Vout
 *  - Rotate, Zoom, Pan, Reset Camera, Preset Angles, Clickable Component Hotspots & Labels
 *  - Optional local GLB/GLTF/OBJ/STL file preview loader
 */

class ThreeLabViewer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    this.interactives = [];
    this.labelSprites = [];
    this.labelsVisible = true;
    this.selectedKey = 'inamp';
    this.customLoadedGroup = null;

    // Live simulation telemetry synced from simulator/calculator
    this.simState = {
      running: true,
      bpm: 72,
      vinMv: 1.0,
      vcmV: 1.0,
      gain: 21.0,
      rgOhms: 1000,
      rOhms: 10000,
      r2Ohms: 10000,
      r3Ohms: 10000,
      vSupply: 12.0,
      vOutV: 0.021,
      cmrrDb: 94.4,
      saturated: false
    };

    // Dynamic 3D references
    this.parts = {};
    this.signalPulses = [];
    this.clock = new THREE.Clock();

    this.componentInfo = {
      psu: {
        title: 'Dual-Rail DC Power Supply (±Vcc)',
        role: 'Supplies symmetric positive and negative DC rails (+Vcc / -Vcc) to power Op-Amps A1, A2, and A3.',
        spec: () => `Active Rails: ${this.simState.running ? `±${this.simState.vSupply.toFixed(1)} V ON` : 'STANDBY (OFF)'} | Headroom Limit: ±${(this.simState.vSupply - 1.2).toFixed(1)} V`
      },
      ecg_sim: {
        title: 'ECG Patient Simulator (Lead II Source)',
        role: 'Generates low-amplitude P-QRS-T cardiac biopotentials coupled with common-mode 50/60 Hz interference.',
        spec: () => `Heart Rate: ${this.simState.bpm} BPM | Differential Vin: ${this.simState.vinMv.toFixed(2)} mV | Common-Mode Vcm: ${this.simState.vcmV.toFixed(2)} V`
      },
      leads: {
        title: 'Patient Electrode Leads (RA, LA, RL)',
        role: 'Red (RA) & Yellow (LA) feed differential inputs V₁ & V₂ to A₁/A₂; Green (RL) provides common reference.',
        spec: () => `Skin-Electrode Impedance: ~10–100 kΩ | Buffered by >10 GΩ In-Amp inputs`
      },
      a1_a2: {
        title: 'Stage 1 Input Buffers (Op-Amps A₁ & A₂)',
        role: 'Non-inverting high-impedance buffers cross-coupled via R and Rg. Amplifies differential ECG while passing Vcm at unity gain.',
        spec: () => `Ad₁ = 1 + 2R/Rg = ${(1 + (2 * this.simState.rOhms) / this.simState.rgOhms).toFixed(2)}× | Common-Mode Gain Acm₁ = 1.00×`
      },
      rg_knob: {
        title: 'Gain-Setting Resistor & Rotary Control (Rg)',
        role: 'Single external resistor bridging A₁ and A₂ inverting pins. Rotating Rg tunes overall gain without degrading CMRR.',
        spec: () => `Rg = ${this.simState.rgOhms >= 1000 ? (this.simState.rgOhms / 1000).toFixed(2) + ' kΩ' : this.simState.rgOhms.toFixed(0) + ' Ω'} | Feedback R = ${(this.simState.rOhms / 1000).toFixed(1)} kΩ`
      },
      a3: {
        title: 'Stage 2 Differential Subtractor (Op-Amp A₃)',
        role: 'Subtracts buffered outputs (Vo₂ - Vo₁) with gain R₃/R₂, cancelling common-mode 50/60 Hz interference.',
        spec: () => `Ad₂ = R₃/R₂ = ${(this.simState.r3Ohms / this.simState.r2Ohms).toFixed(2)}× | Practical CMRR: ${this.simState.cmrrDb.toFixed(1)} dB`
      },
      inamp: {
        title: '3-Op-Amp Instrumentation Amplifier Breadboard',
        role: 'Complete two-stage analog front-end mounted on solderless breadboard with precision resistors and decoupled rails.',
        spec: () => `Total Gain G = ${this.simState.gain.toFixed(2)}× (${(20 * Math.log10(Math.max(1, this.simState.gain))).toFixed(2)} dB)`
      },
      vout: {
        title: 'Amplified Output Terminal (Vout)',
        role: 'Single-ended amplified ECG signal ready for post-filtering (HPF, LPF, Notch) and oscilloscope / ADC capture.',
        spec: () => `Peak Vout: ${Math.abs(this.simState.vOutV) >= 1 ? this.simState.vOutV.toFixed(3) + ' V' : (this.simState.vOutV * 1000).toFixed(2) + ' mV'} | Status: ${this.simState.saturated ? 'RAIL CLIPPED' : 'LINEAR'}`
      }
    };

    if (this.canvas && window.THREE) {
      this.init();
    }
  }

  init() {
    const width = this.canvas.clientWidth || 760;
    const height = this.canvas.clientHeight || 410;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe3ebf3);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 50);
    this.camera.position.set(0.35, 1.55, 2.35);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // OrbitControls (Rotate, Zoom, Pan)
    if (THREE.OrbitControls) {
      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.07;
      this.controls.target.set(0, 0.36, 0);
      this.controls.minDistance = 0.65;
      this.controls.maxDistance = 5.5;
      this.controls.maxPolarAngle = Math.PI * 0.49;
    }

    this.setupLights();
    this.buildWorkbenchModel();
    this.bindEvents();
    this.selectComponent('inamp');
    this.animate();
  }

  setupLights() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.72);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.75);
    dirLight.position.set(2.5, 4.5, 3.0);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    this.scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0xcbe2ff, 0.32);
    fillLight.position.set(-2.5, 2.0, -2.0);
    this.scene.add(fillLight);
  }

  makeCanvasTexture(width, height, drawFn) {
    const cv = document.createElement('canvas');
    cv.width = width;
    cv.height = height;
    const ctx = cv.getContext('2d');
    drawFn(ctx, width, height);
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return { cv, ctx, tex };
  }

  addLabelSprite(text, position, bgColor = '#0a4275') {
    const { tex } = this.makeCanvasTexture(280, 64, (ctx, w, h) => {
      ctx.fillStyle = bgColor;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(4, 8, w - 8, h - 16, 12) : ctx.fillRect(4, 8, w - 8, h - 16);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2);
    });
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(position);
    sprite.scale.set(0.36, 0.085, 1);
    sprite.renderOrder = 10;
    this.scene.add(sprite);
    this.labelSprites.push(sprite);
    return sprite;
  }

  registerInteractive(mesh, key) {
    mesh.userData.compKey = key;
    this.interactives.push(mesh);
  }

  buildWorkbenchModel() {
    this.workbenchGroup = new THREE.Group();
    this.scene.add(this.workbenchGroup);

    // 1. Lab Table Top & Frame (from ECGsignal geometry, centered at y=0.25)
    const tableMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.55 });
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.05, 1.15), tableMat);
    tableTop.position.set(0, 0.25, 0);
    tableTop.receiveShadow = true;
    this.workbenchGroup.add(tableTop);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.8 });
    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.24, 1.08), woodMat);
    tableBase.position.set(0, 0.105, 0);
    this.workbenchGroup.add(tableBase);

    // Grid floor cue
    const grid = new THREE.GridHelper(6, 24, 0x94a3b8, 0xcbd5e1);
    grid.position.y = -0.02;
    this.workbenchGroup.add(grid);

    // 2. Dual-Rail DC Power Supply (left side)
    const psuGroup = new THREE.Group();
    psuGroup.position.set(-0.98, 0.39, 0);
    const psuBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.22, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x455a64, roughness: 0.4, metalness: 0.2 })
    );
    psuBody.castShadow = true;
    this.registerInteractive(psuBody, 'psu');
    psuGroup.add(psuBody);

    // PSU Screen Texture
    this.parts.psuScreen = this.makeCanvasTexture(256, 96, (c, w, h) => {
      c.fillStyle = '#061510';
      c.fillRect(0, 0, w, h);
    });
    const psuDisplay = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.11),
      new THREE.MeshBasicMaterial({ map: this.parts.psuScreen.tex })
    );
    psuDisplay.position.set(-0.04, 0.02, 0.182);
    this.registerInteractive(psuDisplay, 'psu');
    psuGroup.add(psuDisplay);

    // PSU Power LED
    this.parts.psuLedMat = new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 0.9 });
    const psuLed = new THREE.Mesh(new THREE.SphereGeometry(0.016, 16, 16), this.parts.psuLedMat);
    psuLed.position.set(-0.20, 0.05, 0.183);
    psuGroup.add(psuLed);

    // PSU Rocker Switch
    this.parts.psuSwitchMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32 });
    const psuSwitch = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.03), this.parts.psuSwitchMat);
    psuSwitch.position.set(0.18, -0.02, 0.183);
    this.registerInteractive(psuSwitch, 'psu');
    psuGroup.add(psuSwitch);

    this.workbenchGroup.add(psuGroup);
    this.addLabelSprite('DC Supply (±Vcc)', new THREE.Vector3(-0.98, 0.59, 0), '#1565c0');

    // 3. ECG Patient Simulator (middle-left)
    const ecgGroup = new THREE.Group();
    ecgGroup.position.set(-0.42, 0.355, 0);
    const ecgBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.15, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x78909c, roughness: 0.45 })
    );
    ecgBox.castShadow = true;
    this.registerInteractive(ecgBox, 'ecg_sim');
    ecgGroup.add(ecgBox);

    this.parts.ecgScreen = this.makeCanvasTexture(256, 96, (c, w, h) => {
      c.fillStyle = '#071b2e';
      c.fillRect(0, 0, w, h);
    });
    const ecgDisplay = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.10),
      new THREE.MeshBasicMaterial({ map: this.parts.ecgScreen.tex })
    );
    ecgDisplay.position.set(0, 0.01, 0.182);
    this.registerInteractive(ecgDisplay, 'ecg_sim');
    ecgGroup.add(ecgDisplay);
    this.workbenchGroup.add(ecgGroup);
    this.addLabelSprite('ECG Simulator', new THREE.Vector3(-0.42, 0.54, 0), '#0a4275');

    // 4. Electrode Leads (RA Red, LA Yellow, RL Green) connecting ECG Simulator to Breadboard
    const leadDefs = [
      { z: 0.11, y: 0.34, color: 0xe53935 },
      { z: -0.11, y: 0.34, color: 0xfdd835 },
      { z: 0.0, y: 0.305, color: 0x43a047 }
    ];
    leadDefs.forEach((ld) => {
      const leadMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, 0.34, 12),
        new THREE.MeshStandardMaterial({ color: ld.color, roughness: 0.4 })
      );
      leadMesh.rotation.z = Math.PI / 2;
      leadMesh.position.set(-0.06, ld.y, ld.z);
      this.registerInteractive(leadMesh, 'leads');
      this.workbenchGroup.add(leadMesh);
    });
    this.addLabelSprite('RA / LA / RL Leads', new THREE.Vector3(-0.06, 0.44, 0.14), '#d95b0e');

    // 5. Breadboard with 3-Op-Amp Instrumentation Amplifier (right side)
    const bbGroup = new THREE.Group();
    bbGroup.position.set(0.55, 0.295, 0);

    const bbPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.04, 0.56),
      new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.7 })
    );
    bbPlate.castShadow = true;
    bbPlate.receiveShadow = true;
    this.registerInteractive(bbPlate, 'inamp');
    bbGroup.add(bbPlate);

    // Breadboard center groove + power rails stripes
    const groove = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.006, 0.024),
      new THREE.MeshStandardMaterial({ color: 0xd0d7de })
    );
    groove.position.set(0, 0.02, 0);
    bbGroup.add(groove);

    const redRail = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.003, 0.006), new THREE.MeshBasicMaterial({ color: 0xd32f2f }));
    redRail.position.set(0, 0.021, 0.24);
    bbGroup.add(redRail);
    const blueRail = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.003, 0.006), new THREE.MeshBasicMaterial({ color: 0x1976d2 }));
    blueRail.position.set(0, 0.021, -0.24);
    bbGroup.add(blueRail);

    // Helper for 8-pin DIP Op-Amp IC
    const makeOpAmpIC = (x, z, label, key) => {
      const ic = new THREE.Group();
      ic.position.set(x, 0.036, z);
      const chip = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.032, 0.085),
        new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.35 })
      );
      chip.castShadow = true;
      this.registerInteractive(chip, key);
      ic.add(chip);

      // Metallic pins
      const pinMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 });
      for (let p = -3; p <= 3; p += 2) {
        [-0.046, 0.046].forEach((pz) => {
          const pin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.01), pinMat);
          pin.position.set(p * 0.015, -0.01, pz);
          ic.add(pin);
        });
      }

      // Top silk-screen label
      const { tex } = this.makeCanvasTexture(128, 64, (c, w, h) => {
        c.fillStyle = '#181c22';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#ffffff';
        c.font = 'bold 34px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, w / 2, h / 2);
      });
      const topLbl = new THREE.Mesh(
        new THREE.PlaneGeometry(0.11, 0.065),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      topLbl.rotation.x = -Math.PI / 2;
      topLbl.position.y = 0.017;
      ic.add(topLbl);

      bbGroup.add(ic);
      return ic;
    };

    makeOpAmpIC(-0.28, 0.12, 'A1', 'a1_a2');
    makeOpAmpIC(-0.28, -0.12, 'A2', 'a1_a2');
    makeOpAmpIC(0.18, 0.0, 'A3', 'a3');

    this.addLabelSprite('Op-Amps A1 & A2', new THREE.Vector3(0.27, 0.43, 0.15), '#1565c0');
    this.addLabelSprite('Op-Amp A3 (Diff)', new THREE.Vector3(0.73, 0.43, -0.02), '#1565c0');

    // Precision Resistors (R feedback, R2, R3)
    const resMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 });
    const makeResistor = (x, z, rotY, key) => {
      const rMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 12), resMat);
      rMesh.rotation.z = Math.PI / 2;
      rMesh.rotation.y = rotY;
      rMesh.position.set(x, 0.032, z);
      this.registerInteractive(rMesh, key);
      bbGroup.add(rMesh);
    };

    makeResistor(-0.10, 0.12, 0, 'rg_knob');  // R top
    makeResistor(-0.10, -0.12, 0, 'rg_knob'); // R bottom
    makeResistor(0.0, 0.06, 0, 'a3');         // R2 top
    makeResistor(0.0, -0.06, 0, 'a3');        // R2 bottom
    makeResistor(0.18, 0.12, 0, 'a3');        // R3 feedback
    makeResistor(0.18, -0.12, 0, 'a3');       // R3 ref

    // Gain-Setting Resistor Rg & Rotary Potentiometer Knob
    const potBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.05, 0.038, 24),
      new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.4 })
    );
    potBase.position.set(-0.18, 0.038, 0);
    this.registerInteractive(potBase, 'rg_knob');
    bbGroup.add(potBase);

    this.parts.rgKnob = new THREE.Group();
    this.parts.rgKnob.position.set(-0.18, 0.06, 0);
    const pointer = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.014, 0.048),
      new THREE.MeshStandardMaterial({ color: 0xff5252, emissive: 0x440000 })
    );
    pointer.position.set(0, 0, -0.02);
    this.registerInteractive(pointer, 'rg_knob');
    this.parts.rgKnob.add(pointer);
    bbGroup.add(this.parts.rgKnob);
    this.addLabelSprite('Rg Gain Knob', new THREE.Vector3(0.37, 0.45, 0.0), '#c62828');

    // Output Terminal Post (Vout) + Status LED
    this.parts.voutMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.7
    });
    const voutPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.055, 16), this.parts.voutMat);
    voutPost.position.set(0.41, 0.045, 0);
    this.registerInteractive(voutPost, 'vout');
    bbGroup.add(voutPost);
    this.addLabelSprite('Vout Output', new THREE.Vector3(0.96, 0.44, 0), '#1b8a3a');

    // Copper PCB / breadboard interconnect traces
    const traceMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9 });
    const addTrace = (x1, z1, x2, z2) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const t = new THREE.Mesh(new THREE.BoxGeometry(len, 0.004, 0.007), traceMat);
      t.position.set((x1 + x2) / 2, 0.023, (z1 + z2) / 2);
      t.rotation.y = -Math.atan2(dz, dx);
      bbGroup.add(t);
    };
    addTrace(-0.28, 0.12, 0.0, 0.06);
    addTrace(-0.28, -0.12, 0.0, -0.06);
    addTrace(0.0, 0.06, 0.18, 0.0);
    addTrace(0.0, -0.06, 0.18, 0.0);
    addTrace(0.18, 0.0, 0.41, 0.0);
    addTrace(-0.28, 0.12, -0.18, 0.0);
    addTrace(-0.28, -0.12, -0.18, 0.0);

    this.workbenchGroup.add(bbGroup);

    // Animated signal flow pulse spheres
    const pulseGeo = new THREE.SphereGeometry(0.013, 12, 12);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(pulseGeo, pulseMat);
      p.position.set(-0.2, 0.34, 0.11);
      this.workbenchGroup.add(p);
      this.signalPulses.push({ mesh: p, offset: i * 0.25 });
    }

    this.refresh3DScreens();
  }

  refresh3DScreens() {
    if (this.parts.psuScreen) {
      const { ctx, cv, tex } = this.parts.psuScreen;
      ctx.fillStyle = '#061510';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = this.simState.running ? '#69f0ae' : '#94a3b8';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(this.simState.running ? `±${this.simState.vSupply.toFixed(1)} V ON` : 'POWER OFF', cv.width / 2, 42);
      ctx.fillStyle = '#ffeb3b';
      ctx.font = '18px monospace';
      ctx.fillText('DUAL RAIL SUPPLY', cv.width / 2, 74);
      tex.needsUpdate = true;
    }

    if (this.parts.ecgScreen) {
      const { ctx, cv, tex } = this.parts.ecgScreen;
      ctx.fillStyle = '#071b2e';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${this.simState.bpm} BPM | ${this.simState.vinMv.toFixed(1)} mV`, cv.width / 2, 38);
      ctx.fillStyle = '#fbbf24';
      ctx.font = '18px monospace';
      ctx.fillText(`Vcm: ${this.simState.vcmV.toFixed(1)} V | G: ${this.simState.gain.toFixed(0)}×`, cv.width / 2, 72);
      tex.needsUpdate = true;
    }

    if (this.parts.psuLedMat) {
      this.parts.psuLedMat.color.setHex(this.simState.running ? 0x00e676 : 0x475569);
      this.parts.psuLedMat.emissive.setHex(this.simState.running ? 0x00e676 : 0x000000);
    }

    if (this.parts.psuSwitchMat) {
      this.parts.psuSwitchMat.color.setHex(this.simState.running ? 0x2e7d32 : 0xc62828);
    }

    if (this.parts.rgKnob) {
      // Rotate knob smoothly across Rg range (50 Ohm to 10 kOhm)
      const norm = (Math.log10(Math.max(20, this.simState.rgOhms)) - Math.log10(50)) / (Math.log10(10000) - Math.log10(50));
      const angle = (1 - Math.max(0, Math.min(1, norm))) * Math.PI * 1.5 - Math.PI * 0.75;
      this.parts.rgKnob.rotation.y = -angle;
    }

    if (this.parts.voutMat) {
      if (!this.simState.running) {
        this.parts.voutMat.color.setHex(0x64748b);
        this.parts.voutMat.emissive.setHex(0x000000);
      } else if (this.simState.saturated) {
        this.parts.voutMat.color.setHex(0xef4444);
        this.parts.voutMat.emissive.setHex(0xb91c1c);
      } else {
        this.parts.voutMat.color.setHex(0x10b981);
        this.parts.voutMat.emissive.setHex(0x059669);
      }
    }
  }

  syncState(partial) {
    this.simState = { ...this.simState, ...partial };
    this.refresh3DScreens();
    this.updateInspectorUI();
  }

  setCameraPreset(preset) {
    if (!this.camera || !this.controls) return;
    const views = {
      overview: { pos: [0.35, 1.55, 2.35], target: [0, 0.36, 0] },
      breadboard: { pos: [0.55, 1.25, 0.85], target: [0.55, 0.32, 0] },
      top: { pos: [0.52, 1.55, 0.01], target: [0.52, 0.30, 0] },
      simulator: { pos: [-0.62, 0.92, 1.25], target: [-0.62, 0.36, 0] },
      side: { pos: [2.05, 1.05, 1.35], target: [0.1, 0.35, 0] }
    };
    const v = views[preset] || views.overview;
    this.camera.position.set(...v.pos);
    this.controls.target.set(...v.target);
    this.controls.update();
  }

  zoomBy(factor) {
    if (!this.camera || !this.controls) return;
    const dir = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    dir.multiplyScalar(factor);
    if (dir.length() >= 0.65 && dir.length() <= 5.5) {
      this.camera.position.copy(this.controls.target).add(dir);
      this.controls.update();
    }
  }

  toggleLabels() {
    this.labelsVisible = !this.labelsVisible;
    this.labelSprites.forEach((s) => { s.visible = this.labelsVisible; });
    return this.labelsVisible;
  }

  selectComponent(key) {
    if (!this.componentInfo[key]) return;
    this.selectedKey = key;
    document.querySelectorAll('.hotspot-pill').forEach((pill) => {
      pill.classList.toggle('active', pill.getAttribute('data-comp') === key);
    });
    this.updateInspectorUI();
  }

  updateInspectorUI() {
    const info = this.componentInfo[this.selectedKey];
    const titleEl = document.getElementById('hotspot-title');
    const descEl = document.getElementById('hotspot-desc');
    const specEl = document.getElementById('hotspot-spec');
    if (info && titleEl && descEl && specEl) {
      titleEl.textContent = info.title;
      descEl.textContent = info.role;
      specEl.textContent = info.spec();
    }
  }

  loadLocalModelFile(file) {
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    const url = URL.createObjectURL(file);

    const clearCustom = () => {
      if (this.customLoadedGroup) {
        this.scene.remove(this.customLoadedGroup);
        this.customLoadedGroup = null;
      }
      if (this.workbenchGroup) this.workbenchGroup.visible = false;
      this.labelSprites.forEach((s) => { s.visible = false; });
    };

    const fitObject = (obj) => {
      clearCustom();
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = 1.6 / maxDim;
      obj.scale.multiplyScalar(scale);
      obj.position.sub(center.multiplyScalar(scale));
      obj.position.y += 0.35;
      this.customLoadedGroup = obj;
      this.scene.add(obj);
      this.setCameraPreset('overview');
      URL.revokeObjectURL(url);
    };

    if ((ext === 'glb' || ext === 'gltf') && THREE.GLTFLoader) {
      new THREE.GLTFLoader().load(url, (gltf) => fitObject(gltf.scene));
    } else if (ext === 'obj' && THREE.OBJLoader) {
      new THREE.OBJLoader().load(url, (obj) => fitObject(obj));
    } else if (ext === 'stl' && THREE.STLLoader) {
      new THREE.STLLoader().load(url, (geo) => {
        const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x1565c0, metalness: 0.2, roughness: 0.45 }));
        fitObject(mesh);
      });
    }
  }

  restoreDefaultWorkbench() {
    if (this.customLoadedGroup) {
      this.scene.remove(this.customLoadedGroup);
      this.customLoadedGroup = null;
    }
    if (this.workbenchGroup) this.workbenchGroup.visible = true;
    this.labelSprites.forEach((s) => { s.visible = this.labelsVisible; });
    this.setCameraPreset('overview');
  }

  bindEvents() {
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.mouse, this.camera);
      const hits = this.raycaster.intersectObjects(this.interactives, true);
      if (hits.length > 0 && hits[0].object.userData.compKey) {
        this.selectComponent(hits[0].object.userData.compKey);
      }
    });

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.canvas || !this.renderer || !this.camera) return;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (w > 0 && h > 0) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const elapsed = this.clock.getElapsedTime();

    // Animate signal pulses along circuit path when simulation is active
    this.signalPulses.forEach((p, idx) => {
      p.mesh.visible = this.simState.running && (!this.workbenchGroup || this.workbenchGroup.visible);
      if (p.mesh.visible) {
        const u = (elapsed * 0.45 + p.offset) % 1;
        // Path: ECG simulator (-0.22) -> A1/A2 (0.27) -> A3 (0.73) -> Vout (0.96)
        const x = -0.22 + u * 1.18;
        const z = u < 0.45 ? (idx % 2 === 0 ? 0.11 : -0.11) : (1 - (u - 0.45) / 0.55) * (idx % 2 === 0 ? 0.11 : -0.11) * 0.25;
        p.mesh.position.set(x, 0.34, z);
      }
    });

    if (this.controls) this.controls.update();
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }
}

window.ThreeLabViewer = ThreeLabViewer;
