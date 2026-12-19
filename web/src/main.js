import * as THREE from 'three';
import {
  ISLAND_RADIUS, RING_ROAD_RADIUS, PLACES,
  CARS_CATALOG, OUTFITS_CATALOG, PAINT_COLORS, MISSIONS
} from './config.js';
import { SoundEngine } from './audio.js';
import { createCarMesh, createCharacterMesh, applyOutfitToCharacter, animateCharacter } from './models.js';
import { buildIslandWorld, getTerrainHeight } from './world.js';
import { WorldPopulation } from './entities.js';
import { MissionManager } from './missions.js';

const SAVE_KEY = 'leonida_island_gta_v1';

function defaultSave() {
  return {
    money: 1500,
    ownedCars: ['verona6s'],
    activeCarId: 'verona6s',
    carColors: { verona6s: '#7a8490' },
    ownedOutfits: ['lucia_street'],
    activeOutfitId: 'lucia_street',
    completedMissions: [],
    collectedCash: [],
    settings: {
      res: 1.0,
      shadows: 'high',
      traffic: 'medium',
      viewDist: 420,
      timeOfDay: 'day',
      weather: 'clear'
    }
  };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    return {
      ...defaultSave(),
      ...parsed,
      settings: { ...defaultSave().settings, ...(parsed.settings || {}) }
    };
  } catch {
    return defaultSave();
  }
}

let save = loadSave();
function persistSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
}

// ---------- THREE.JS RENDERER & SCENE ----------
const canvas = document.getElementById('gameCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7cc4fa);
scene.fog = new THREE.Fog(0x7cc4fa, 120, 420);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 420);

const hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x2d4a2d, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.6);
sunLight.position.set(-140, 210, 120);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 520;
const sd = 130;
sunLight.shadow.camera.left = -sd;
sunLight.shadow.camera.right = sd;
sunLight.shadow.camera.top = sd;
sunLight.shadow.camera.bottom = -sd;
scene.add(sunLight);
scene.add(sunLight.target);

