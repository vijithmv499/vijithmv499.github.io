// The 3D entry room: a late-night ops desk beside two server racks.
// Drag to look around. The monitor plays the boot log; clicking sits you down
// at the screen, where a working desktop runs live inside the monitor.
(function () {

  const DESK_TOP = 0.78;
  const SCREEN = { width: 0.64, height: 0.4, center: [0, DESK_TOP + 0.385, 0.0095] }; // 16:10 widescreen
  const WIDE_VIEW = { position: [2.1, 1.75, 2.9], target: [0.3, 1.05, -0.2] };
  const MIN_USABLE_SITE_WIDTH = 520; // pixels; below this the page on the monitor is too cramped to use
  const SCREEN_FILL = 0.86; // share of the window the screen covers once seated
  const LOOK_LIMITS = { yaw: [-1.2, 0.5], pitch: [-0.12, 0.5] }; // radians away from the opening view
  const HINTS = {
    wide: 'drag to look around · click or press Enter to sit down · R for recruiter view',
    flying: '',
    seated: 'click the icons · type in the terminal',
  };
  const FLIGHT_SECONDS = 1.8;
  const BOOT_LINE_SECONDS = 0.35;
  const COLORS = {
    night: 0x070a10, wall: 0x1c2636, floor: 0x0d1118, desk: 0x3a2a1c, metal: 0x232a35,
    aluminium: 0xc9ccd1, keycap: 0x85878c, rack: 0x11151c, amber: 0xf5a524, teal: 0x4fd1a5, paper: 0xe8ebef,
  };

  const overlay = document.getElementById('room');
  const canvas = document.getElementById('room-canvas');
  const hint = document.getElementById('room-hint');
  const backButton = document.getElementById('room-back');
  const look = { yaw: 0, pitch: 0 };
  let stagePromise = null;
  // The currently open visit. progress runs 0 (standing back) to 1 (seated at the screen);
  // direction is which way it is moving: 1 sitting down, -1 stepping back, 0 still.
  let session = null;

  function open({ lines }) {
    overlay.hidden = false;
    overlay.classList.remove('leaving');
    document.documentElement.classList.add('room-open');
    session = { lines, openedAt: performance.now(), direction: 0, progress: 0 };
    look.yaw = look.pitch = 0;
    backButton.hidden = true;
    hint.textContent = 'loading room…';

    stagePromise = stagePromise ||
      Promise.all([
        import('three'),
        import('three/addons/renderers/CSS3DRenderer.js'),
        import('three/addons/geometries/RoundedBoxGeometry.js'),
        import('three/addons/environments/RoomEnvironment.js'),
        import('three/addons/postprocessing/EffectComposer.js'),
        import('three/addons/postprocessing/RenderPass.js'),
        import('three/addons/postprocessing/UnrealBloomPass.js'),
        import('three/addons/postprocessing/OutputPass.js'),
      ]).then(buildStage);
    stagePromise.then((stage) => stage.run()).catch((error) => {
      console.warn('3D room unavailable, showing the page directly:', error);
      stagePromise = null;
      close();
    });
  }

  function close() {
    session = null;
    window.ResumeSound.setHum(false);
    overlay.classList.add('leaving');
    document.documentElement.classList.remove('room-open');
    setTimeout(() => { if (!session) overlay.hidden = true; }, 500);
  }

  function sitDown() {
    if (session) session.direction = 1;
  }

  function stepBack() {
    if (session) session.direction = -1;
  }

  const clamp = (value, [low, high]) => Math.min(high, Math.max(low, value));

  // A drag looks around; a press that never moves is a click, which sits down.
  let press = null;
  overlay.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('button')) press = { x: event.clientX, y: event.clientY, dragged: false };
  });
  window.addEventListener('pointermove', (event) => {
    if (!press) return;
    const moved = { x: event.clientX - press.x, y: event.clientY - press.y };
    if (!press.dragged && Math.abs(moved.x) + Math.abs(moved.y) < 5) return;
    look.yaw = clamp(look.yaw - moved.x * 0.005, LOOK_LIMITS.yaw);
    look.pitch = clamp(look.pitch + moved.y * 0.004, LOOK_LIMITS.pitch);
    press = { x: event.clientX, y: event.clientY, dragged: true };
  });
  window.addEventListener('pointerup', () => {
    if (press && session) window.ResumeSound.setHum(true); // sound may only start after a click
    if (press && !press.dragged) { window.ResumeSound.click(); sitDown(); }
    press = null;
  });
  window.addEventListener('keydown', (event) => {
    if (!session) return;
    if (event.key === 'Enter') sitDown();
    if (event.key === 'Escape') stepBack();
  });
  backButton.addEventListener('click', stepBack);
  document.getElementById('room-skip').addEventListener('click', close);

  // ---------- canvas-drawn surfaces ----------
  function drawingSurface(width, height) {
    const surface = document.createElement('canvas');
    surface.width = width;
    surface.height = height;
    return { surface, pen: surface.getContext('2d') };
  }

  function drawMonitor(pen, lines, linesShown, cursorOn) {
    const { width, height } = pen.canvas;
    pen.fillStyle = '#060b07';
    pen.fillRect(0, 0, width, height);
    pen.shadowColor = '#f5a524';
    pen.shadowBlur = 12;
    pen.fillStyle = '#ffbf5c';
    pen.font = '600 30px "JetBrains Mono", monospace';
    pen.fillText('PostgreSQL 17', 36, 64);
    pen.font = '19px "JetBrains Mono", monospace';
    lines.slice(0, linesShown).forEach((line, index) => pen.fillText(`LOG:  ${line}`, 36, 120 + index * 40));

    if (linesShown >= lines.length) {
      const promptY = 120 + lines.length * 40 + 60;
      pen.fillStyle = '#7dffc8';
      pen.shadowColor = '#4fd1a5';
      pen.font = '600 40px "JetBrains Mono", monospace';
      pen.fillText(`vijith=# \\connect resume${cursorOn ? ' █' : ''}`, 36, promptY);
      pen.font = '22px "JetBrains Mono", monospace';
      pen.fillText('[ click the screen or press ENTER ]', 36, promptY + 56);
    }
    pen.shadowBlur = 0;
    pen.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let y = 0; y < height; y += 4) pen.fillRect(0, y, width, 2); // scanlines
  }

  // 0 at night, 1 in full day, ramping over the hour around sunrise (06:00) and sunset (18:30).
  const daylightAt = (hour) => Math.min(1, Math.max(0, Math.min(hour - 5.5, 19 - hour)));

  function bengaluruHour() {
    const forced = new URLSearchParams(window.location.search).get('hour'); // ?hour=13 previews another time of day
    if (forced !== null && forced !== '') return Number(forced);
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date());
    const part = (type) => Number(parts.find((entry) => entry.type === type).value);
    return part('hour') + part('minute') / 60;
  }

  // The view out of the window: sky, stars at night, a low skyline with lit windows after dark.
  function drawSky(pen, daylight, mix) {
    const { width, height } = pen.canvas;
    const sky = pen.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, mix('#040818', '#3d8fe0', daylight));
    // Around sunrise and sunset the horizon turns orange.
    const glow = 1 - Math.abs(daylight - 0.4) / 0.4;
    sky.addColorStop(1, mix(mix('#0d1a33', '#c4e4ff', daylight), '#ff9a4d', Math.max(0, glow) * 0.8));
    pen.fillStyle = sky;
    pen.fillRect(0, 0, width, height);

    pen.fillStyle = `rgba(255, 255, 255, ${0.9 * (1 - Math.min(1, daylight * 4))})`;
    for (let star = 0; star < 60; star += 1) pen.fillRect((star * 97) % width, (star * 57) % (height * 0.7), 2, 2);

    for (let tower = 0; tower < 12; tower += 1) {
      const towerWidth = width / 12;
      const towerHeight = height * (0.12 + ((tower * 37) % 23) / 100);
      pen.fillStyle = mix('#05070c', '#5d7186', daylight);
      pen.fillRect(tower * towerWidth, height - towerHeight, towerWidth - 3, towerHeight);
      pen.fillStyle = `rgba(255, 205, 120, ${0.85 * (1 - daylight)})`;
      for (let lit = 0; lit < 5; lit += 1) {
        pen.fillRect(tower * towerWidth + 6 + ((lit * 13 + tower * 5) % (towerWidth - 14)), height - towerHeight + 8 + ((lit * 29 + tower * 11) % (towerHeight - 12)), 4, 5);
      }
    }
  }

  function drawNeon(pen) {
    pen.clearRect(0, 0, 1024, 160);
    pen.font = '600 64px "JetBrains Mono", monospace';
    pen.textAlign = 'center';
    pen.shadowColor = '#f5a524';
    pen.shadowBlur = 28;
    pen.fillStyle = '#ffd08a';
    pen.fillText('SELECT * FROM career;', 512, 100);
  }

  function drawFloor(pen) {
    pen.fillStyle = '#0d1118';
    pen.fillRect(0, 0, 256, 256);
    pen.strokeStyle = '#1b2431';
    pen.lineWidth = 2;
    pen.strokeRect(0, 0, 256, 256);
  }

  // ---------- scene ----------
  function buildStage([
    THREE, { CSS3DRenderer, CSS3DObject }, { RoundedBoxGeometry }, { RoomEnvironment },
    { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass },
  ]) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(COLORS.night);
    scene.fog = new THREE.Fog(COLORS.night, 7, 16);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 40);

    // Bloom makes the neon, rack lights and screen glow. The multisampled target keeps edges smooth.
    const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.4, 0.7, 1.6));
    composer.addPass(new OutputPass());

    const solid = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
    function add(geometry, material, [x, y, z]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    }
    const box = (size, material, position) => add(new THREE.BoxGeometry(...size), material, position);
    const roundedBox = ([width, height, depth], radius, material, position) =>
      add(new RoundedBoxGeometry(width, height, depth, 4, radius), material, position);
    const cylinder = (radius, height, material, position) =>
      add(new THREE.CylinderGeometry(radius, radius, height, 24), material, position);
    function painted(width, height, draw) {
      const { surface, pen } = drawingSurface(width, height);
      draw(pen);
      const texture = new THREE.CanvasTexture(surface);
      texture.colorSpace = THREE.SRGBColorSpace;
      return { texture, pen };
    }
    function glowingPanel(size, texture, position) {
      const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false });
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(...size), material);
      panel.position.set(...position);
      scene.add(panel);
      return panel;
    }

    // shell
    const floorTexture = painted(256, 256, drawFloor).texture;
    floorTexture.wrapS = floorTexture.wrapT = THREE.RepeatWrapping;
    floorTexture.repeat.set(24, 24);
    const floor = add(new THREE.PlaneGeometry(24, 24), solid(0xffffff, { map: floorTexture }), [0, 0, 0]);
    floor.rotation.x = -Math.PI / 2;
    box([24, 5, 0.1], solid(COLORS.wall), [0, 2.5, -1.3]);
    box([0.1, 5, 24], solid(COLORS.wall), [-3.4, 2.5, 0]);

    // desk
    const wood = solid(COLORS.desk, { roughness: 0.6 });
    const metal = solid(COLORS.metal, { roughness: 0.5, metalness: 0.6 });
    box([2.3, 0.06, 1.05], wood, [0, DESK_TOP - 0.03, 0]);
    [[-1.08, -0.45], [1.08, -0.45], [-1.08, 0.45], [1.08, 0.45]].forEach(([x, z]) =>
      box([0.05, DESK_TOP - 0.06, 0.05], metal, [x, (DESK_TOP - 0.06) / 2, z]));

    // Brushed metal and glass only look real when they have surroundings to reflect.
    const reflections = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), 0.04).texture;
    const aluminium = solid(COLORS.aluminium, { roughness: 0.32, metalness: 1, envMap: reflections, envMapIntensity: 0.55 });
    const glass = solid(0x050608, { roughness: 0.06, envMap: reflections, envMapIntensity: 0.35 });
    const whitePlastic = solid(COLORS.keycap, { roughness: 0.45 });

    // all-in-one computer: thin aluminium body, black glass front, metal chin, angled stand
    const BEZEL = 0.014;
    const CHIN = 0.07;
    const bodyWidth = SCREEN.width + 2 * BEZEL;
    const glassHeight = SCREEN.height + 2 * BEZEL;
    const screenY = SCREEN.center[1];
    roundedBox([bodyWidth, glassHeight + CHIN, 0.014], 0.007, aluminium, [0, screenY - CHIN / 2, 0]);
    roundedBox([bodyWidth - 0.004, glassHeight, 0.004], 0.002, glass, [0, screenY, 0.0065]);
    const neck = box([0.15, 0.38, 0.01], aluminium, [0, DESK_TOP + 0.185, -0.06]);
    neck.rotation.x = 0.28;
    roundedBox([0.22, 0.008, 0.2], 0.004, aluminium, [0, DESK_TOP + 0.004, -0.08]);
    const monitor = painted(1280, 800, () => {});
    glowingPanel([SCREEN.width, SCREEN.height], monitor.texture, SCREEN.center);

    // The desktop page, drawn as a web element placed on the screen in 3D. It fades in
    // as you sit down; from further back the boot log underneath shows instead.
    const screenLayer = new CSS3DRenderer();
    screenLayer.domElement.className = 'room-screen-layer';
    overlay.insertBefore(screenLayer.domElement, hint);
    const siteFrame = document.createElement('iframe');
    siteFrame.src = 'desktop.html';
    siteFrame.title = 'Desktop running on the monitor';
    siteFrame.style.cssText = 'border:0;background:#0a0d12';
    const siteOnScreen = new CSS3DObject(siteFrame);
    siteOnScreen.position.set(SCREEN.center[0], SCREEN.center[1], SCREEN.center[2] + 0.001);
    scene.add(siteOnScreen);

    // low-profile aluminium keyboard with white keys, laid out like the real thing
    const KEY_PITCH = 0.019;
    const KEY_GAP = 0.0025;
    const KEYBOARD = { x: 0, z: 0.33, depth: 0.118 };
    // Each row: [key code, width in key units]. Every row is 14.5 units wide.
    const narrow = 14.5 / 14;
    const letters = (codes) => codes.split(' ').map((code) => [code, 1]);
    const KEY_ROWS = [
      'Escape F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 F13'.split(' ').map((code) => [code, narrow]),
      [...letters('Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal'), ['Backspace', 1.5]],
      [['Tab', 1.5], ...letters('KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash')],
      [['CapsLock', 1.75], ...letters('KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote'), ['Enter', 1.75]],
      [['ShiftLeft', 2.25], ...letters('KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash'), ['ShiftRight', 2.25]],
      [...letters('Fn ControlLeft AltLeft'), ['MetaLeft', 1.25], ['Space', 5], ['MetaRight', 1.25], ...letters('AltRight ArrowLeft ArrowDown ArrowRight')],
    ];
    const keyCaps = KEY_ROWS.flatMap((row, rowIndex) => {
      const depth = rowIndex === 0 ? 0.01 : KEY_PITCH - KEY_GAP;
      const z = KEYBOARD.z - KEYBOARD.depth / 2 + (rowIndex === 0 ? 0.011 : 0.027 + (rowIndex - 1) * KEY_PITCH);
      let left = KEYBOARD.x - (14.5 * KEY_PITCH) / 2;
      return row.map(([code, units]) => {
        const cap = { code, x: left + (units * KEY_PITCH) / 2, z, width: units * KEY_PITCH - KEY_GAP, depth };
        left += units * KEY_PITCH;
        return cap;
      });
    });
    roundedBox([14.5 * KEY_PITCH + 0.014, 0.008, KEYBOARD.depth], 0.004, aluminium, [KEYBOARD.x, DESK_TOP + 0.004, KEYBOARD.z]);
    const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), whitePlastic, keyCaps.length);
    const slot = new THREE.Object3D();
    function placeKey(index, pressed) {
      const cap = keyCaps[index];
      slot.position.set(cap.x, DESK_TOP + 0.0095 - (pressed ? 0.002 : 0), cap.z);
      slot.scale.set(cap.width, 0.004, cap.depth);
      slot.updateMatrix();
      keys.setMatrixAt(index, slot.matrix);
      keys.instanceMatrix.needsUpdate = true;
    }
    keyCaps.forEach((cap, index) => placeKey(index, false));
    slot.scale.set(1, 1, 1); // the rack lights below reuse this helper at full size
    scene.add(keys);

    // Legends: one transparent sheet lying on the keycaps.
    const LEGENDS = {
      Escape: 'esc', Backspace: 'delete', Tab: 'tab', CapsLock: 'caps', Enter: 'return', ShiftLeft: 'shift', ShiftRight: 'shift',
      Fn: 'fn', ControlLeft: 'ctrl', AltLeft: 'opt', AltRight: 'opt', MetaLeft: 'cmd', MetaRight: 'cmd', Space: '',
      ArrowLeft: '◀', ArrowDown: '▼', ArrowRight: '▶', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
      Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`', F13: '⏏',
    };
    const legendFor = (code) => (code in LEGENDS ? LEGENDS[code] : code.replace(/^(Key|Digit)/, ''));
    const PIXELS_PER_KEY = 100;
    const legendSheet = painted(14.5 * PIXELS_PER_KEY, Math.round((KEYBOARD.depth / KEY_PITCH) * PIXELS_PER_KEY), (pen) => {
      pen.fillStyle = '#15181d';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      keyCaps.forEach((cap) => {
        const label = legendFor(cap.code);
        pen.font = `600 ${label.length > 1 ? 26 : 44}px "Bricolage Grotesque", sans-serif`;
        pen.fillText(
          label,
          ((cap.x - KEYBOARD.x) / KEY_PITCH + 7.25) * PIXELS_PER_KEY,
          ((cap.z - KEYBOARD.z + KEYBOARD.depth / 2) / KEY_PITCH) * PIXELS_PER_KEY,
        );
      });
    });
    const legends = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5 * KEY_PITCH, KEYBOARD.depth),
      new THREE.MeshBasicMaterial({ map: legendSheet.texture, transparent: true, depthWrite: false }),
    );
    legends.rotation.x = -Math.PI / 2;
    legends.position.set(KEYBOARD.x, DESK_TOP + 0.0118, KEYBOARD.z);
    scene.add(legends);

    // Typing on the desktop presses the matching key here.
    const SHARED_KEYS = { ArrowUp: 'ArrowDown' };
    function tapKey(code) {
      const index = keyCaps.findIndex((cap) => cap.code === (SHARED_KEYS[code] || code));
      if (index < 0) return;
      placeKey(index, true);
      setTimeout(() => { placeKey(index, false); slot.scale.set(1, 1, 1); }, 90);
    }
    window.addEventListener('message', (event) => {
      const message = event.data || {};
      if (event.source !== siteFrame.contentWindow || message.source !== 'resume-desktop') return;
      if (message.type === 'key') tapKey(message.code);
      if (message.type === 'open-full-site') close();
      if (message.type === 'open-recruiter') { close(); window.location.hash = 'recruiter'; }
    });

    // mouse: a low white pebble
    const mouse = add(new THREE.SphereGeometry(1, 32, 16), whitePlastic, [0.2, DESK_TOP + 0.003, 0.31]);
    mouse.scale.set(0.029, 0.015, 0.056);

    // mug
    cylinder(0.042, 0.1, solid(COLORS.amber, { roughness: 0.4 }), [-0.5, DESK_TOP + 0.05, 0.28]);

    // desk lamp
    const lampBase = cylinder(0.09, 0.02, metal, [-0.9, DESK_TOP + 0.01, -0.25]);
    const lampArm = box([0.025, 0.62, 0.025], metal, [-0.82, DESK_TOP + 0.3, -0.2]);
    lampArm.rotation.z = -0.28;
    const lampHead = add(new THREE.ConeGeometry(0.11, 0.16, 24, 1, true), solid(COLORS.amber, { side: THREE.DoubleSide }), [-0.68, DESK_TOP + 0.6, -0.12]);
    lampHead.rotation.z = -0.5;
    const lampLight = new THREE.SpotLight(0xffc27a, 4.5, 6, 0.9, 0.6, 1.4);
    lampLight.position.copy(lampHead.position);
    lampLight.target.position.set(-0.1, DESK_TOP, 0.3);
    lampLight.castShadow = true;
    lampLight.shadow.mapSize.set(1024, 1024);
    scene.add(lampLight, lampLight.target);

    // chair, pushed back and turned as if someone just stood up
    const fabric = solid(0x1c2330);
    const seat = box([0.5, 0.07, 0.5], fabric, [-1.45, 0.48, 1.0]);
    const backrest = box([0.5, 0.6, 0.07], fabric, [-1.62, 0.85, 1.21]);
    seat.rotation.y = backrest.rotation.y = 0.7;
    const chairPost = cylinder(0.03, 0.45, metal, [-1.45, 0.23, 1.0]);
    const chairFoot = cylinder(0.26, 0.03, metal, [-1.45, 0.015, 1.0]);

    // Modelled props (Poly Haven, CC0) take the place of the hand-built ones once they have loaded.
    // If a model cannot load, its hand-built stand-in simply stays.
    // They weigh about 7.5 MB, so phones and visitors on data-saving connections keep the stand-ins.
    const lightVisit = window.innerWidth < 700 || (navigator.connection && navigator.connection.saveData);
    if (!lightVisit) import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => {
      const loader = new GLTFLoader();
      function swapIn(name, standIns, place) {
        loader.load(`models/${name}/${name}_1k.gltf`, ({ scene: model }) => {
          model.traverse((part) => { if (part.isMesh) part.castShadow = part.receiveShadow = true; });
          place(model);
          scene.add(model);
          standIns.forEach((standIn) => scene.remove(standIn));
        }, undefined, (error) => console.warn(`Model ${name} did not load; keeping the hand-built one.`, error));
      }
      swapIn('desk_lamp_arm_01', [lampBase, lampArm, lampHead], (lamp) => {
        lamp.position.set(-0.86, DESK_TOP, -0.22);
        lamp.rotation.y = -2.2; // swings the head out over the keyboard
        lamp.scale.setScalar(0.8);
        lamp.updateMatrixWorld();
        lampLight.position.copy(lamp.localToWorld(new THREE.Vector3(0, 0.66, -0.18)));
      });
      swapIn('modern_arm_chair_01', [seat, backrest, chairPost, chairFoot], (chair) => {
        chair.position.set(-1.15, 0, 1.15);
        chair.rotation.y = Math.PI - 0.5; // turned towards the desk, as if someone just stood up
      });
      swapIn('potted_plant_04', [], (plant) => {
        plant.position.set(0.78, DESK_TOP - 0.13, -0.18);
      });
    });

    // server racks with blinking status lights
    const RACKS = [1.95, 2.72];
    const UNITS = 13;
    const LIGHTS_PER_UNIT = 5;
    RACKS.forEach((x) => {
      box([0.7, 2.1, 0.85], solid(COLORS.rack, { roughness: 0.4, metalness: 0.5 }), [x, 1.05, -0.8]);
      for (let unit = 0; unit < UNITS; unit += 1) box([0.6, 0.11, 0.02], metal, [x, 0.2 + unit * 0.145, -0.37]);
    });
    const lights = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.018, 0.018, 0.01),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      RACKS.length * UNITS * LIGHTS_PER_UNIT,
    );
    const LIGHT_STATES = [COLORS.teal, COLORS.teal, COLORS.amber, 0x10151c].map((hex) => new THREE.Color(hex));
    const randomLightState = () => LIGHT_STATES[Math.floor(Math.random() * LIGHT_STATES.length)];
    let lightIndex = 0;
    RACKS.forEach((x) => {
      for (let unit = 0; unit < UNITS; unit += 1) {
        for (let light = 0; light < LIGHTS_PER_UNIT; light += 1) {
          slot.position.set(x - 0.25 + light * 0.035, 0.2 + unit * 0.145, -0.355);
          slot.updateMatrix();
          lights.setMatrixAt(lightIndex, slot.matrix);
          lights.setColorAt(lightIndex, randomLightState());
          lightIndex += 1;
        }
      }
    });
    scene.add(lights);

    // wall: neon query
    glowingPanel([2.4, 0.375], painted(1024, 160, drawNeon).texture, [0.2, 2.35, -1.24]);

    // window: what is outside, and the light it lets in, follow the real time in Bengaluru
    const WINDOW = { center: [-1.9, 1.75, -1.24], width: 1.5, height: 1.1 };
    box([WINDOW.width + 0.12, WINDOW.height + 0.12, 0.04], metal, [WINDOW.center[0], WINDOW.center[1], -1.27]);
    const sky = painted(512, 384, () => {});
    glowingPanel([WINDOW.width, WINDOW.height], sky.texture, WINDOW.center);
    box([0.03, WINDOW.height, 0.03], metal, [WINDOW.center[0], WINDOW.center[1], -1.23]);
    box([WINDOW.width, 0.03, 0.03], metal, [WINDOW.center[0], WINDOW.center[1], -1.23]);
    const daylightBeam = new THREE.SpotLight(0xffffff, 0, 9, 0.75, 0.8, 1.2);
    daylightBeam.position.set(WINDOW.center[0], WINDOW.center[1] + 0.2, -1.1);
    daylightBeam.target.position.set(0, DESK_TOP, 0.4);
    scene.add(daylightBeam, daylightBeam.target);

    // light
    const ambient = new THREE.HemisphereLight(0x8fa8d6, 0x0a0d12, 1.8);
    scene.add(ambient);
    const LAMP_AT_NIGHT = lampLight.intensity;
    const blend = new THREE.Color();
    const mix = (from, to, amount) => `#${blend.set(from).lerp(new THREE.Color(to), amount).getHexString()}`;
    function applyDaylight() {
      const daylight = daylightAt(bengaluruHour());
      drawSky(sky.pen, daylight, mix);
      sky.texture.needsUpdate = true;
      daylightBeam.intensity = 7 * daylight;
      daylightBeam.color.set(mix('#ff9a4d', '#fff4e0', daylight)); // low sun is orange
      ambient.intensity = 1.8 + 1.6 * daylight;
      lampLight.intensity = LAMP_AT_NIGHT * (1 - 0.75 * daylight);
    }
    applyDaylight();
    setInterval(applyDaylight, 60000);
    const pointLight = (color, intensity, position) => {
      const light = new THREE.PointLight(color, intensity, 7, 1.6);
      light.position.set(...position);
      scene.add(light);
    };
    pointLight(COLORS.amber, 5, [0.2, 2.3, -0.7]);   // neon wash
    pointLight(COLORS.teal, 6, [2.3, 1.2, 0.5]);     // rack glow
    pointLight(0xffbf5c, 1.6, [0, SCREEN.center[1], 0.6]); // screen spill

    // ---------- animation ----------
    const wideTarget = new THREE.Vector3(...WIDE_VIEW.target);
    const screenTarget = new THREE.Vector3(...SCREEN.center);
    const openingOrbit = new THREE.Spherical().setFromVector3(new THREE.Vector3(...WIDE_VIEW.position).sub(wideTarget));
    const orbit = new THREE.Spherical();
    let standingDistance = openingOrbit.radius;
    let siteWidth = 0;
    const standingPosition = new THREE.Vector3();
    const seatPosition = new THREE.Vector3();
    const lookAt = new THREE.Vector3();

    function fitToWindow() {
      const { clientWidth, clientHeight } = overlay;
      renderer.setSize(clientWidth, clientHeight, false);
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(clientWidth, clientHeight);
      screenLayer.setSize(clientWidth, clientHeight);
      camera.aspect = clientWidth / clientHeight;
      // Narrow (portrait) windows pull the camera back so the desk stays in frame.
      camera.fov = camera.aspect < 1 ? 58 : 45;
      camera.updateProjectionMatrix();
      standingDistance = openingOrbit.radius * (camera.aspect < 1 ? 1.5 : 1);
      // Sit exactly far enough back that the screen fills SCREEN_FILL of the window.
      const viewHeightPerMetre = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const seatDistance = Math.max(SCREEN.height, SCREEN.width / camera.aspect) / (SCREEN_FILL * viewHeightPerMetre);
      seatPosition.set(SCREEN.center[0], SCREEN.center[1], SCREEN.center[2] + seatDistance);
      // In tall windows there is room to tip the view down until the keyboard is in frame too.
      const halfView = THREE.MathUtils.degToRad(camera.fov / 2);
      const keyboardFront = KEYBOARD.z + KEYBOARD.depth / 2 - SCREEN.center[2];
      const tipToSeeKeyboard = Math.atan((SCREEN.center[1] - DESK_TOP) / (seatDistance - keyboardFront)) - halfView + 0.03;
      const tipKeepingScreenTop = 0.95 * halfView - Math.atan(SCREEN.height / 2 / seatDistance);
      const tip = tipToSeeKeyboard <= tipKeepingScreenTop ? Math.max(0, tipToSeeKeyboard) : 0;
      screenTarget.set(SCREEN.center[0], SCREEN.center[1] - seatDistance * Math.tan(tip), SCREEN.center[2]);
      // Size the page to the pixels the screen covers once seated, so it reads at true size.
      siteWidth = Math.round(SCREEN_FILL * Math.min(clientWidth, (clientHeight * SCREEN.width) / SCREEN.height));
      siteFrame.style.width = `${siteWidth}px`;
      siteFrame.style.height = `${Math.round((siteWidth * SCREEN.height) / SCREEN.width)}px`;
      siteOnScreen.scale.setScalar(SCREEN.width / siteWidth);
    }
    window.addEventListener('resize', fitToWindow);

    let mode = '';
    function showMode(nextMode) {
      mode = nextMode;
      hint.textContent = HINTS[mode];
      backButton.hidden = mode !== 'seated';
      siteFrame.style.pointerEvents = mode === 'seated' ? 'auto' : 'none';
    }

    const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let running = false;
    let lastFrame = 0;
    let lastScreenState = '';
    const pageIsUsableOnScreen = () => siteWidth >= MIN_USABLE_SITE_WIDTH; // phones go straight to the full page

    function frame(now) {
      if (!session) { running = false; return; }
      const seconds = (now - lastFrame) / 1000;
      lastFrame = now;
      const elapsed = (now - session.openedAt) / 1000;

      const linesShown = Math.min(session.lines.length, Math.max(0, Math.floor((elapsed - 0.5) / BOOT_LINE_SECONDS)));
      const cursorOn = Math.floor(elapsed * 2) % 2 === 0;
      const screenState = `${linesShown}:${cursorOn}`;
      if (screenState !== lastScreenState) {
        lastScreenState = screenState;
        drawMonitor(monitor.pen, session.lines, linesShown, cursorOn);
        monitor.texture.needsUpdate = true;
      }

      if (Math.random() < 0.3) {
        lights.setColorAt(Math.floor(Math.random() * lights.count), randomLightState());
        lights.instanceColor.needsUpdate = true;
      }

      session.progress = clamp(session.progress + (session.direction * seconds) / FLIGHT_SECONDS, [0, 1]);
      const flight = easeInOut(session.progress);
      orbit.set(standingDistance, openingOrbit.phi - look.pitch, openingOrbit.theta + look.yaw);
      standingPosition.setFromSpherical(orbit).add(wideTarget);
      camera.position.lerpVectors(standingPosition, seatPosition, flight);
      camera.lookAt(lookAt.lerpVectors(wideTarget, screenTarget, flight));
      siteFrame.style.opacity = pageIsUsableOnScreen() ? clamp((session.progress - 0.8) / 0.2, [0, 1]) : 0;
      composer.render();
      screenLayer.render(scene, camera);

      const currentMode = session.progress === 1 ? 'seated' : session.progress === 0 ? 'wide' : 'flying';
      if (currentMode !== mode) showMode(currentMode);
      if (mode === 'seated' && !pageIsUsableOnScreen()) { running = false; close(); return; }
      requestAnimationFrame(frame);
    }

    return {
      run() {
        fitToWindow();
        lastScreenState = '';
        showMode('wide');
        if (running) return;
        running = true;
        lastFrame = performance.now();
        requestAnimationFrame(frame);
      },
    };
  }

  window.ResumeRoom = { open, close };
})();