// Rain particles
const rainCount = 450;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(rainCount * 3);
for (let i = 0; i < rainCount; i++) {
  rainPos[i * 3] = (Math.random() - 0.5) * 90;
  rainPos[i * 3 + 1] = Math.random() * 40;
  rainPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainPoints = new THREE.Points(
  rainGeo,
  new THREE.PointsMaterial({ color: 0xcbe8ff, size: 0.35, transparent: true, opacity: 0.65 })
);
rainPoints.visible = false;
scene.add(rainPoints);

// ---------- BUILD WORLD ----------
const sound = new SoundEngine();
const world = buildIslandWorld(scene);
world.cashStashes.forEach(s => {
  if (save.collectedCash.includes(s.id)) {
    s.collected = true;
    s.mesh.visible = false;
  }
});

const population = new WorldPopulation(scene, world.roadWaypoints);

// ---------- PLAYER (LUCIA) & PLAYER CAR ----------
const activeOutfit = OUTFITS_CATALOG.find(o => o.id === save.activeOutfitId) || OUTFITS_CATALOG[0];
const luciaMesh = createCharacterMesh(activeOutfit);
luciaMesh.position.set(PLACES.home.x + 2, getTerrainHeight(PLACES.home.x + 2, PLACES.home.z + 3), PLACES.home.z + 3);
scene.add(luciaMesh);

let playerCarMesh = null;
let playerCarSpec = CARS_CATALOG.find(c => c.id === save.activeCarId) || CARS_CATALOG[0];

const game = {
  started: false,
  paused: false,
  inCar: false,
  cameraMode: 0,
  camYawOffset: 0,
  camPitchOffset: 0,
  wanted: 0,
  health: 100,
  nitro: 100,

  footPos: luciaMesh.position.clone(),
  footRot: 0,
  footVelY: 0,
  grounded: true,

  carPos: new THREE.Vector3(PLACES.home.x - 10, 2.08, PLACES.home.z + 4),
  carRot: Math.PI * 0.5,
  carSpeed: 0,
  steerAngle: 0,

  joyX: 0,
  joyY: 0,
  keys: { up: false, down: false, left: false, right: false, drift: false, nitro: false, sprint: false },
  contextAction: null
};

function spawnPlayerCar(carId, keepPosition = false) {
  const spec = CARS_CATALOG.find(c => c.id === carId) || CARS_CATALOG[0];
  playerCarSpec = spec;
  save.activeCarId = spec.id;
  const paint = save.carColors[spec.id] || spec.defaultColor;

  if (playerCarMesh) scene.remove(playerCarMesh);
  playerCarMesh = createCarMesh(spec, paint, false);

  if (!keepPosition) {
    game.carPos.set(PLACES.home.x - 10, getTerrainHeight(PLACES.home.x - 10, PLACES.home.z + 4) + 0.06, PLACES.home.z + 4);
    game.carRot = Math.PI * 0.5;
  }
  playerCarMesh.position.copy(game.carPos);
  playerCarMesh.rotation.y = game.carRot;
  scene.add(playerCarMesh);
  persistSave();
}
spawnPlayerCar(save.activeCarId, false);

// ---------- MISSIONS ----------
const missionMgr = new MissionManager(scene, {
  onToast: showToast,
  onSound: ok => sound.playChime(ok),
  onWanted: w => { game.wanted = w; updateWantedUI(); },
  onComplete: m => {
    save.money += m.reward;
    if (!save.completedMissions.includes(m.id) && m.type !== 'repeatable_delivery') {
      save.completedMissions.push(m.id);
    }
    persistSave();
    updateMoneyUI();
    sound.playChime(true);
    showToast(`✅ مهمة مكتملة! +$${m.reward.toLocaleString()}`);
    if (m.openModalOnComplete === 'wardrobe') openWardrobe();
    if (m.openModalOnComplete === 'dealer') openDealership();
  }
});

const firstPending = MISSIONS.find(m => m.type !== 'repeatable_delivery' && !save.completedMissions.includes(m.id));
if (firstPending) {
  missionMgr.startMission(firstPending.id);
}

// ---------- SETTINGS & GRAPHICS ----------
function applyGraphicsSettings() {
  const st = save.settings;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio * parseFloat(st.res)));

  if (st.shadows === 'off') {
    renderer.shadowMap.enabled = false;
    sunLight.castShadow = false;
  } else {
    renderer.shadowMap.enabled = true;
    sunLight.castShadow = true;
    const sz = st.shadows === 'high' ? 1024 : 512;
    if (sunLight.shadow.mapSize.width !== sz) {
      sunLight.shadow.mapSize.set(sz, sz);
      if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
    }
  }

  const vd = parseInt(st.viewDist, 10) || 420;
  camera.far = vd;
  camera.updateProjectionMatrix();

  const isNight = st.timeOfDay === 'night';
  const isSunset = st.timeOfDay === 'sunset';
  let skyHex = 0x7cc4fa;
  if (isSunset) {
    skyHex = 0xf472b6;
    sunLight.color.setHex(0xff9e64);
    sunLight.intensity = 1.35;
    hemiLight.color.setHex(0xffb4a2);
    hemiLight.intensity = 0.72;
    document.getElementById('clockText').textContent = '🌇 18:45 • غروب فايس';
  } else if (isNight) {
    skyHex = 0x0b1026;
    sunLight.color.setHex(0x60a5fa);
    sunLight.intensity = 0.45;
    hemiLight.color.setHex(0x1e293b);
    hemiLight.intensity = 0.45;
    document.getElementById('clockText').textContent = '🌙 23:15 • ليل نيون';
  } else {
    sunLight.color.setHex(0xfff5e4);
    sunLight.intensity = 1.6;
    hemiLight.color.setHex(0xcbe8ff);
    hemiLight.intensity = 0.9;
    document.getElementById('clockText').textContent = '☀️ 11:20 • مشمس';
  }

  scene.background.setHex(skyHex);
  scene.fog = new THREE.Fog(skyHex, vd * 0.28, vd);

  const rainy = st.weather === 'rain';
  rainPoints.visible = rainy;
  world.roadMat.roughness = rainy ? 0.16 : 0.62;
  world.roadLongMat.roughness = rainy ? 0.16 : 0.62;
  if (rainy) {
    document.getElementById('clockText').textContent += ' 🌧';
  }

  world.streetLights.forEach(b => { b.visible = isNight || isSunset; });
  if (playerCarMesh?.userData?.beamMat) {
    playerCarMesh.userData.beamMat.opacity = (isNight || isSunset) ? 0.22 : 0;
  }

  population.rebuild(st.traffic);
  persistSave();
}

function hydrateSettingsUI() {
  document.getElementById('optRes').value = String(save.settings.res);
  document.getElementById('optShadows').value = save.settings.shadows;
  document.getElementById('optTraffic').value = save.settings.traffic;
  document.getElementById('optViewDist').value = String(save.settings.viewDist);
  document.getElementById('optTime').value = save.settings.timeOfDay;
  document.getElementById('optWeather').value = save.settings.weather;
}

['optRes', 'optShadows', 'optTraffic', 'optViewDist', 'optTime', 'optWeather'].forEach(id => {
  document.getElementById(id).addEventListener('change', () => {
    save.settings.res = parseFloat(document.getElementById('optRes').value);
    save.settings.shadows = document.getElementById('optShadows').value;
    save.settings.traffic = document.getElementById('optTraffic').value;
    save.settings.viewDist = parseInt(document.getElementById('optViewDist').value, 10);
    save.settings.timeOfDay = document.getElementById('optTime').value;
    save.settings.weather = document.getElementById('optWeather').value;
    applyGraphicsSettings();
  });
});

// ---------- UI HELPERS & MODALS ----------
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

function updateMoneyUI() {
  document.getElementById('moneyDisplay').textContent = '$' + save.money.toLocaleString();
}
function updateWantedUI() {
  document.getElementById('wantedStars').textContent = '★'.repeat(game.wanted) + '☆'.repeat(5 - game.wanted);
}
function updateHealthUI() {
  document.getElementById('healthFill').style.width = `${Math.max(0, Math.min(100, game.health))}%`;
}

function setModeUI() {
  document.getElementById('footControls').classList.toggle('hidden', game.inCar);
  document.getElementById('footRightControls').classList.toggle('hidden', game.inCar);
  document.getElementById('carLeftControls').classList.toggle('hidden', !game.inCar);
  document.getElementById('carRightControls').classList.toggle('hidden', !game.inCar);
  document.getElementById('speedoBox').classList.toggle('hidden', !game.inCar);

  const btnEE = document.getElementById('btnEnterExit');
  if (game.inCar) {
    btnEE.classList.remove('hidden');
    btnEE.innerHTML = '🚶<small>نزول</small>';
  }
}

function openModal(id) {
  ['settingsModal', 'wardrobeModal', 'dealerModal', 'phoneModal'].forEach(m => {
    document.getElementById(m).classList.add('hidden');
  });
  document.getElementById(id).classList.remove('hidden');
  game.paused = true;
}

function closeAllModals() {
  ['settingsModal', 'wardrobeModal', 'dealerModal', 'phoneModal'].forEach(m => {
    document.getElementById(m).classList.add('hidden');
  });
  game.paused = false;
}

document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', closeAllModals);
});

window.togglePauseMenu = () => {
  const open = !document.getElementById('settingsModal').classList.contains('hidden');
  if (open) closeAllModals();
  else openModal('settingsModal');
};
window.onGamePause = () => { sound.setMuted(true); };

function openWardrobe() {
  const grid = document.getElementById('outfitGrid');
  grid.innerHTML = '';
  OUTFITS_CATALOG.forEach(o => {
    const owned = save.ownedOutfits.includes(o.id);
    const active = save.activeOutfitId === o.id;
    const card = document.createElement('div');
    card.className = `item-card ${owned ? 'owned' : ''} ${active ? 'active' : ''}`;
    card.innerHTML = `
      <h4>${o.name}</h4>
      <p>${o.desc}</p>
      <div class="price">${owned ? 'مملوك ✓' : '$' + o.price.toLocaleString()}</div>
      <button>${active ? 'مرتدى حالياً' : (owned ? 'ارتداء' : 'شراء وارتداء')}</button>
    `;
    card.querySelector('button').addEventListener('click', () => {
      if (!owned) {
        if (save.money < o.price) { showToast('رصيدك غير كافٍ! نفّذ مهمة لجمع المال'); return; }
        save.money -= o.price;
        save.ownedOutfits.push(o.id);
        updateMoneyUI();
        sound.playChime(true);
      }
      save.activeOutfitId = o.id;
      applyOutfitToCharacter(luciaMesh, o);
      persistSave();
      showToast(`تم تغيير ملابس لوسيا: ${o.name}`);
      openWardrobe();
    });
    grid.appendChild(card);
  });
  openModal('wardrobeModal');
}

document.getElementById('btnHomeSleep').addEventListener('click', () => {
  const cycle = ['day', 'sunset', 'night'];
  const idx = (cycle.indexOf(save.settings.timeOfDay) + 1) % cycle.length;
  save.settings.timeOfDay = cycle[idx];
  game.health = 100;
  game.wanted = 0;
  updateHealthUI();
  updateWantedUI();
  hydrateSettingsUI();
  applyGraphicsSettings();
  showToast('استراحت لوسيا! تم تجديد الصحة وتغيير وقت اليوم');
  closeAllModals();
});

document.getElementById('btnHomeSave').addEventListener('click', () => {
  persistSave();
  sound.playChime(true);
  showToast('💾 تم حفظ التقدم والأموال والسيارات بنجاح');
});

function openDealership() {
  const sw = document.getElementById('paintSwatches');
  sw.innerHTML = '';
  PAINT_COLORS.forEach(hex => {
    const dot = document.createElement('div');
    dot.className = 'swatch';
    dot.style.background = hex;
    dot.addEventListener('click', () => {
      save.carColors[playerCarSpec.id] = hex;
      if (playerCarMesh?.userData?.paintMat) playerCarMesh.userData.paintMat.color.set(hex);
      persistSave();
      showToast('🎨 تم تغيير لون سيارتك!');
    });
    sw.appendChild(dot);
  });

  const grid = document.getElementById('carGrid');
  grid.innerHTML = '';
  CARS_CATALOG.forEach(c => {
    const owned = save.ownedCars.includes(c.id);
    const active = save.activeCarId === c.id;
    const card = document.createElement('div');
    card.className = `item-card ${owned ? 'owned' : ''} ${active ? 'active' : ''}`;
    card.innerHTML = `
      <h4>${c.name}</h4>
      <p>${c.desc} • ${c.topSpeed} كم/س</p>
      <div class="price">${owned ? 'في كراجك ✓' : '$' + c.price.toLocaleString()}</div>
      <button>${active ? 'السيارة الحالية' : (owned ? 'استخدام' : 'شراء السيارة')}</button>
    `;
    card.querySelector('button').addEventListener('click', () => {
      if (!owned) {
        if (save.money < c.price) { showToast('رصيدك غير كافٍ لشراء هذه السيارة!'); return; }
        save.money -= c.price;
        save.ownedCars.push(c.id);
        updateMoneyUI();
        sound.playChime(true);
        showToast(`🎉 مبروك! اشتريت ${c.name}`);
      }
      spawnPlayerCar(c.id, true);
      openDealership();
    });
    grid.appendChild(card);
  });
  openModal('dealerModal');
}

function openPhone() {
  const list = document.getElementById('missionList');
  list.innerHTML = '';
  MISSIONS.forEach(m => {
    const done = save.completedMissions.includes(m.id);
    const isAct = missionMgr.active && missionMgr.active.id === m.id;
    const row = document.createElement('div');
    row.className = `mission-item ${done ? 'done' : ''}`;
    row.innerHTML = `
      <div>
        <h4>${m.title} ${done ? '✅' : ''}</h4>
        <small>${m.desc} • المكافأة: $${m.reward.toLocaleString()}</small>
      </div>
      <button class="btn-primary">${isAct ? 'نشطة' : 'بدء'}</button>
    `;
    row.querySelector('button').addEventListener('click', () => {
      missionMgr.startMission(m.id);
      closeAllModals();
    });
    list.appendChild(row);
  });
  openModal('phoneModal');
}

document.getElementById('btnCallCar').addEventListener('click', () => {
  const p = game.inCar ? game.carPos : game.footPos;
  game.carPos.set(p.x + 4, getTerrainHeight(p.x + 4, p.z + 4) + 0.08, p.z + 4);
  game.carSpeed = 0;
  playerCarMesh.position.copy(game.carPos);
  showToast('🚗 تم إحضار سيارتك بجانبك!');
  closeAllModals();
});

document.getElementById('btnTeleportHome').addEventListener('click', () => {
  game.inCar = false;
  luciaMesh.visible = true;
  game.footPos.set(PLACES.home.x + 2, getTerrainHeight(PLACES.home.x + 2, PLACES.home.z + 3), PLACES.home.z + 3);
  luciaMesh.position.copy(game.footPos);
  setModeUI();
  showToast('🏠 وصلت إلى بيت لوسيا');
  closeAllModals();
});

document.getElementById('btnResetSave').addEventListener('click', () => {
  save = defaultSave();
  persistSave();
  location.reload();
});

document.getElementById('btnPhone').addEventListener('click', openPhone);
document.getElementById('btnSettings').addEventListener('click', () => openModal('settingsModal'));
document.getElementById('btnCam').addEventListener('click', () => {
  game.cameraMode = (game.cameraMode + 1) % 3;
  game.camYawOffset = 0;
  game.camPitchOffset = 0;
  const names = ['كاميرا خلفية', 'كاميرا قريبة (كبوت)', 'كاميرا سينمائية واسعة'];
  showToast(`🎥 ${names[game.cameraMode]}`);
});
document.getElementById('btnSound').addEventListener('click', () => {
  sound.init();
  sound.setMuted(!sound.muted);
  document.getElementById('btnSound').textContent = sound.muted ? '🔇' : '🔊';
});

function toggleEnterExit() {
  sound.init();
  game.camYawOffset = 0;
  if (game.inCar) {
    game.inCar = false;
    game.carSpeed *= 0.2;
    const exitX = game.carPos.x - Math.cos(game.carRot) * 2.4;
    const exitZ = game.carPos.z + Math.sin(game.carRot) * 2.4;
    game.footPos.set(exitX, getTerrainHeight(exitX, exitZ), exitZ);
    luciaMesh.position.copy(game.footPos);
    luciaMesh.visible = true;
  } else {
    const dist = Math.hypot(game.footPos.x - game.carPos.x, game.footPos.z - game.carPos.z);
    if (dist < 6.5) {
      game.inCar = true;
      luciaMesh.visible = false;
    }
  }
  setModeUI();
}
document.getElementById('btnEnterExit').addEventListener('click', toggleEnterExit);

document.getElementById('contextBtn').addEventListener('click', () => {
  if (game.contextAction === 'home' || game.contextAction === 'boutique') openWardrobe();
  else if (game.contextAction === 'dealer') openDealership();
});

// ---------- TOUCH DRAG CAMERA ROTATION ----------
const camLayer = document.getElementById('camDragLayer');
let camTouchId = null;
let lastCamX = 0, lastCamY = 0;

camLayer.addEventListener('touchstart', e => {
  if (camTouchId !== null) return;
  const t = e.changedTouches[0];
  camTouchId = t.identifier;
  lastCamX = t.clientX;
  lastCamY = t.clientY;
}, { passive: true });

camLayer.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (t.identifier === camTouchId) {
      const dx = t.clientX - lastCamX;
      const dy = t.clientY - lastCamY;
      lastCamX = t.clientX;
      lastCamY = t.clientY;
      game.camYawOffset -= dx * 0.0065;
      game.camPitchOffset = Math.max(-0.4, Math.min(0.9, game.camPitchOffset + dy * 0.004));
    }
  }
}, { passive: true });

camLayer.addEventListener('touchend', e => {
  for (const t of e.changedTouches) if (t.identifier === camTouchId) camTouchId = null;
});
camLayer.addEventListener('touchcancel', () => { camTouchId = null; });

// ---------- TOUCH & KEYBOARD CONTROLS ----------
function bindHold(elId, keyName) {
  const el = document.getElementById(elId);
  const on = e => { e.preventDefault(); sound.init(); game.keys[keyName] = true; el.classList.add('active'); };
  const off = e => { e.preventDefault(); game.keys[keyName] = false; el.classList.remove('active'); };
  el.addEventListener('touchstart', on, { passive: false });
  el.addEventListener('touchend', off, { passive: false });
  el.addEventListener('touchcancel', off, { passive: false });
  el.addEventListener('mousedown', on);
  window.addEventListener('mouseup', () => { game.keys[keyName] = false; el.classList.remove('active'); });
}
bindHold('btnGas', 'up');
bindHold('btnBrake', 'down');
bindHold('btnLeft', 'left');
bindHold('btnRight', 'right');
bindHold('btnDrift', 'drift');
bindHold('btnNitro', 'nitro');
bindHold('btnSprint', 'sprint');

document.getElementById('btnHorn').addEventListener('touchstart', e => { e.preventDefault(); sound.init(); sound.playHorn(); }, { passive: false });
document.getElementById('btnHorn').addEventListener('click', () => { sound.init(); sound.playHorn(); });

document.getElementById('btnJump').addEventListener('touchstart', e => {
  e.preventDefault();
  if (!game.inCar && game.grounded) { game.footVelY = 7.2; game.grounded = false; }
}, { passive: false });
document.getElementById('btnJump').addEventListener('click', () => {
  if (!game.inCar && game.grounded) { game.footVelY = 7.2; game.grounded = false; }
});

// Virtual Joystick
const joyBase = document.getElementById('joyBase');
const joyKnob = document.getElementById('joyKnob');
let joyTouchId = null;

function handleJoyMove(clientX, clientY) {
  const rect = joyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = 38;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const len = Math.hypot(dx, dy);
  if (len > maxR) { dx = (dx / len) * maxR; dy = (dy / len) * maxR; }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  game.joyX = dx / maxR;
  game.joyY = -dy / maxR;
}
function resetJoy() {
  joyTouchId = null;
  joyKnob.style.transform = 'translate(0px, 0px)';
  game.joyX = 0;
  game.joyY = 0;
}

joyBase.addEventListener('touchstart', e => {
  e.preventDefault();
  sound.init();
  const t = e.changedTouches[0];
  joyTouchId = t.identifier;
  handleJoyMove(t.clientX, t.clientY);
}, { passive: false });

joyBase.addEventListener('touchmove', e => {
  e.preventDefault();
  for (const t of e.changedTouches) if (t.identifier === joyTouchId) handleJoyMove(t.clientX, t.clientY);
}, { passive: false });

joyBase.addEventListener('touchend', e => {
  for (const t of e.changedTouches) if (t.identifier === joyTouchId) resetJoy();
});
joyBase.addEventListener('touchcancel', resetJoy);

window.addEventListener('keydown', e => {
  sound.init();
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'arrowup') game.keys.up = true;
  if (k === 's' || k === 'arrowdown') game.keys.down = true;
  if (k === 'a' || k === 'arrowleft') game.keys.left = true;
  if (k === 'd' || k === 'arrowright') game.keys.right = true;
  if (k === 'shift') { game.keys.sprint = true; game.keys.nitro = true; }
  if (k === ' ') {
    if (game.inCar) game.keys.drift = true;
    else if (game.grounded) { game.footVelY = 7.2; game.grounded = false; }
  }
  if (k === 'f' || k === 'e') toggleEnterExit();
  if (k === 'h') sound.playHorn();
});
window.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'arrowup') game.keys.up = false;
  if (k === 's' || k === 'arrowdown') game.keys.down = false;
  if (k === 'a' || k === 'arrowleft') game.keys.left = false;
  if (k === 'd' || k === 'arrowright') game.keys.right = false;
  if (k === 'shift') { game.keys.sprint = false; game.keys.nitro = false; }
  if (k === ' ') game.keys.drift = false;
});

function resolveBuildingCollision(pos, radius) {
  for (const b of world.colliders) {
    const dx = pos.x - b.x;
    const dz = pos.z - b.z;
    const px = (b.hw + radius) - Math.abs(dx);
    const pz = (b.hd + radius) - Math.abs(dz);
    if (px > 0 && pz > 0) {
      if (px < pz) pos.x += dx > 0 ? px : -px;
      else pos.z += dz > 0 ? pz : -pz;
      return true;
    }
  }
  return false;
}

// ---------- MINIMAP ----------
const mmCanvas = document.getElementById('minimap');
const mmCtx = mmCanvas.getContext('2d');

function drawMinimap(playerPos, heading) {
  const w = mmCanvas.width, h = mmCanvas.height;
  const cx = w / 2, cy = h / 2;
  const scale = 0.16;

  mmCtx.fillStyle = '#0c3b5e';
  mmCtx.fillRect(0, 0, w, h);

  mmCtx.beginPath();
  mmCtx.arc(cx, cy, ISLAND_RADIUS * scale, 0, Math.PI * 2);
  mmCtx.fillStyle = '#1f4d36';
  mmCtx.fill();

  mmCtx.beginPath();
  mmCtx.arc(cx, cy, RING_ROAD_RADIUS * scale, 0, Math.PI * 2);
  mmCtx.strokeStyle = '#64748b';
  mmCtx.lineWidth = 4;
  mmCtx.stroke();

  mmCtx.strokeStyle = '#64748b';
  mmCtx.lineWidth = 3;
  mmCtx.beginPath();
  mmCtx.moveTo(cx - RING_ROAD_RADIUS * scale, cy);
  mmCtx.lineTo(cx + RING_ROAD_RADIUS * scale, cy);
  mmCtx.moveTo(cx, cy - RING_ROAD_RADIUS * scale);
  mmCtx.lineTo(cx, cy + RING_ROAD_RADIUS * scale);
  mmCtx.stroke();

  const drawBlip = (x, z, color, r = 3.5) => {
    mmCtx.beginPath();
    mmCtx.arc(cx + x * scale, cy + z * scale, r, 0, Math.PI * 2);
    mmCtx.fillStyle = color;
    mmCtx.fill();
  };
  drawBlip(PLACES.home.x, PLACES.home.z, '#10b981', 4);
  drawBlip(PLACES.boutique.x, PLACES.boutique.z, '#ec4899', 4);
  drawBlip(PLACES.dealer.x, PLACES.dealer.z, '#38bdf8', 4);
  if (!game.inCar) drawBlip(game.carPos.x, game.carPos.z, '#e2e8f0', 3);
  if (missionMgr.currentTarget) drawBlip(missionMgr.currentTarget.x, missionMgr.currentTarget.z, '#fbbf24', 5.2);
  if (population.policeCar) drawBlip(population.policeCar.mesh.position.x, population.policeCar.mesh.position.z, '#ef4444', 4);

  const px = cx + playerPos.x * scale;
  const py = cy + playerPos.z * scale;
  mmCtx.save();
  mmCtx.translate(px, py);
  mmCtx.rotate(-heading + Math.PI);
  mmCtx.beginPath();
  mmCtx.moveTo(0, -6);
  mmCtx.lineTo(4.5, 5);
  mmCtx.lineTo(-4.5, 5);
  mmCtx.closePath();
  mmCtx.fillStyle = '#ffffff';
  mmCtx.fill();
  mmCtx.restore();
}

// ---------- UPDATE LOOP ----------
let lastTime = performance.now();
let elapsed = 0;
let fpsFrames = 0;
let fpsClock = 0;

function update(dt) {
  elapsed += dt;

  // Animate ocean waves & UV shimmer
  world.ocean.position.y = 0.45 + Math.sin(elapsed * 1.4) * 0.12;
  world.waterTex.offset.x = (elapsed * 0.03) % 1;
  world.waterTex.offset.y = (elapsed * 0.02) % 1;
  world.lhBeacon.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.14);

  const activePos = game.inCar ? game.carPos : game.footPos;
  for (const st of world.cashStashes) {
    if (st.collected) continue;
    st.mesh.rotation.y = elapsed * 2.2;
    if (Math.hypot(activePos.x - st.x, activePos.z - st.z) < 4.2) {
      st.collected = true;
      st.mesh.visible = false;
      save.collectedCash.push(st.id);
      save.money += 500;
      persistSave();
      updateMoneyUI();
      sound.playChime(true);
      showToast('💵 وجدت حقيبة مال! +$500');
    }
  }

  if (game.inCar) updateCarPhysics(dt);
  else updateFootPhysics(dt);

  const isNight = save.settings.timeOfDay === 'night' || save.settings.timeOfDay === 'sunset';
  population.update(dt, elapsed, activePos, game.wanted, isNight);

  sunLight.position.set(activePos.x - 110, 175, activePos.z + 90);
  sunLight.target.position.copy(activePos);

  if (rainPoints.visible) {
    rainPoints.position.set(activePos.x, 0, activePos.z);
    const arr = rainPoints.geometry.attributes.position.array;
    for (let i = 0; i < rainCount; i++) {
      arr[i * 3 + 1] -= 34 * dt;
      if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 38;
    }
    rainPoints.geometry.attributes.position.needsUpdate = true;
  }

  updateProximityUI(activePos);

  const mInfo = missionMgr.update(dt, elapsed, activePos);
  document.getElementById('missionTag').textContent = mInfo.tag;
  document.getElementById('missionText').textContent = mInfo.text;
  document.getElementById('missionMeta').textContent = mInfo.meta;

  const r = Math.hypot(activePos.x, activePos.z);
  let zone = 'طريق الساحل الدائري';
  if (Math.hypot(activePos.x - PLACES.home.x, activePos.z - PLACES.home.z) < 35) zone = 'حي بيت لوسيا';
  else if (Math.hypot(activePos.x - PLACES.dealer.x, activePos.z - PLACES.dealer.z) < 40) zone = 'معرض سيارات فيرونا';
  else if (Math.hypot(activePos.x - PLACES.harbor.x, activePos.z - PLACES.harbor.z) < 45) zone = 'ميناء ليونيدا';
  else if (r < 120) zone = 'مرتفعات جبل فيردي';
  else if (r > 305) zone = 'شاطئ ليونيدا الرملي';
  document.getElementById('zoneName').textContent = zone;

  updateCamera(dt);
  drawMinimap(activePos, game.inCar ? game.carRot : game.footRot);
}

function updateFootPhysics(dt) {
  let mx = game.joyX;
  let my = game.joyY;
  if (game.keys.left) mx = -1;
  if (game.keys.right) mx = 1;
  if (game.keys.up) my = 1;
  if (game.keys.down) my = -1;

  const mag = Math.min(1, Math.hypot(mx, my));
  const moveSpeed = game.keys.sprint ? 11.5 : 6.4;

  if (mag > 0.12) {
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    camDir.y = 0;
    camDir.normalize();
    const camRight = new THREE.Vector3(-camDir.z, 0, camDir.x);

    const moveVec = new THREE.Vector3()
      .addScaledVector(camDir, my)
      .addScaledVector(camRight, mx);
    if (moveVec.lengthSq() > 0.001) {
      moveVec.normalize();
      game.footPos.x += moveVec.x * moveSpeed * mag * dt;
      game.footPos.z += moveVec.z * moveSpeed * mag * dt;
      const targetRot = Math.atan2(moveVec.x, moveVec.z);
      let diff = targetRot - game.footRot;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      game.footRot += diff * Math.min(1, dt * 11);
    }
  }

  const r = Math.hypot(game.footPos.x, game.footPos.z);
  if (r > ISLAND_RADIUS - 20) {
    game.footPos.x *= (ISLAND_RADIUS - 20) / r;
    game.footPos.z *= (ISLAND_RADIUS - 20) / r;
  }
  resolveBuildingCollision(game.footPos, 0.55);

  const groundY = getTerrainHeight(game.footPos.x, game.footPos.z);
  game.footVelY -= 19.5 * dt;
  game.footPos.y += game.footVelY * dt;
  if (game.footPos.y <= groundY) {
    game.footPos.y = groundY;
    game.footVelY = 0;
    game.grounded = true;
  }

  luciaMesh.position.copy(game.footPos);
  luciaMesh.rotation.y = game.footRot;
  animateCharacter(luciaMesh, elapsed, mag > 0.12 ? (game.keys.sprint ? 1.35 : 0.85) : 0);
  sound.updateCar(false, 0, false, false, false);
  sound.playFootstep(dt, mag > 0.15 && game.grounded, game.keys.sprint);
}

function updateCarPhysics(dt) {
  const maxMps = playerCarSpec.topSpeed / 3.6;
  const usingNitro = game.keys.nitro && game.nitro > 4 && game.keys.up;
  const accel = (playerCarSpec.accel * 0.65) * (usingNitro ? 1.65 : 1.0);
  const top = maxMps * (usingNitro ? 1.25 : 1.0);

  if (usingNitro) game.nitro = Math.max(0, game.nitro - 26 * dt);
  else game.nitro = Math.min(100, game.nitro + 10 * dt);

  if (game.keys.up) {
    game.carSpeed += accel * dt;
    if (game.carSpeed > top) game.carSpeed = top;
  } else if (game.keys.down) {
    if (game.carSpeed > 1.5) game.carSpeed -= 34 * dt;
    else game.carSpeed = Math.max(-16, game.carSpeed - 16 * dt);
  } else {
    game.carSpeed *= Math.exp(-dt * 0.9);
    if (Math.abs(game.carSpeed) < 0.15) game.carSpeed = 0;
  }

  if (game.keys.drift) game.carSpeed *= Math.exp(-dt * 1.1);

  let steerInput = 0;
  if (game.keys.left) steerInput += 1;
  if (game.keys.right) steerInput -= 1;
  game.steerAngle += (steerInput - game.steerAngle) * Math.min(1, dt * 8.5);

  if (Math.abs(game.carSpeed) > 0.4) {
    const dir = game.carSpeed >= 0 ? 1 : -1;
    const speedRatio = Math.min(1, Math.abs(game.carSpeed) / 14);
    const driftBoost = game.keys.drift ? 1.45 : 1.0;
    game.carRot += game.steerAngle * dir * playerCarSpec.handling * driftBoost * speedRatio * dt;
    if (camTouchId === null) game.camYawOffset *= Math.exp(-dt * 2.5);
  }

  game.carPos.x += Math.sin(game.carRot) * game.carSpeed * dt;
  game.carPos.z += Math.cos(game.carRot) * game.carSpeed * dt;

  const r = Math.hypot(game.carPos.x, game.carPos.z);
  if (r > ISLAND_RADIUS - 22) {
    game.carPos.x *= (ISLAND_RADIUS - 22) / r;
    game.carPos.z *= (ISLAND_RADIUS - 22) / r;
    game.carSpeed *= -0.35;
  }

  if (resolveBuildingCollision(game.carPos, 1.9)) {
    game.carSpeed *= -0.3;
  }

  game.carPos.y = getTerrainHeight(game.carPos.x, game.carPos.z) + 0.06;
  playerCarMesh.position.copy(game.carPos);
  playerCarMesh.rotation.y = game.carRot;

  const u = playerCarMesh.userData;
  if (u) {
    u.wheels.forEach((w, idx) => {
      w.rotation.x += game.carSpeed * dt * 2.1;
      if (idx < 2) w.rotation.y = game.steerAngle * 0.35;
    });
    u.tailMat.emissiveIntensity = game.keys.down || game.keys.drift ? 3.5 : 1.4;
    if (u.flames) u.flames.forEach(f => { f.visible = usingNitro; f.scale.y = 0.8 + Math.random() * 0.5; });
  }

  const kmh = Math.round(Math.abs(game.carSpeed) * 3.6);
  document.getElementById('speedVal').textContent = kmh;
  const gear = game.carSpeed < -0.5 ? 'R' : kmh > 180 ? 'D6' : kmh > 135 ? 'D5' : kmh > 95 ? 'D4' : kmh > 55 ? 'D3' : kmh > 22 ? 'D2' : 'D1';
  document.getElementById('gearVal').textContent = gear;
  document.getElementById('nitroFill').style.width = `${game.nitro}%`;

  sound.updateCar(true, kmh, game.keys.up, game.keys.drift, usingNitro);
}

function updateProximityUI(activePos) {
  const btnEE = document.getElementById('btnEnterExit');
  if (!game.inCar) {
    const carDist = Math.hypot(game.footPos.x - game.carPos.x, game.footPos.z - game.carPos.z);
    if (carDist < 6.5) {
      btnEE.classList.remove('hidden');
      btnEE.innerHTML = '🚗<small>ركوب</small>';
    } else {
      btnEE.classList.add('hidden');
    }
  }

  const ctxBtn = document.getElementById('contextBtn');
  if (Math.hypot(activePos.x - PLACES.home.x, activePos.z - PLACES.home.z) < PLACES.home.radius) {
    game.contextAction = 'home';
    ctxBtn.textContent = '🏠 دخول بيت لوسيا (ملابس / حفظ / نوم)';
    ctxBtn.classList.remove('hidden');
  } else if (Math.hypot(activePos.x - PLACES.boutique.x, activePos.z - PLACES.boutique.z) < PLACES.boutique.radius) {
    game.contextAction = 'boutique';
    ctxBtn.textContent = '👗 دخول بوتيك ملابس لوسيا';
    ctxBtn.classList.remove('hidden');
  } else if (Math.hypot(activePos.x - PLACES.dealer.x, activePos.z - PLACES.dealer.z) < PLACES.dealer.radius) {
    game.contextAction = 'dealer';
    ctxBtn.textContent = '🏎 دخول معرض سيارات فيرونا';
    ctxBtn.classList.remove('hidden');
  } else {
    game.contextAction = null;
    ctxBtn.classList.add('hidden');
  }
}

const camTargetPos = new THREE.Vector3();
const camLookAt = new THREE.Vector3();

function updateCamera(dt) {
  const lerpAlpha = 1 - Math.exp(-dt * 8.0);
  if (game.inCar) {
    const yaw = game.carRot + game.camYawOffset;
    const backX = -Math.sin(yaw);
    const backZ = -Math.cos(yaw);
    if (game.cameraMode === 0) {
      camTargetPos.set(game.carPos.x + backX * 8.6, game.carPos.y + 3.4 + game.camPitchOffset * 2.5, game.carPos.z + backZ * 8.6);
      camLookAt.set(game.carPos.x - backX * 4, game.carPos.y + 1.2, game.carPos.z - backZ * 4);
    } else if (game.cameraMode === 1) {
      const fX = Math.sin(game.carRot);
      const fZ = Math.cos(game.carRot);
      camTargetPos.set(game.carPos.x + fX * 0.4, game.carPos.y + 1.65, game.carPos.z + fZ * 0.4);
      camLookAt.set(game.carPos.x + fX * 25, game.carPos.y + 1.35, game.carPos.z + fZ * 25);
      camera.position.copy(camTargetPos);
      camera.lookAt(camLookAt);
      return;
    } else {
      camTargetPos.set(game.carPos.x + backX * 14, game.carPos.y + 6.2 + game.camPitchOffset * 3, game.carPos.z + backZ * 14);
      camLookAt.set(game.carPos.x, game.carPos.y + 1.1, game.carPos.z);
    }
  } else {
    const yaw = game.footRot + game.camYawOffset;
    const dist = game.cameraMode === 2 ? 9.5 : 5.8;
    const h = (game.cameraMode === 2 ? 4.4 : 2.7) + game.camPitchOffset * 2.2;
    camTargetPos.set(
      game.footPos.x - Math.sin(yaw) * dist,
      game.footPos.y + Math.max(1.2, h),
      game.footPos.z - Math.cos(yaw) * dist
    );
    camLookAt.set(game.footPos.x, game.footPos.y + 1.4, game.footPos.z);
  }
  camera.position.lerp(camTargetPos, lerpAlpha);
  camera.lookAt(camLookAt);
}

// ---------- MAIN ANIMATION LOOP ----------
function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min(0.06, (now - lastTime) / 1000);
  lastTime = now;

  fpsFrames++;
  fpsClock += dt;
  if (fpsClock >= 0.7) {
    document.getElementById('fpsBadge').textContent = `FPS: ${Math.round(fpsFrames / fpsClock)}`;
    fpsFrames = 0;
    fpsClock = 0;
  }

  if (game.started && !game.paused) {
    update(dt);
  } else if (!game.started) {
    const a = now * 0.00028;
    camera.position.set(PLACES.home.x + Math.sin(a) * 30, 15, PLACES.home.z + Math.cos(a) * 30);
    camera.lookAt(PLACES.home.x, 4, PLACES.home.z);
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- BOOTSTRAP ----------
hydrateSettingsUI();
applyGraphicsSettings();
updateMoneyUI();
updateWantedUI();
updateHealthUI();
setModeUI();

const bar = document.getElementById('splashBar');
const statusEl = document.getElementById('splashStatus');
const btnStart = document.getElementById('btnStartGame');
bar.style.width = '100%';
statusEl.textContent = 'الجزيرة جاهزة 100% أوفلاين!';
btnStart.classList.remove('hidden');

btnStart.addEventListener('click', () => {
  sound.init();
  game.started = true;
  document.getElementById('splashScreen').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  showToast('مرحباً بك في جزيرة ليونيدا! اتجه لسيارتك للبدء 🚗');
});

requestAnimationFrame(animate);
