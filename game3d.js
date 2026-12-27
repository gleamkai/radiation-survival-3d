// 방사능에서 살아남기 3D - Multiplayer (Local Co-op & Online P2P) + Save/Continue + Full 3D Crafting Engine
(() => {
  const container = document.getElementById('canvas-container');
  const overlayCanvas = document.getElementById('overlayCanvas');
  const octx = overlayCanvas.getContext('2d');
  const miniCanvas = document.getElementById('minimapCanvas');
  const miniCtx = miniCanvas.getContext('2d');
  const bigMapCanvas = document.getElementById('bigMapCanvas');
  const bigMapCtx = bigMapCanvas.getContext('2d');

  // UI Elements
  const hudEl = document.getElementById('hud');
  const titleEl = document.getElementById('title-screen');
  const craftModalEl = document.getElementById('craft-modal');
  const craftListEl = document.getElementById('craft-list');
  const craftWoodEl = document.getElementById('craft-wood');
  const craftScrapEl = document.getElementById('craft-scrap');
  const mapModalEl = document.getElementById('map-modal');
  const pauseModalEl = document.getElementById('pause-modal');
  const endModalEl = document.getElementById('end-modal');
  const radVignetteEl = document.getElementById('rad-vignette');
  const toastContainer = document.getElementById('toast-container');

  const hpBar = document.getElementById('hp-bar');
  const hpText = document.getElementById('hp-text');
  const hungerBar = document.getElementById('hunger-bar');
  const hungerText = document.getElementById('hunger-text');
  const radBar = document.getElementById('rad-bar');
  const radText = document.getElementById('rad-text');
  const suitBar = document.getElementById('suit-bar');
  const suitText = document.getElementById('suit-text');
  const missionCityEl = document.getElementById('mission-city');
  const missionLabEl = document.getElementById('mission-lab');
  const missionBossEl = document.getElementById('mission-boss');
  const currentZoneEl = document.getElementById('current-zone');
  const radSpreadInfoEl = document.getElementById('rad-spread-info');
  const buffBarEl = document.getElementById('buff-bar');

  // Boss & 2P / Online HUD Elements
  const bossHudEl = document.getElementById('boss-hud');
  const bossTitleTextEl = document.getElementById('boss-title-text');
  const bossPhaseBadgeEl = document.getElementById('boss-phase-badge');
  const bossHpBarEl = document.getElementById('boss-hp-bar');
  const bossHpTextEl = document.getElementById('boss-hp-text');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const btnFullscreenTitle = document.getElementById('btn-fullscreen-title');
  const roomBadgeEl = document.getElementById('room-badge');
  const roomCodeDisplayEl = document.getElementById('room-code-display');
  const roomStatusTextEl = document.getElementById('room-status-text');
  const p2HudEl = document.getElementById('p2-hud');
  const p2WeaponLabelEl = document.getElementById('p2-weapon-label');
  const p2HpBar = document.getElementById('p2-hp-bar');
  const p2HpText = document.getElementById('p2-hp-text');
  const p2RadText = document.getElementById('p2-rad-text');
  const p2SuitText = document.getElementById('p2-suit-text');
  const p2StateText = document.getElementById('p2-state-text');

  // Crafting & Save Title Elements
  const woodCountEl = document.getElementById('wood-count');
  const scrapCountEl = document.getElementById('scrap-count');
  const craftBtn = document.getElementById('btn-craft');
  const upgradeCostLabel = document.getElementById('upgrade-cost-label');
  const upgradeBtn = document.getElementById('btn-upgrade');
  const hazmatBtn = document.getElementById('btn-hazmat');
  const hazmatCostLabel = document.getElementById('hazmat-cost-label');

  const coopHintEl = document.getElementById('coop-hint');
  const onlinePanelEl = document.getElementById('online-panel');
  const onlineStatusEl = document.getElementById('online-status');
  const inputRoomCodeEl = document.getElementById('input-room-code');
  const continueBoxEl = document.getElementById('continue-box');
  const saveSummaryEl = document.getElementById('save-summary');
  const clearSaveBtn = document.getElementById('btn-clear-save');

  // Mobile Touch Control Elements
  const mobileControlsEl = document.getElementById('mobile-controls');
  const joyBaseEl = document.getElementById('joy-base');
  const joyKnobEl = document.getElementById('joy-knob');
  const touchAttackBtn = document.getElementById('touch-attack');
  const touchJumpBtn = document.getElementById('touch-jump');
  const touchDashBtn = document.getElementById('touch-dash');
  const btnTouchToggle = document.getElementById('btn-touch-toggle');

  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  let touchMode = isMobileUA || window.innerWidth <= 920;
  let joyInput = { x: 0, y: 0 };
  let touchAttackDown = false;
  let joyTouchId = null;
  let camTouchId = null;
  let lastCamTouchX = 0;

  function applyTouchModeUI() {
    mobileControlsEl.classList.toggle('hidden', !touchMode);
    if (cursorRing && state === 'playing') {
      cursorRing.visible = !touchMode;
    }
  }

  // Difficulty settings
  const DIFFICULTIES = {
    easy: { enemyHp: 0.72, enemyDmg: 0.65, radRate: 0.62, spreadRate: 0.0022, hungerRate: 0.45 },
    normal: { enemyHp: 1.0, enemyDmg: 1.0, radRate: 1.0, spreadRate: 0.0036, hungerRate: 0.72 },
    hard: { enemyHp: 1.35, enemyDmg: 1.35, radRate: 1.35, spreadRate: 0.0052, hungerRate: 0.95 },
  };
  let selectedDiff = 'normal';
  let playMode = 'solo'; // 'solo' | 'coop' | 'online'
  let netRole = null; // null | 'host' | 'guest'

  // 12 Craftable Weapons (음식 제외 모든 장비 제작 가능!)
  const WEAPONS = [
    { id: 'sword', name: '검', icon: '🗡️', desc: '빠른 근접 베기 & 나무 캐기', cooldown: 0.33, baseDmg: 25, dmgPerLvl: 11, range: 78, woodCost: 2, scrapCost: 1 },
    { id: 'spear', name: '창', icon: '🔱', desc: '긴 사거리 직선 관통 찌르기', cooldown: 0.43, baseDmg: 30, dmgPerLvl: 13, range: 128, woodCost: 3, scrapCost: 1 },
    { id: 'bow', name: '활', icon: '🏹', desc: '꾹 누르면 강한 관통 화살 발사', cooldown: 0.36, baseDmg: 22, dmgPerLvl: 10, range: 480, woodCost: 3, scrapCost: 2 },
    { id: 'shotgun', name: '샷건', icon: '💥', desc: '근거리 부채꼴 다발 산탄', cooldown: 0.46, baseDmg: 17, dmgPerLvl: 6, range: 360, woodCost: 2, scrapCost: 4 },
    { id: 'rifle', name: '기관총', icon: '🔫', desc: '꾹 누르면 고속 자동 연사', cooldown: 0.11, baseDmg: 13, dmgPerLvl: 5, range: 480, woodCost: 1, scrapCost: 6 },
    { id: 'sniper', name: '저격총', icon: '🎯', desc: '초장거리 초강력 관통 저격', cooldown: 0.92, baseDmg: 68, dmgPerLvl: 24, range: 920, woodCost: 2, scrapCost: 7 },
    { id: 'bazooka', name: '바주카', icon: '🚀', desc: '거대한 화염 폭발 광역 로켓', cooldown: 1.25, baseDmg: 75, dmgPerLvl: 26, range: 520, woodCost: 0, scrapCost: 10 },
    { id: 'axe', name: '전투 도끼', icon: '🪓', desc: '360° 회전 베기 & 나무/부품 2배 채집!', cooldown: 0.56, baseDmg: 38, dmgPerLvl: 15, range: 98, woodCost: 4, scrapCost: 2 },
    { id: 'flamethrower', name: '화염방사기', icon: '🔥', desc: '꾹 누르면 연속 3D 불꽃 광역 방사!', cooldown: 0.09, baseDmg: 11, dmgPerLvl: 4, range: 260, woodCost: 0, scrapCost: 7 },
    { id: 'laser', name: '레이저총', icon: '⚡', desc: '초고속 네온 플라즈마 관통 빔!', cooldown: 0.24, baseDmg: 30, dmgPerLvl: 12, range: 640, woodCost: 0, scrapCost: 9 },
    { id: 'hammer', name: '번개 해머', icon: '🔨', desc: '대지 강타 광역 번개 폭발 + 강한 넉백!', cooldown: 0.78, baseDmg: 58, dmgPerLvl: 21, range: 150, woodCost: 3, scrapCost: 8 },
    { id: 'minigun', name: '미니건', icon: '🌀', desc: '회전식 6연장 초고속 탄환 폭풍!', cooldown: 0.06, baseDmg: 11, dmgPerLvl: 4, range: 520, woodCost: 0, scrapCost: 13 },
  ];

  // Gatherable Foods (제작 불가, 채집/사냥으로 획득)
  const FOODS = {
    bread: { name: '빵', icon: '🥖', hp: 16, hunger: 44, rad: 0, msg: '🥖 빵을 먹어 배고픔을 크게 회복했습니다!' },
    beef: { name: '소고기', icon: '🥩', hp: 42, hunger: 36, rad: 0, atkBuff: 15, msg: '🥩 소고기를 먹어 체력 회복 + 15초간 공격력 증가!' },
    octopus: { name: '문어다리', icon: '🐙', hp: 22, hunger: 16, rad: -38, spdBuff: 12, msg: '🐙 문어다리로 방사능 해독 + 12초간 이동속도 증가!' },
    berry: { name: '열매', icon: '🫐', hp: 12, hunger: 20, rad: -12, msg: '🫐 열매를 먹어 체력과 방사능을 조금 회복했습니다!' },
  };

  // ==================== THREE.JS SCENE SETUP ====================
  const scene = new THREE.Scene();
  const cleanSkyColor = new THREE.Color(0x6ec3e8);
  const radSkyColor = new THREE.Color(0x4b6b28);
  scene.background = cleanSkyColor.clone();
  scene.fog = new THREE.Fog(cleanSkyColor.getHex(), 85, 315);

  const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.5, 560);

  const renderer = new THREE.WebGLRenderer({
    antialias: !IS_MOBILE_PERF,
    powerPreference: 'high-performance',
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(IS_MOBILE_PERF ? 1 : Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.shadowMap.enabled = !IS_MOBILE_PERF;
  if (!IS_MOBILE_PERF) renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    showToast('⚠️ 그래픽 장치가 잠시 재시작되었습니다. 잠시만 기다려 주세요.', 'warn');
  });

  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3f6212, IS_MOBILE_PERF ? 0.88 : 0.72);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.05);
  sunLight.position.set(55, 85, 45);
  sunLight.castShadow = !IS_MOBILE_PERF;
  if (!IS_MOBILE_PERF) {
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 230;
    const dShadow = 72;
    sunLight.shadow.camera.left = -dShadow;
    sunLight.shadow.camera.right = dShadow;
    sunLight.shadow.camera.top = dShadow;
    sunLight.shadow.camera.bottom = -dShadow;
    sunLight.shadow.bias = -0.0005;
  }
  scene.add(sunLight);
  scene.add(sunLight.target);

  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const rayHit = new THREE.Vector3();
  const ndcMouse = new THREE.Vector2(0, 0);

  const cursorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.95, 20),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
  );
  cursorRing.rotation.x = -Math.PI / 2;
  cursorRing.position.y = 0.16;
  cursorRing.visible = false;
  scene.add(cursorRing);

  // Ambient 3D radiation dust (lighter on phones)
  const dustCount = IS_MOBILE_PERF ? 45 : 140;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 80;
    dustPos[i * 3 + 1] = 0.5 + Math.random() * 14;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 80;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xbef264, size: 0.65, transparent: true, opacity: 0 });
  const radDust = new THREE.Points(dustGeo, dustMat);
  scene.add(radDust);

  let entityGroup = new THREE.Group();
  scene.add(entityGroup);

  const mapProps = generateMapProps();
  const world3D = Models3D.buildWorld(scene, mapProps);

  // ==================== GAME STATE ====================
  let state = 'title'; // title | playing | paused | map | craft | victory | gameover
  applyTouchModeUI();
  let player = null;  // 1P (also holds shared team inventory: wood, scrap, foods, craftedWeapons, weaponLevels)
  let player2 = null; // 2P (Local Co-op or Online Partner)
  let enemies = [];
  let projectiles = [];
  let pickups = [];
  let bushes = [];
  let particles3D = [];
  let swingEffects3D = [];
  let floatingTexts = [];
  let nextEnemyUid = 1;

  // Online sync buffers
  let remoteGuestInput = { mx: 0, my: 0, angle: 0, fire: false, jump: false, dash: false };
  let netSyncTimer = 0;
  let guestEnemyMeshes = new Map();
  let guestProjMeshes = [];
  let guestPickupMeshes = [];
  let guestStateSnapshot = null;

  // Camera
  let camMode = 0;
  let camYaw = 0;
  let camDist = 31;
  let camPitch = 0.74;
  let camShake = 0;
  let rightDragging = false;
  let lastDragX = 0;

  let keys = {};
  let mouseDown = false;
  let gameTime = 0;
  let autoSaveTimer = 0;
  let hudUpdateTimer = 0;
  let minimapUpdateTimer = 0;
  let lastBuffsHtml = '';
  let radSpread = 0.04;
  let geigerTimer = 0;
  let spawnTimer = 0;
  let stats = { kills: 0, eaten: 0, coresDestroyed: 0 };
  let lastZoneName = '';

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    overlayCanvas.width = window.innerWidth;
    overlayCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  function showToast(text, type = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = text;
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.35s';
      setTimeout(() => el.remove(), 360);
    }, 2600);
  }

  function addFloatingText(wx, wy, height3D, text, color = '#ffffff', size = 16) {
    floatingTexts.push({
      x: mapTo3DX(wx),
      y: height3D,
      z: mapTo3DZ(wy),
      text,
      color,
      size,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  // Shared reusable Geometries & Material Cache (prevents WebGL GPU memory leaks & freezes!)
  const particleGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
  const sharedBulletSphereGeo = new THREE.SphereGeometry(0.28, 6, 6);
  const sharedRifleBoxGeo = new THREE.BoxGeometry(1.15, 0.22, 0.22);
  const sharedSniperBoxGeo = new THREE.BoxGeometry(2.6, 0.26, 0.26);
  const sharedEnemyOrbGeo = new THREE.SphereGeometry(0.65, 7, 7);
  const sharedFlameOrbGeo = new THREE.SphereGeometry(0.75, 6, 6);
  const sharedLaserBoxGeo = new THREE.BoxGeometry(3.0, 0.28, 0.28);
  const sharedArrowShaftGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.8, 5);
  sharedArrowShaftGeo.rotateZ(Math.PI / 2);
  const sharedArrowTipGeo = new THREE.ConeGeometry(0.24, 0.75, 5);
  sharedArrowTipGeo.rotateZ(-Math.PI / 2);
  const sharedRocketBodyGeo = new THREE.CylinderGeometry(0.26, 0.26, 1.8, 7);
  sharedRocketBodyGeo.rotateZ(Math.PI / 2);
  const sharedRocketTipGeo = new THREE.ConeGeometry(0.32, 0.85, 7);
  sharedRocketTipGeo.rotateZ(-Math.PI / 2);
  const sharedRocketFlameGeo = new THREE.SphereGeometry(0.34, 6, 6);
  const sharedGuestProjGeo = new THREE.SphereGeometry(0.45, 6, 6);
  const sharedGuestPickupGeo = new THREE.OctahedronGeometry(0.75, 0);

  const basicMatCache = new Map();
  function getBasicMat(hex) {
    let m = basicMatCache.get(hex);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color: hex });
      basicMatCache.set(hex, m);
    }
    return m;
  }

  function disposeEffectMesh(mesh) {
    if (!mesh) return;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material && !Array.from(basicMatCache.values()).includes(mesh.material)) {
      mesh.material.dispose();
    }
  }

  function spawnParticles3D(wx, wy, heightY, hexColor, count = 10, speed = 11) {
    // Cap total active particles to keep 60fps smooth on phones & PC!
    const maxP = IS_MOBILE_PERF ? 36 : 90;
    const reqCount = IS_MOBILE_PERF ? Math.ceil(count * 0.5) : count;
    const allowed = Math.max(0, Math.min(reqCount, maxP - particles3D.length));
    if (allowed <= 0) return;
    const mat = getBasicMat(hexColor);
    const bx = mapTo3DX(wx);
    const bz = mapTo3DZ(wy);
    for (let i = 0; i < allowed; i++) {
      const m = new THREE.Mesh(particleGeo, mat);
      m.position.set(bx, heightY, bz);
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      entityGroup.add(m);
      particles3D.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 3.5 + Math.random() * 7,
        vz: Math.sin(a) * spd,
        life: 0.32 + Math.random() * 0.28,
        maxLife: 0.6,
      });
    }
  }

  function getLocalPlayer() {
    return netRole === 'guest' && player2 ? player2 : player;
  }

  function getAllPlayers() {
    return player2 ? [player, player2] : player ? [player] : [];
  }

  function getAlivePlayers() {
    return getAllPlayers().filter((p) => !p.downed);
  }

  // ==================== SAVE & CONTINUE SYSTEM ====================
  function refreshTitleSaveUI() {
    if (SaveSystem.hasSave()) {
      continueBoxEl.classList.remove('hidden');
      clearSaveBtn.classList.remove('hidden');
      saveSummaryEl.textContent = '💾 저장 기록: ' + SaveSystem.getSummaryText();
    } else {
      continueBoxEl.classList.add('hidden');
      clearSaveBtn.classList.add('hidden');
    }
  }
  refreshTitleSaveUI();

  function serializeActor(p) {
    return {
      x: p.x,
      y: p.y,
      hp: p.hp,
      hunger: p.hunger,
      rad: p.rad,
      hazmat: p.hazmat,
      weaponIdx: p.weaponIdx,
      atkBuff: p.atkBuff,
      spdBuff: p.spdBuff,
      downed: !!p.downed,
    };
  }

  function saveGame(notify = false) {
    if (!player || netRole === 'guest') return false;
    if (state === 'victory' || state === 'gameover' || state === 'title') return false;

    const cityCore = enemies.find((e) => e.id === 'cityCore');
    const labCore = enemies.find((e) => e.id === 'labCore');
    const bossStates = {};
    for (const def of BOSS_DEFS) {
      const b = enemies.find((e) => e.id === def.id);
      bossStates[def.id] = b ? Math.ceil(b.hp) : 0;
    }

    const ok = SaveSystem.save({
      diff: selectedDiff,
      playMode: playMode === 'online' ? 'solo' : playMode,
      gameTime,
      radSpread,
      stats: { ...stats },
      wood: player.wood,
      scrap: player.scrap,
      foods: { ...player.foods },
      craftedWeapons: [...player.craftedWeapons],
      weaponLevels: [...player.weaponLevels],
      p1: serializeActor(player),
      p2: player2 && playMode === 'coop' ? serializeActor(player2) : null,
      cityCoreAlive: !!cityCore,
      cityCoreHp: cityCore ? cityCore.hp : 0,
      labCoreAlive: !!labCore,
      labCoreHp: labCore ? labCore.hp : 0,
      bossStates,
    });
    if (ok) {
      refreshTitleSaveUI();
      if (notify) showToast('💾 진행 상황이 저장되었습니다! 다음에 이어서 플레이할 수 있어요.', 'good');
    }
    return ok;
  }

  // ==================== PLAYER CREATION & INIT ====================
  function createPlayerState(x, y, isP2 = false) {
    const model = isP2
      ? Models3D.createPlayer3D(0xea580c, 0xdc2626, 0xf97316)
      : Models3D.createPlayer3D(0x2563eb, 0x0284c7, 0x38bdf8);
    entityGroup.add(model.root);
    return {
      isP2,
      label: isP2 ? '2P' : '1P',
      x,
      y,
      zHeight: 0,
      vz: 0,
      r: 17,
      angle: -Math.PI / 4,
      hp: 100,
      maxHp: 100,
      hunger: 100,
      maxHunger: 100,
      rad: 0,
      speed: 268,
      weaponIdx: -1,
      craftedWeapons: WEAPONS.map(() => false),
      weaponLevels: WEAPONS.map(() => 1),
      attackCd: 0,
      attackAnim: 0,
      muzzleFlashTimer: 0,
      hazmat: 0,
      bowCharge: 0,
      chargingBow: false,
      dashTimer: 0,
      dashCd: 0,
      dashVx: 0,
      dashVy: 0,
      invuln: 0,
      atkBuff: 0,
      spdBuff: 0,
      downed: false,
      reviveProgress: 0,
      wood: 0,
      scrap: 0,
      foods: { bread: 2, beef: 1, octopus: 1, berry: 3 },
      walkCycle: 0,
      model,
    };
  }

  // 4 Unique 3D Boss Definitions across the expanded 3200x3840 island!
  const BOSS_DEFS = [
    {
      id: 'krakenBoss',
      type: 'bossKraken',
      name: '🦑 거대 방사능 크라켄',
      shortIcon: '🦑',
      x: 960,
      y: 1740,
      r: 40,
      baseHp: 780,
      baseDmg: 16,
      speed: 98,
      hex: 0xa855f7,
      mapColor: '#c084fc',
      summonType: 'octopus',
    },
    {
      id: 'cityBoss',
      type: 'bossOverlord',
      name: '🧟 폐도시 군주 · 데스 로드',
      shortIcon: '🧟',
      x: 1730,
      y: 920,
      r: 40,
      baseHp: 1050,
      baseDmg: 20,
      speed: 118,
      hex: 0x22c55e,
      mapColor: '#4ade80',
      summonType: 'zombie',
    },
    {
      id: 'titanBoss',
      type: 'boss',
      name: '👑 방사능 거신',
      shortIcon: '👑',
      x: 2080,
      y: 2060,
      r: 44,
      baseHp: 1200,
      baseDmg: 22,
      speed: 105,
      hex: 0xa3e635,
      mapColor: '#a855f7',
      summonType: 'slime',
    },
    {
      id: 'mechaBoss',
      type: 'bossMecha',
      name: '🤖 오메가 핵 메카',
      shortIcon: '🤖',
      x: 2280,
      y: 2740,
      r: 46,
      baseHp: 1550,
      baseDmg: 25,
      speed: 112,
      hex: 0xef4444,
      mapColor: '#ef4444',
      summonType: 'guard',
    },
  ];

  function spawnPlayer2(x = null, y = null) {
    if (player2) {
      entityGroup.remove(player2.model.root);
    }
    const sx = x !== null ? x : (player ? player.x + 42 : 710);
    const sy = y !== null ? y : (player ? player.y + 14 : 3265);
    player2 = createPlayerState(sx, sy, true);
    // Sync weapon visibility to first crafted weapon if any
    const firstOwned = player ? player.craftedWeapons.findIndex(Boolean) : -1;
    player2.weaponIdx = firstOwned;
    syncWeaponMeshVisibility(player2);
    p2HudEl.classList.remove('hidden');
  }

  function clearEntities() {
    scene.remove(entityGroup);
    entityGroup = new THREE.Group();
    scene.add(entityGroup);
    player = null;
    player2 = null;
    enemies = [];
    projectiles = [];
    pickups = [];
    bushes = [];
    particles3D = [];
    swingEffects3D = [];
    floatingTexts = [];
    guestEnemyMeshes.clear();
    guestProjMeshes = [];
    guestPickupMeshes = [];
    guestStateSnapshot = null;
    nextEnemyUid = 1;
  }

  function initGame(saveData = null) {
    clearEntities();
    gameTime = 0;
    autoSaveTimer = 0;
    radSpread = 0.04;
    geigerTimer = 0;
    spawnTimer = 0;
    stats = { kills: 0, eaten: 0, coresDestroyed: 0 };
    lastZoneName = ZONES.base.name;
    camYaw = 0;
    camMode = 0;
    camDist = 31;
    camPitch = 0.74;

    if (saveData) {
      selectedDiff = saveData.diff || 'normal';
      playMode = saveData.playMode || 'solo';
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.toggle('active', b.dataset.diff === selectedDiff));
    }

    player = createPlayerState(665, 3255, false);

    // If Guest in online mode, create both P1 & P2 placeholders and wait for Host snapshots!
    if (netRole === 'guest') {
      spawnPlayer2(710, 3265);
      p2HudEl.classList.remove('hidden');
      cursorRing.visible = !touchMode;
      applyTouchModeUI();
      updateHud();
      return;
    }

    // Spawn 2P immediately in Local Co-op
    if (playMode === 'coop') {
      spawnPlayer2(710, 3265);
    } else {
      p2HudEl.classList.add('hidden');
    }

    // Reset harvestable & destructible state on trees & barrels
    for (const o of mapProps.obstacles) {
      o.harvestLeft = o.type === 'tree' || o.type === 'deadTree' ? 2 : o.type === 'barrel' ? 2 : 0;
      o.broken = false;
      o.fallAnim = 0;
      o.regrowTimer = 0;
      o.shakeTimer = 0;
      if (o.mesh) {
        o.mesh.visible = true;
        o.mesh.rotation.set(0, 0, 0);
        o.mesh.scale.setScalar(1);
      }
    }

    // Spawn 2 3D Boss Cores (respecting saved state!)
    const d = DIFFICULTIES[selectedDiff];
    if (!saveData || saveData.cityCoreAlive) {
      const hp = saveData && saveData.cityCoreHp > 0 ? saveData.cityCoreHp : Math.round(340 * d.enemyHp);
      addCoreEnemy('cityCore', '폐도시 방사능 오염원', ZONES.ruinedCity.corePos.x, ZONES.ruinedCity.corePos.y, 38, Math.round(340 * d.enemyHp), Math.round(16 * d.enemyDmg), hp);
    }
    if (!saveData || saveData.labCoreAlive) {
      const hp = saveData && saveData.labCoreHp > 0 ? saveData.labCoreHp : Math.round(450 * d.enemyHp);
      addCoreEnemy('labCore', '핵 실험실 원자로', ZONES.nuclearLab.corePos.x, ZONES.nuclearLab.corePos.y, 42, Math.round(450 * d.enemyHp), Math.round(20 * d.enemyDmg), hp);
    }
    // Spawn ALL 4 Giant 3D Bosses across the expanded island!
    for (const def of BOSS_DEFS) {
      const savedHp = saveData && saveData.bossStates ? saveData.bossStates[def.id] : undefined;
      if (savedHp === 0) continue;
      const maxBossHp = Math.round(def.baseHp * d.enemyHp);
      const curHp = savedHp && savedHp > 0 ? savedHp : maxBossHp;
      addBossFromDef(def, maxBossHp, Math.round(def.baseDmg * d.enemyDmg), curHp);
    }

    // Spawn 3D Berry Bushes (scaled for the bigger island, lighter on phones)
    const bushTarget = IS_MOBILE_PERF ? 18 : 34;
    for (let i = 0; i < bushTarget; i++) {
      const pos = findSpawnPos((x, y, z) => z === '평원 지대' || z === '해안가 / 강가');
      if (pos) {
        const b3d = Models3D.createBerryBush3D();
        b3d.group.position.set(mapTo3DX(pos.x), 0, mapTo3DZ(pos.y));
        entityGroup.add(b3d.group);
        bushes.push({ x: pos.x, y: pos.y, r: 18, hasBerries: true, regrow: 0, model: b3d });
      }
    }

    // Scatter Foods & Materials across the expanded island
    for (let i = 0; i < 9; i++) {
      const p = findSpawnPos((x, y, z) => z === '해안가 / 강가');
      if (p) spawnPickup(p.x, p.y, 'food', 'octopus');
    }
    for (let i = 0; i < 9; i++) {
      const p = findSpawnPos((x, y, z) => z === ZONES.ruinedCity.name || z === '평원 지대');
      if (p) spawnPickup(p.x, p.y, 'food', 'bread');
    }
    for (let i = 0; i < 8; i++) {
      const p = findSpawnPos((x, y, z) => z === '평원 지대');
      if (p) spawnPickup(p.x, p.y, 'food', 'beef');
    }
    for (let i = 0; i < 18; i++) {
      const p = findSpawnPos((x, y, z) => z !== ZONES.base.name);
      if (p) spawnPickup(p.x, p.y, 'scrap', null);
    }
    for (let i = 0; i < 20; i++) {
      const p = findSpawnPos((x, y, z) => z === '평원 지대' || z === '해안가 / 강가');
      if (p) spawnPickup(p.x, p.y, 'wood', null);
    }

    if (!saveData) {
      // Starter materials right outside Safe Base (665, 3255)
      spawnPickup(725, 3195, 'wood', null);
      spawnPickup(768, 3260, 'wood', null);
      spawnPickup(695, 3135, 'wood', null);
      spawnPickup(785, 3185, 'scrap', null);
      spawnPickup(750, 3325, 'scrap', null);
    }

    const hazPos = findSpawnPos((x, y, z) => z === ZONES.radZone.name);
    if (hazPos) spawnPickup(hazPos.x, hazPos.y, 'hazmat', null);

    // Apply Saved Progress if Continuing!
    if (saveData) {
      gameTime = saveData.gameTime || 0;
      radSpread = saveData.radSpread || 0.04;
      stats = saveData.stats || { kills: 0, eaten: 0, coresDestroyed: 0 };
      player.wood = saveData.wood || 0;
      player.scrap = saveData.scrap || 0;
      player.foods = { bread: 0, beef: 0, octopus: 0, berry: 0, ...(saveData.foods || {}) };
      const savedCrafted = saveData.craftedWeapons || [];
      const savedLevels = saveData.weaponLevels || [];
      player.craftedWeapons = WEAPONS.map((_, i) => !!savedCrafted[i]);
      player.weaponLevels = WEAPONS.map((_, i) => savedLevels[i] || 1);
      if (saveData.p1) applyActorSave(player, saveData.p1);
      if (saveData.p2 && player2) applyActorSave(player2, saveData.p2);
    }

    // Spawn 3D Enemies (lighter initial count on phones for smooth 60fps)
    const eMult = IS_MOBILE_PERF ? 0.6 : 1;
    for (let i = 0; i < Math.round(5 * eMult); i++) spawnEnemyType('octopus');
    for (let i = 0; i < Math.round(5 * eMult); i++) spawnEnemyType('boar');
    for (let i = 0; i < Math.round(6 * eMult); i++) spawnEnemyType('slime');
    for (let i = 0; i < Math.round(5 * eMult); i++) spawnEnemyType('zombie');
    for (let i = 0; i < Math.round(3 * eMult); i++) spawnEnemyType('spitter');
    for (let i = 0; i < Math.round(4 * eMult); i++) spawnEnemyType('guard');

    syncWeaponMeshVisibility(player);
    syncPlayerMesh(player);
    if (player2) {
      syncWeaponMeshVisibility(player2);
      syncPlayerMesh(player2);
    }
    updateCamera3D(1.0);
    cursorRing.visible = !touchMode;
    applyTouchModeUI();
    updateHud();

    if (saveData) {
      showToast('▶️ 저장된 지점에서 이어서 플레이합니다!', 'good');
    } else if (playMode === 'coop') {
      showToast('👥 2인 협동 시작! 1P: WASD+마우스 / 2P: 방향키+Enter! 집 앞 재료로 무기를 만드세요!', 'good');
    } else {
      showToast('🪵 집 앞 나무·부품을 주워 B 키(제작대)에서 첫 무기를 만들어 보세요!', 'good');
    }
  }

  function applyActorSave(actor, data) {
    if (data.x !== undefined && data.y !== undefined && isLand(data.x, data.y)) {
      actor.x = data.x;
      actor.y = data.y;
    }
    actor.hp = Math.max(10, data.hp ?? 100);
    actor.hunger = data.hunger ?? 100;
    actor.rad = data.rad ?? 0;
    actor.hazmat = data.hazmat ?? 0;
    actor.weaponIdx = data.weaponIdx ?? -1;
    actor.atkBuff = data.atkBuff ?? 0;
    actor.spdBuff = data.spdBuff ?? 0;
    actor.downed = !!data.downed;
    actor.model.setHazmatVisual(actor.hazmat > 0);
  }

  function addCoreEnemy(id, name, x, y, r, maxHp, dmg, currentHp = null) {
    const mesh = Models3D.createEnemy3D(id);
    mesh.position.set(mapTo3DX(x), 0, mapTo3DZ(y));
    entityGroup.add(mesh);
    enemies.push({
      uid: nextEnemyUid++,
      id,
      type: id,
      name,
      x,
      y,
      r,
      hp: currentHp !== null ? currentHp : maxHp,
      maxHp,
      speed: 0,
      dmg,
      attackTimer: 2.5,
      hitFlash: 0,
      isCore: true,
      mesh,
    });
  }

  function addBossFromDef(def, maxHp, dmg, currentHp = null) {
    const mesh = Models3D.createEnemy3D(def.type);
    mesh.position.set(mapTo3DX(def.x), 0, mapTo3DZ(def.y));
    entityGroup.add(mesh);
    enemies.push({
      uid: nextEnemyUid++,
      id: def.id,
      type: def.type,
      name: def.name,
      shortIcon: def.shortIcon,
      mapColor: def.mapColor,
      summonType: def.summonType,
      x: def.x,
      y: def.y,
      homeX: def.x,
      homeY: def.y,
      r: def.r,
      hp: currentHp !== null ? currentHp : maxHp,
      maxHp,
      speed: def.speed,
      dmg,
      aggro: 580,
      hex: def.hex,
      isBoss: true,
      enraged: currentHp !== null ? currentHp <= maxHp * 0.5 : false,
      skillTimer: 2.3,
      skillCycle: 0,
      chargeTimer: 0,
      chargeVx: 0,
      chargeVy: 0,
      slamAnim: 0,
      hitFlash: 0,
      vx: 0,
      vy: 0,
      facing: 0,
      walkCycle: 0,
      wanderAngle: 0,
      wanderTimer: 2,
      mesh,
    });
  }

  function spawnPickup(x, y, kind, food) {
    const mesh = Models3D.createPickup3D(kind, food);
    mesh.position.set(mapTo3DX(x), 1.15, mapTo3DZ(y));
    entityGroup.add(mesh);
    pickups.push({ x, y, kind, food, r: 15, bob: Math.random() * 6, mesh });
  }

  function findSpawnPos(predicate) {
    for (let tries = 0; tries < 60; tries++) {
      const x = 440 + Math.random() * 2340;
      const y = 340 + Math.random() * 3180;
      if (!isLand(x, y)) continue;
      if (player && Math.hypot(x - player.x, y - player.y) < 340) continue;
      if (Math.hypot(x - ZONES.base.x, y - ZONES.base.y) < ZONES.base.r + 65) continue;
      if (collidesObstacle(x, y, 26)) continue;
      const z = getZoneAt(x, y);
      if (predicate(x, y, z)) return { x, y };
    }
    return null;
  }

  function spawnEnemyType(type) {
    const d = DIFFICULTIES[selectedDiff];
    let pos = null;
    if (type === 'octopus') pos = findSpawnPos((x, y, z) => z === '해안가 / 강가');
    else if (type === 'boar') pos = findSpawnPos((x, y, z) => z === '평원 지대');
    else if (type === 'slime') pos = findSpawnPos((x, y, z) => z === ZONES.radZone.name || z === '평원 지대');
    else if (type === 'zombie') pos = findSpawnPos((x, y, z) => z === ZONES.ruinedCity.name);
    else if (type === 'spitter') pos = findSpawnPos((x, y, z) => z === ZONES.ruinedCity.name || z === ZONES.radZone.name);
    else if (type === 'guard') pos = findSpawnPos((x, y, z) => z === ZONES.nuclearLab.name);
    if (!pos) return;

    const templates = {
      octopus: { name: '돌연변이 문어', r: 18, hp: 58, speed: 92, dmg: 11, aggro: 250, hex: 0xc084fc },
      boar: { name: '야생 멧돼지', r: 19, hp: 70, speed: 122, dmg: 12, aggro: 260, hex: 0x92400e },
      slime: { name: '방사능 슬라임', r: 16, hp: 55, speed: 84, dmg: 10, aggro: 270, hex: 0x84cc16 },
      zombie: { name: '폐허 좀비', r: 17, hp: 85, speed: 118, dmg: 14, aggro: 320, hex: 0x65a30d },
      spitter: { name: '방사능 침뱉기', r: 17, hp: 72, speed: 88, dmg: 13, aggro: 360, hex: 0x22c55e, ranged: true },
      guard: { name: '실험실 경비봇', r: 21, hp: 125, speed: 102, dmg: 17, aggro: 340, hex: 0x94a3b8, ranged: true },
    };
    const t = templates[type];
    const mesh = Models3D.createEnemy3D(type);
    mesh.position.set(mapTo3DX(pos.x), 0, mapTo3DZ(pos.y));
    entityGroup.add(mesh);

    enemies.push({
      uid: nextEnemyUid++,
      type,
      name: t.name,
      x: pos.x,
      y: pos.y,
      homeX: pos.x,
      homeY: pos.y,
      r: t.r,
      hp: Math.round(t.hp * d.enemyHp),
      maxHp: Math.round(t.hp * d.enemyHp),
      speed: t.speed,
      dmg: Math.round(t.dmg * d.enemyDmg),
      aggro: t.aggro,
      hex: t.hex,
      ranged: !!t.ranged,
      attackCd: 0.8 + Math.random() * 0.8,
      hitFlash: 0,
      vx: 0,
      vy: 0,
      facing: Math.random() * Math.PI * 2,
      wanderAngle: Math.random() * Math.PI * 2,
      wanderTimer: 1 + Math.random() * 2,
      mesh,
    });
  }

  function collidesObstacle(x, y, r) {
    for (const o of mapProps.obstacles) {
      if (o.skippedOnMobile || o.broken) continue;
      if (o.w && o.h) {
        const halfW = o.w / 2;
        const halfH = o.h / 2;
        const closestX = Math.max(o.x - halfW, Math.min(x, o.x + halfW));
        const closestY = Math.max(o.y - halfH, Math.min(y, o.y + halfH));
        if (Math.hypot(x - closestX, y - closestY) < r) return true;
      } else {
        if (Math.hypot(x - o.x, y - o.y) < (o.r || 18) + r) return true;
      }
    }
    return false;
  }

  function tryMoveEntity(ent, dx, dy, avoidBase = false) {
    const nx = ent.x + dx;
    const ny = ent.y + dy;
    const okX =
      isLand(nx, ent.y) &&
      !collidesObstacle(nx, ent.y, ent.r) &&
      (!avoidBase || Math.hypot(nx - ZONES.base.x, ent.y - ZONES.base.y) > ZONES.base.r);
    if (okX) ent.x = nx;

    const okY =
      isLand(ent.x, ny) &&
      !collidesObstacle(ent.x, ny, ent.r) &&
      (!avoidBase || Math.hypot(ent.x - ZONES.base.x, ny - ZONES.base.y) > ZONES.base.r);
    if (okY) ent.y = ny;
  }

  function getCoreAlive(id) {
    if (netRole === 'guest' && guestStateSnapshot) {
      return id === 'cityCore' ? guestStateSnapshot.cityAlive : guestStateSnapshot.labAlive;
    }
    return enemies.some((e) => e.id === id && e.hp > 0);
  }

  function getBossesAliveCount() {
    if (netRole === 'guest' && guestStateSnapshot) {
      return guestStateSnapshot.bossesAlive ?? 0;
    }
    return enemies.filter((e) => e.isBoss && e.hp > 0).length;
  }

  function getBossAlive() {
    return getBossesAliveCount() > 0;
  }

  function isInBossTerritory(boss, px, py) {
    if (!boss) return false;
    if (boss.id === 'cityBoss') {
      return inEllipse(px, py, ZONES.ruinedCity.x, ZONES.ruinedCity.y, ZONES.ruinedCity.rx, ZONES.ruinedCity.ry);
    }
    if (boss.id === 'titanBoss') {
      return inEllipse(px, py, ZONES.radZone.x, ZONES.radZone.y, ZONES.radZone.rx, ZONES.radZone.ry);
    }
    if (boss.id === 'mechaBoss') {
      return inEllipse(px, py, ZONES.nuclearLab.x, ZONES.nuclearLab.y, ZONES.nuclearLab.rx, ZONES.nuclearLab.ry);
    }
    // krakenBoss: coastal boss arena around (960, 1740), radius 400
    return Math.hypot(px - boss.homeX, py - boss.homeY) <= 400;
  }

  function tryMoveBossInTerritory(boss, dx, dy) {
    const prevX = boss.x;
    const prevY = boss.y;
    tryMoveEntity(boss, dx, dy, true);
    if (!isInBossTerritory(boss, boss.x, boss.y)) {
      boss.x = prevX;
      boss.y = prevY;
    }
  }

  // ==================== PLAYER ACTIONS & CRAFTING ====================
  function formatRecipe(woodCost, scrapCost) {
    const parts = [];
    if (woodCost > 0) parts.push(`🪵 나무 ${woodCost}`);
    if (scrapCost > 0) parts.push(`⚙️ 부품 ${scrapCost}`);
    return parts.join(' + ');
  }

  function canCraftWeapon(idx) {
    const w = WEAPONS[idx];
    return player && !player.craftedWeapons[idx] && player.wood >= w.woodCost && player.scrap >= w.scrapCost;
  }

  function syncWeaponMeshVisibility(actor) {
    if (!actor || !actor.model) return;
    actor.model.weapons.forEach((w, i) => {
      w.visible = i === actor.weaponIdx;
    });
  }

  function craftWeapon(idx, actorOverride = null) {
    if (netRole === 'guest') {
      OnlineNet.send({ type: 'action', action: 'craftWeapon', idx });
      return true;
    }
    if (!player) return false;
    const actor = actorOverride || player;
    const w = WEAPONS[idx];
    if (player.craftedWeapons[idx]) {
      selectWeaponFor(actor, idx);
      return true;
    }
    if (player.wood < w.woodCost || player.scrap < w.scrapCost) {
      showToast(`🛠️ ${w.name} 제작 재료 부족! 필요: ${formatRecipe(w.woodCost, w.scrapCost)}`, 'warn');
      return false;
    }
    player.wood -= w.woodCost;
    player.scrap -= w.scrapCost;
    player.craftedWeapons[idx] = true;
    SoundFX.craft();
    spawnParticles3D(actor.x, actor.y, 2.5, 0xfacc15, 22, 12);
    addFloatingText(actor.x, actor.y, 5.2, `${w.icon} ${w.name} 제작 완료!`, '#fde047', 18);
    showToast(`🛠️ ${w.icon} ${w.name}을(를) 제작했습니다! (팀원 모두 사용 가능)`, 'good');
    selectWeaponFor(actor, idx, true);
    if (player2 && player2.weaponIdx < 0) {
      selectWeaponFor(player2, idx, true);
    }
    saveGame(false);
    if (state === 'craft') renderCraftModal();
    return true;
  }

  function selectWeaponFor(actor, idx, silent = false) {
    if (!actor || !player) return;
    if (netRole === 'guest' && actor === player2) {
      if (idx >= 0 && !player.craftedWeapons[idx]) {
        if (canCraftWeapon(idx)) OnlineNet.send({ type: 'action', action: 'craftWeapon', idx });
        else if (!silent) showToast(`🔒 ${WEAPONS[idx].name} 미제작! B 키(제작대)에서 제작하세요.`, 'warn');
        return;
      }
      OnlineNet.send({ type: 'action', action: 'selectWeapon', idx });
      actor.weaponIdx = idx;
      syncWeaponMeshVisibility(actor);
      updateHud();
      return;
    }

    if (idx >= 0 && !player.craftedWeapons[idx]) {
      if (canCraftWeapon(idx)) {
        craftWeapon(idx, actor);
      } else if (!silent) {
        const w = WEAPONS[idx];
        showToast(`🔒 ${w.name} 미제작! B 키(제작대)에서 ${formatRecipe(w.woodCost, w.scrapCost)}로 제작하세요.`, 'warn');
      }
      return;
    }
    actor.weaponIdx = idx;
    actor.chargingBow = false;
    actor.bowCharge = 0;
    syncWeaponMeshVisibility(actor);
    updateHud();
  }

  function selectWeapon(idx, silent = false) {
    selectWeaponFor(getLocalPlayer(), idx, silent);
  }

  function eatFoodFor(actor, key) {
    if (!actor || !player || state !== 'playing' || actor.downed) return;
    if (netRole === 'guest') {
      OnlineNet.send({ type: 'action', action: 'eatFood', key });
      return;
    }
    if ((player.foods[key] || 0) <= 0) {
      if (!actor.isP2) showToast(`${FOODS[key].icon} ${FOODS[key].name}이(가) 없습니다!`, 'warn');
      return;
    }
    const f = FOODS[key];
    player.foods[key]--;
    actor.hp = Math.min(actor.maxHp, actor.hp + f.hp);
    actor.hunger = Math.min(actor.maxHunger, actor.hunger + f.hunger);
    if (f.rad) actor.rad = Math.max(0, actor.rad + f.rad);
    if (f.atkBuff) actor.atkBuff = Math.max(actor.atkBuff, f.atkBuff);
    if (f.spdBuff) actor.spdBuff = Math.max(actor.spdBuff, f.spdBuff);
    stats.eaten++;
    SoundFX.eat();
    spawnParticles3D(actor.x, actor.y, 2.2, 0x4ade80, 12, 8);
    addFloatingText(actor.x, actor.y, 4.4, `${actor.label} ${f.icon} 냠냠!`, '#86efac', 16);
    if (!actor.isP2) showToast(f.msg, 'good');
    updateHud();
  }

  function eatFood(key) {
    eatFoodFor(getLocalPlayer(), key);
  }

  function smartEatForP2() {
    if (!player2 || !player || player2.downed) return;
    if (player2.rad > 28 && player.foods.octopus > 0) return eatFoodFor(player2, 'octopus');
    if (player2.hp < 70 && player.foods.beef > 0) return eatFoodFor(player2, 'beef');
    if (player.foods.bread > 0) return eatFoodFor(player2, 'bread');
    if (player.foods.berry > 0) return eatFoodFor(player2, 'berry');
    if (player.foods.beef > 0) return eatFoodFor(player2, 'beef');
    if (player.foods.octopus > 0) return eatFoodFor(player2, 'octopus');
    showToast('🧡 2P: 먹을 수 있는 음식이 없습니다!', 'warn');
  }

  function upgradeCurrentWeapon() {
    const local = getLocalPlayer();
    if (!local || (state !== 'playing' && state !== 'craft')) return;
    const idx = local.weaponIdx;
    if (idx < 0 || !player.craftedWeapons[idx]) {
      showToast('🛠️ 먼저 B 키(제작대)에서 무기를 제작해 주세요!', 'warn');
      return;
    }
    upgradeWeaponByIndex(idx);
  }

  function upgradeWeaponByIndex(idx) {
    if (netRole === 'guest') {
      OnlineNet.send({ type: 'action', action: 'upgradeWeapon', idx });
      return;
    }
    if (!player || !player.craftedWeapons[idx]) return;
    const lvl = player.weaponLevels[idx];
    if (lvl >= 5) {
      showToast('✨ 이미 최대 레벨(Lv.5) 무기입니다!', 'good');
      return;
    }
    const cost = lvl * 3;
    if (player.scrap < cost) {
      showToast(`⚙️ 부품이 ${cost}개 필요합니다! (현재 ${player.scrap}개)`, 'warn');
      return;
    }
    player.scrap -= cost;
    player.weaponLevels[idx]++;
    SoundFX.upgrade();
    spawnParticles3D(player.x, player.y, 2.6, 0xfacc15, 22, 12);
    addFloatingText(player.x, player.y, 5.0, `${WEAPONS[idx].name} Lv.${player.weaponLevels[idx]}!`, '#fde047', 18);
    showToast(`⚒️ ${WEAPONS[idx].name}이(가) Lv.${player.weaponLevels[idx]}(으)로 강화되었습니다!`, 'good');
    saveGame(false);
    updateHud();
    if (state === 'craft') renderCraftModal();
  }

  function equipHazmatForAll(msg = '🦺 방호복을 착용했습니다! 방사능 80% 차단 & 방어력 증가!') {
    if (!player) return;
    for (const p of getAllPlayers()) {
      p.hazmat = 100;
      p.model.setHazmatVisual(true);
      spawnParticles3D(p.x, p.y, 2.5, 0xfacc15, 18, 10);
      addFloatingText(p.x, p.y, 5.0, '🦺 방호복 100%!', '#fde047', 17);
    }
    SoundFX.equipSuit();
    showToast(msg, 'good');
    saveGame(false);
    updateHud();
    if (state === 'craft') renderCraftModal();
  }

  function craftOrRepairHazmat() {
    if (!player || (state !== 'playing' && state !== 'craft')) return;
    if (netRole === 'guest') {
      OnlineNet.send({ type: 'action', action: 'hazmat' });
      return;
    }
    const cost = 4;
    const needRepair = getAllPlayers().some((p) => p.hazmat < 99);
    if (!needRepair) {
      showToast('🦺 방호복 내구도가 이미 100%입니다!', 'good');
      return;
    }
    if (player.scrap < cost) {
      showToast(`⚙️ 방호복 제작/수리에 부품 ${cost}개가 필요합니다! (현재 ${player.scrap}개)`, 'warn');
      return;
    }
    player.scrap -= cost;
    const wasWearing = player.hazmat > 0;
    equipHazmatForAll(wasWearing ? '🦺 방호복을 100%로 수리했습니다!' : '🦺 부품으로 방호복을 제작해 착용했습니다!');
  }

  function hitDestructibleProp(o, fromX, fromY, hitPower = 1, bonusYield = 1) {
    if (!o || o.skippedOnMobile || o.broken || o.harvestLeft <= 0) return;
    o.harvestLeft -= hitPower;
    o.shakeTimer = 0.22;
    const isWood = o.type === 'tree' || o.type === 'deadTree';
    SoundFX.chop();
    spawnParticles3D(o.x, o.y, 2.2, isWood ? 0x92400e : 0x38bdf8, 8, 9);

    if (o.harvestLeft <= 0) {
      // Tree / Barrel SHATTERS & FALLS DOWN!
      o.broken = true;
      o.fallAnim = 0.35;
      o.regrowTimer = 45;
      SoundFX.hit();
      spawnParticles3D(o.x, o.y, 2.8, isWood ? 0x92400e : 0x38bdf8, 14, 13);
      if (o.type === 'tree') spawnParticles3D(o.x, o.y, 4.2, 0x22c55e, 14, 14);

      const towardPlayer = Math.atan2(fromY - o.y, fromX - o.x);
      if (isWood) {
        const dropCount = 2 * bonusYield;
        for (let k = 0; k < dropCount; k++) {
          const spread = (k - (dropCount - 1) / 2) * 0.55 + (Math.random() - 0.5) * 0.2;
          const px = o.x + Math.cos(towardPlayer + spread) * (24 + Math.random() * 14);
          const py = o.y + Math.sin(towardPlayer + spread) * (24 + Math.random() * 14);
          spawnPickup(px, py, 'wood', null);
        }
        addFloatingText(o.x, o.y, 4.6, `💥 나무 파괴! 🪵×${dropCount}`, '#fbbf24', 16);
      } else {
        const dropCount = bonusYield;
        for (let k = 0; k < dropCount; k++) {
          const spread = (k - (dropCount - 1) / 2) * 0.5;
          spawnPickup(o.x + Math.cos(towardPlayer + spread) * 24, o.y + Math.sin(towardPlayer + spread) * 24, 'scrap', null);
        }
        addFloatingText(o.x, o.y, 3.8, `💥 드럼통 파괴! ⚙️×${dropCount}`, '#38bdf8', 15);
      }
      updateHud();
    } else {
      addFloatingText(o.x, o.y, 4.2, '🪓 딱!', '#fde68a', 14);
    }
  }

  function tryHarvestProps(actor, range, bonusYield = 1) {
    for (const o of mapProps.obstacles) {
      if (o.skippedOnMobile || o.broken) continue;
      if (o.type !== 'tree' && o.type !== 'deadTree' && o.type !== 'barrel') continue;
      if (o.harvestLeft <= 0) continue;
      const dist = Math.hypot(o.x - actor.x, o.y - actor.y);
      if (dist <= range + (o.r || 20) + 14) {
        const a = Math.atan2(o.y - actor.y, o.x - actor.x);
        let diff = a - actor.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= 1.35 || bonusYield > 1) {
          // Battle Axe / Thunder Hammer breaks trees in 1 hit; fists/sword/spear in 2 hits!
          hitDestructibleProp(o, actor.x, actor.y, bonusYield > 1 ? 2 : 1, bonusYield);
        }
      }
    }
  }

  function performAttackFor(actor, bowPower = 0) {
    if (!actor || actor.attackCd > 0 || actor.downed) return;

    // Bare fists
    if (actor.weaponIdx < 0) {
      actor.attackCd = 0.3;
      actor.attackAnim = 0.2;
      SoundFX.sword();
      const fistDmg = Math.round(14 * (actor.atkBuff > 0 ? 1.35 : 1.0));
      const punchMesh = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 4.2, 14, 1, -0.75, 1.5),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
      );
      punchMesh.rotation.x = -Math.PI / 2;
      punchMesh.position.set(mapTo3DX(actor.x), 2.0 + actor.zHeight, mapTo3DZ(actor.y));
      punchMesh.rotation.y = -actor.angle;
      entityGroup.add(punchMesh);
      swingEffects3D.push({ mesh: punchMesh, life: 0.14, maxLife: 0.14 });

      tryHarvestProps(actor, 58);
      for (const e of enemies) {
        const dist = Math.hypot(e.x - actor.x, e.y - actor.y);
        if (dist <= 58 + e.r) {
          const a = Math.atan2(e.y - actor.y, e.x - actor.x);
          let diff = a - actor.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) <= 1.08) {
            damageEnemy(e, fistDmg, Math.cos(a) * 140, Math.sin(a) * 140);
          }
        }
      }
      return;
    }

    const w = WEAPONS[actor.weaponIdx];
    const lvl = player.weaponLevels[actor.weaponIdx];
    const atkMult = actor.atkBuff > 0 ? 1.35 : 1.0;
    const dmg = Math.round((w.baseDmg + (lvl - 1) * w.dmgPerLvl) * atkMult);
    actor.attackCd = w.cooldown;
    actor.attackAnim = 0.22;

    if (w.id === 'sword') {
      SoundFX.sword();
      tryHarvestProps(actor, w.range);
      const slashGeo = new THREE.RingGeometry(w.range * SCALE_3D * 0.45, w.range * SCALE_3D * 0.98, 18, 1, -0.95, 1.9);
      slashGeo.rotateX(-Math.PI / 2);
      const slashMesh = new THREE.Mesh(
        slashGeo,
        new THREE.MeshBasicMaterial({ color: actor.isP2 ? 0xfed7aa : 0xe0f2fe, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      );
      slashMesh.position.set(mapTo3DX(actor.x), 2.1 + actor.zHeight, mapTo3DZ(actor.y));
      slashMesh.rotation.y = -actor.angle;
      entityGroup.add(slashMesh);
      swingEffects3D.push({ mesh: slashMesh, life: 0.17, maxLife: 0.17 });

      for (const e of enemies) {
        const dist = Math.hypot(e.x - actor.x, e.y - actor.y);
        if (dist <= w.range + e.r) {
          const a = Math.atan2(e.y - actor.y, e.x - actor.x);
          let diff = a - actor.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) <= 1.08) {
            damageEnemy(e, dmg, Math.cos(a) * 210, Math.sin(a) * 210);
          }
        }
      }
    } else if (w.id === 'spear') {
      SoundFX.spear();
      tryHarvestProps(actor, w.range);
      const len3D = w.range * SCALE_3D;
      const coneGeo = new THREE.ConeGeometry(1.15, len3D, 8);
      coneGeo.rotateZ(-Math.PI / 2);
      const coneMesh = new THREE.Mesh(
        coneGeo,
        new THREE.MeshBasicMaterial({ color: actor.isP2 ? 0xfdba74 : 0x7dd3fc, transparent: true, opacity: 0.78 })
      );
      const midX = actor.x + Math.cos(actor.angle) * (w.range * 0.52);
      const midY = actor.y + Math.sin(actor.angle) * (w.range * 0.52);
      coneMesh.position.set(mapTo3DX(midX), 2.0 + actor.zHeight, mapTo3DZ(midY));
      coneMesh.rotation.y = -actor.angle;
      entityGroup.add(coneMesh);
      swingEffects3D.push({ mesh: coneMesh, life: 0.19, maxLife: 0.19 });

      const ex = actor.x + Math.cos(actor.angle) * w.range;
      const ey = actor.y + Math.sin(actor.angle) * w.range;
      for (const e of enemies) {
        const res = distToSegment(e.x, e.y, actor.x, actor.y, ex, ey);
        if (res.dist <= e.r + 20) {
          damageEnemy(e, dmg, Math.cos(actor.angle) * 165, Math.sin(actor.angle) * 165);
        }
      }
    } else if (w.id === 'bow') {
      const charged = bowPower >= 0.76;
      SoundFX.bow(charged);
      const speed = charged ? 710 : 530;
      const finalDmg = Math.round(dmg * (charged ? 1.85 : 1.0));

      const arrowGrp = new THREE.Group();
      const shaft = new THREE.Mesh(sharedArrowShaftGeo, getBasicMat(charged ? 0xfde047 : 0xf8fafc));
      const tip = new THREE.Mesh(sharedArrowTipGeo, getBasicMat(charged ? 0xfacc15 : 0x38bdf8));
      tip.position.x = 1.65;
      arrowGrp.add(shaft, tip);

      const sx = actor.x + Math.cos(actor.angle) * 18;
      const sy = actor.y + Math.sin(actor.angle) * 18;
      arrowGrp.position.set(mapTo3DX(sx), 2.15 + actor.zHeight, mapTo3DZ(sy));
      arrowGrp.rotation.y = -actor.angle;
      entityGroup.add(arrowGrp);

      projectiles.push({
        friendly: true,
        kind: 'arrow',
        x: sx,
        y: sy,
        vx: Math.cos(actor.angle) * speed,
        vy: Math.sin(actor.angle) * speed,
        r: charged ? 8 : 6,
        dmg: finalDmg,
        pierce: charged ? 2 : 0,
        hitSet: new Set(),
        charged,
        life: 1.05,
        mesh: arrowGrp,
      });
    } else if (w.id === 'shotgun') {
      SoundFX.gun();
      actor.muzzleFlashTimer = 0.08;
      camShake = Math.max(camShake, 0.34);

      const pellets = lvl >= 5 ? 5 : lvl >= 3 ? 4 : 3;
      const spread = 0.25;
      const sx = actor.x + Math.cos(actor.angle) * 24;
      const sy = actor.y + Math.sin(actor.angle) * 24;
      spawnParticles3D(sx, sy, 2.2 + actor.zHeight, 0xfef08a, 6, 9);

      for (let i = 0; i < pellets; i++) {
        const offset = pellets === 1 ? 0 : (i / (pellets - 1) - 0.5) * spread;
        const a = actor.angle + offset;
        const speed = 780;
        const bulletMesh = new THREE.Mesh(sharedBulletSphereGeo, getBasicMat(0xfde047));
        bulletMesh.scale.set(1.8, 0.9, 0.9);
        bulletMesh.position.set(mapTo3DX(sx), 2.15 + actor.zHeight, mapTo3DZ(sy));
        bulletMesh.rotation.y = -a;
        entityGroup.add(bulletMesh);

        projectiles.push({
          friendly: true,
          kind: 'bullet',
          x: sx,
          y: sy,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          r: 6,
          dmg,
          pierce: 0,
          hitSet: new Set(),
          life: 0.5,
          mesh: bulletMesh,
        });
      }
    } else if (w.id === 'rifle') {
      SoundFX.rifle();
      actor.muzzleFlashTimer = 0.05;
      camShake = Math.max(camShake, 0.14);

      const a = actor.angle + (Math.random() - 0.5) * 0.11;
      const sx = actor.x + Math.cos(actor.angle) * 25;
      const sy = actor.y + Math.sin(actor.angle) * 25;
      const speed = 940;

      const bulletMesh = new THREE.Mesh(sharedRifleBoxGeo, getBasicMat(0xfef08a));
      bulletMesh.position.set(mapTo3DX(sx), 2.15 + actor.zHeight, mapTo3DZ(sy));
      bulletMesh.rotation.y = -a;
      entityGroup.add(bulletMesh);

      projectiles.push({
        friendly: true,
        kind: 'bullet',
        x: sx,
        y: sy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: 5,
        dmg,
        pierce: lvl >= 4 ? 1 : 0,
        hitSet: new Set(),
        life: 0.62,
        mesh: bulletMesh,
      });
    } else if (w.id === 'sniper') {
      SoundFX.sniper();
      actor.muzzleFlashTimer = 0.1;
      camShake = Math.max(camShake, 0.48);

      const a = actor.angle;
      const sx = actor.x + Math.cos(a) * 32;
      const sy = actor.y + Math.sin(a) * 32;
      const speed = 1480;

      const beamLen3D = 62;
      const beamGeo = new THREE.CylinderGeometry(0.14, 0.14, beamLen3D, 6);
      beamGeo.rotateZ(Math.PI / 2);
      const beamMesh = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
      );
      const midX = sx + Math.cos(a) * (beamLen3D * 5);
      const midY = sy + Math.sin(a) * (beamLen3D * 5);
      beamMesh.position.set(mapTo3DX(midX), 2.2 + actor.zHeight, mapTo3DZ(midY));
      beamMesh.rotation.y = -a;
      entityGroup.add(beamMesh);
      swingEffects3D.push({ mesh: beamMesh, life: 0.22, maxLife: 0.22 });

      const bulletMesh = new THREE.Mesh(sharedSniperBoxGeo, getBasicMat(0x7dd3fc));
      bulletMesh.position.set(mapTo3DX(sx), 2.2 + actor.zHeight, mapTo3DZ(sy));
      bulletMesh.rotation.y = -a;
      entityGroup.add(bulletMesh);

      projectiles.push({
        friendly: true,
        kind: 'sniper',
        x: sx,
        y: sy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: 8,
        dmg,
        pierce: 2 + Math.floor(lvl / 2),
        hitSet: new Set(),
        life: 0.72,
        mesh: bulletMesh,
      });
    } else if (w.id === 'bazooka') {
      SoundFX.bazooka();
      actor.muzzleFlashTimer = 0.12;
      camShake = Math.max(camShake, 0.55);

      const a = actor.angle;
      const sx = actor.x + Math.cos(a) * 28;
      const sy = actor.y + Math.sin(a) * 28;
      const speed = 460;

      const rocketGrp = new THREE.Group();
      const rBody = new THREE.Mesh(sharedRocketBodyGeo, Models3D.mats.darkSteel);
      const rTip = new THREE.Mesh(sharedRocketTipGeo, getBasicMat(0xef4444));
      rTip.position.x = 1.25;
      const rFlame = new THREE.Mesh(sharedRocketFlameGeo, getBasicMat(0xf97316));
      rFlame.position.x = -1.1;
      rocketGrp.add(rBody, rTip, rFlame);
      rocketGrp.position.set(mapTo3DX(sx), 2.3 + actor.zHeight, mapTo3DZ(sy));
      rocketGrp.rotation.y = -a;
      entityGroup.add(rocketGrp);

      projectiles.push({
        friendly: true,
        kind: 'rocket',
        isRocket: true,
        blastRadius: 125 + lvl * 12,
        x: sx,
        y: sy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: 10,
        dmg,
        pierce: 0,
        hitSet: new Set(),
        life: 1.15,
        mesh: rocketGrp,
      });
    } else if (w.id === 'axe') {
      // Battle Axe: 360° Whirlwind Slash + 2x Wood/Scrap Harvesting!
      SoundFX.sword();
      tryHarvestProps(actor, w.range, 2);
      camShake = Math.max(camShake, 0.35);

      const spinGeo = new THREE.RingGeometry(w.range * SCALE_3D * 0.4, w.range * SCALE_3D, 24);
      spinGeo.rotateX(-Math.PI / 2);
      const spinMesh = new THREE.Mesh(
        spinGeo,
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      );
      spinMesh.position.set(mapTo3DX(actor.x), 2.0 + actor.zHeight, mapTo3DZ(actor.y));
      entityGroup.add(spinMesh);
      swingEffects3D.push({ mesh: spinMesh, life: 0.22, maxLife: 0.22, expand: 1.15 });

      const snap = [...enemies];
      for (const e of snap) {
        const dist = Math.hypot(e.x - actor.x, e.y - actor.y);
        if (dist <= w.range + e.r) {
          const a = Math.atan2(e.y - actor.y, e.x - actor.x);
          damageEnemy(e, dmg, Math.cos(a) * 280, Math.sin(a) * 280);
        }
      }
    } else if (w.id === 'flamethrower') {
      // Flamethrower: Continuous 3D Piercing Fireball Stream!
      SoundFX.flame();
      actor.muzzleFlashTimer = 0.08;

      const a = actor.angle + (Math.random() - 0.5) * 0.28;
      const sx = actor.x + Math.cos(actor.angle) * 26;
      const sy = actor.y + Math.sin(actor.angle) * 26;
      const speed = 360 + Math.random() * 80;
      const colorHex = Math.random() < 0.5 ? 0xf97316 : 0xfacc15;

      const flameMesh = new THREE.Mesh(sharedFlameOrbGeo, getBasicMat(colorHex));
      flameMesh.position.set(mapTo3DX(sx), 2.1 + actor.zHeight, mapTo3DZ(sy));
      entityGroup.add(flameMesh);

      projectiles.push({
        friendly: true,
        kind: 'flame',
        x: sx,
        y: sy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: 14,
        dmg,
        pierce: 4,
        hitSet: new Set(),
        life: 0.55,
        mesh: flameMesh,
      });
    } else if (w.id === 'laser') {
      // Plasma Laser Rifle: Ultra-fast Neon Cyan Piercing Beam!
      SoundFX.laser();
      actor.muzzleFlashTimer = 0.07;
      camShake = Math.max(camShake, 0.2);

      const a = actor.angle;
      const sx = actor.x + Math.cos(a) * 28;
      const sy = actor.y + Math.sin(a) * 28;
      const speed = 1320;

      const beamLen3D = 42;
      const beamGeo = new THREE.CylinderGeometry(0.16, 0.16, beamLen3D, 6);
      beamGeo.rotateZ(Math.PI / 2);
      const beamMesh = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.82 })
      );
      const midX = sx + Math.cos(a) * (beamLen3D * 5);
      const midY = sy + Math.sin(a) * (beamLen3D * 5);
      beamMesh.position.set(mapTo3DX(midX), 2.15 + actor.zHeight, mapTo3DZ(midY));
      beamMesh.rotation.y = -a;
      entityGroup.add(beamMesh);
      swingEffects3D.push({ mesh: beamMesh, life: 0.14, maxLife: 0.14 });

      const boltMesh = new THREE.Mesh(sharedLaserBoxGeo, getBasicMat(0x7dd3fc));
      boltMesh.position.set(mapTo3DX(sx), 2.15 + actor.zHeight, mapTo3DZ(sy));
      boltMesh.rotation.y = -a;
      entityGroup.add(boltMesh);

      projectiles.push({
        friendly: true,
        kind: 'laser',
        x: sx,
        y: sy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: 8,
        dmg,
        pierce: 2 + Math.floor(lvl / 2),
        hitSet: new Set(),
        life: 0.58,
        mesh: boltMesh,
      });
    } else if (w.id === 'hammer') {
      // Thunder Hammer: Ground Smash + 3D Lightning Bolt Pillar + Electric Shockwave AOE!
      SoundFX.thunder();
      tryHarvestProps(actor, w.range, 2);
      camShake = Math.max(camShake, 1.0);

      const impactX = actor.x + Math.cos(actor.angle) * 58;
      const impactY = actor.y + Math.sin(actor.angle) * 58;
      const r3D = w.range * SCALE_3D;

      const boltGeo = new THREE.CylinderGeometry(0.55, 0.9, 18, 6);
      const boltMesh = new THREE.Mesh(
        boltGeo,
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.9 })
      );
      boltMesh.position.set(mapTo3DX(impactX), 9.0, mapTo3DZ(impactY));
      entityGroup.add(boltMesh);
      swingEffects3D.push({ mesh: boltMesh, life: 0.24, maxLife: 0.24 });

      const shockGeo = new THREE.RingGeometry(r3D * 0.55, r3D, 24);
      shockGeo.rotateX(-Math.PI / 2);
      const shockMesh = new THREE.Mesh(
        shockGeo,
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
      );
      shockMesh.position.set(mapTo3DX(impactX), 0.35, mapTo3DZ(impactY));
      entityGroup.add(shockMesh);
      swingEffects3D.push({ mesh: shockMesh, life: 0.3, maxLife: 0.3, expand: 1.3 });

      spawnParticles3D(impactX, impactY, 2.5, 0x38bdf8, 16, 16);
      spawnParticles3D(impactX, impactY, 3.0, 0xfef08a, 10, 14);

      const snap = [...enemies];
      for (const e of snap) {
        const dist = Math.hypot(e.x - impactX, e.y - impactY);
        if (dist <= w.range + e.r) {
          const a = Math.atan2(e.y - impactY, e.x - impactX);
          damageEnemy(e, dmg, Math.cos(a) * 320, Math.sin(a) * 320);
        }
      }
    } else if (w.id === 'minigun') {
      // Rotating 6-Barrel Minigun: Insane Rapid Bullet Storm!
      SoundFX.minigun();
      actor.muzzleFlashTimer = 0.05;
      camShake = Math.max(camShake, 0.12);
      if (actor.model && actor.model.minigunBarrel) {
        actor.model.minigunBarrel.rotation.z += 0.85;
      }

      const a = actor.angle + (Math.random() - 0.5) * 0.16;
      const sx = actor.x + Math.cos(actor.angle) * 28;
      const sy = actor.y + Math.sin(actor.angle) * 28;
      const speed = 1020;

      const bulletMesh = new THREE.Mesh(sharedRifleBoxGeo, getBasicMat(0xfacc15));
      bulletMesh.position.set(mapTo3DX(sx), 2.1 + actor.zHeight, mapTo3DZ(sy));
      bulletMesh.rotation.y = -a;
      entityGroup.add(bulletMesh);

      projectiles.push({
        friendly: true,
        kind: 'bullet',
        x: sx,
        y: sy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        r: 5,
        dmg,
        pierce: lvl >= 4 ? 1 : 0,
        hitSet: new Set(),
        life: 0.56,
        mesh: bulletMesh,
      });
    }
  }

  function explodeRocket(x, y, dmg, radius) {
    SoundFX.explosion();
    camShake = Math.max(camShake, 1.35);
    spawnParticles3D(x, y, 2.5, 0xf97316, 26, 20);
    spawnParticles3D(x, y, 3.0, 0xfef08a, 18, 16);

    const r3D = radius * SCALE_3D;
    const sphereMesh = new THREE.Mesh(
      new THREE.SphereGeometry(r3D * 0.55, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.72 })
    );
    sphereMesh.position.set(mapTo3DX(x), 2.0, mapTo3DZ(y));
    entityGroup.add(sphereMesh);
    swingEffects3D.push({ mesh: sphereMesh, life: 0.28, maxLife: 0.28, expand: 1.6 });

    const ringGeo = new THREE.RingGeometry(r3D * 0.65, r3D, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    ringMesh.position.set(mapTo3DX(x), 0.35, mapTo3DZ(y));
    entityGroup.add(ringMesh);
    swingEffects3D.push({ mesh: ringMesh, life: 0.32, maxLife: 0.32, expand: 1.35 });

    const snapshot = [...enemies];
    for (const e of snapshot) {
      const dist = Math.hypot(e.x - x, e.y - y);
      if (dist <= radius + e.r) {
        const falloff = Math.max(0.55, 1 - (dist / (radius + e.r)) * 0.45);
        const a = Math.atan2(e.y - y, e.x - x);
        damageEnemy(e, Math.round(dmg * falloff), Math.cos(a) * 280, Math.sin(a) * 280);
      }
    }

    // Rockets also blast apart nearby trees & barrels!
    for (const o of mapProps.obstacles) {
      if ((o.type === 'tree' || o.type === 'deadTree' || o.type === 'barrel') && !o.broken && !o.skippedOnMobile) {
        if (Math.hypot(o.x - x, o.y - y) <= radius) {
          hitDestructibleProp(o, x, y, 2, 1);
        }
      }
    }
  }

  function damageEnemy(e, dmg, kx, ky) {
    if (e.hp <= 0) return;
    e.hp -= dmg;
    e.hitFlash = 0.14;
    if (!e.isCore && !e.isBoss) {
      e.vx += kx;
      e.vy += ky;
    } else if (e.isBoss) {
      e.vx += kx * 0.18;
      e.vy += ky * 0.18;
    }
    SoundFX.hit();
    camShake = Math.max(camShake, e.isCore || e.isBoss ? 0.65 : 0.35);
    addFloatingText(e.x, e.y, e.isBoss ? 11.8 : e.isCore ? 11.5 : 4.2, `-${dmg}`, '#fef08a', e.isBoss ? 19 : 17);
    spawnParticles3D(e.x, e.y, e.isBoss ? 5.5 : e.isCore ? 5.5 : 2.0, e.isCore || e.isBoss ? 0xa3e635 : 0xf87171, 8, 10);

    // Boss Phase 2 Enrage at 50% HP!
    if (e.isBoss && !e.enraged && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.enraged = true;
      SoundFX.bossRoar();
      camShake = 1.6;
      if (e.mesh && e.mesh.userData.light) e.mesh.userData.light.color.setHex(0xef4444);
      spawnParticles3D(e.x, e.y, 6.0, 0xef4444, 30, 18);
      showToast(`🔥 보스 「${e.name}」이(가) 광폭화(2페이즈) 했습니다!! 부하 몬스터를 소환합니다!`, 'warn');
      spawnEnemyType(e.summonType || 'slime');
      spawnEnemyType(e.summonType || 'slime');
    }

    if (e.hp <= 0) onEnemyKilled(e);
  }

  function onEnemyKilled(e) {
    stats.kills++;
    entityGroup.remove(e.mesh);
    if (e.isBoss) {
      SoundFX.coreDestroy();
      SoundFX.bossRoar();
      camShake = 2.0;
      spawnParticles3D(e.x, e.y, 5.5, 0xfacc15, 42, 24);
      spawnParticles3D(e.x, e.y, 6.5, e.hex || 0xa3e635, 36, 22);
      showToast(`🏆 보스 「${e.name}」을(를) 격파했습니다!! 엄청난 보상이 떨어집니다!`, 'good');

      const scrapDrops = e.id === 'mechaBoss' ? 8 : 6;
      for (let i = 0; i < scrapDrops; i++) {
        const a = (Math.PI * 2 * i) / scrapDrops;
        spawnPickup(e.x + Math.cos(a) * 48, e.y + Math.sin(a) * 48, 'scrap', null);
      }
      if (e.id === 'krakenBoss') {
        spawnPickup(e.x + 28, e.y, 'food', 'octopus');
        spawnPickup(e.x - 28, e.y, 'food', 'octopus');
        spawnPickup(e.x, e.y + 28, 'food', 'octopus');
      } else if (e.id === 'cityBoss') {
        spawnPickup(e.x + 28, e.y, 'food', 'bread');
        spawnPickup(e.x - 28, e.y, 'food', 'bread');
        spawnPickup(e.x, e.y + 28, 'food', 'beef');
      } else if (e.id === 'mechaBoss') {
        spawnPickup(e.x + 28, e.y, 'food', 'beef');
        spawnPickup(e.x - 28, e.y, 'food', 'beef');
        spawnPickup(e.x, e.y + 30, 'hazmat', null);
      } else {
        spawnPickup(e.x + 30, e.y, 'food', 'beef');
        spawnPickup(e.x - 30, e.y, 'food', 'octopus');
      }

      enemies = enemies.filter((en) => en.hp > 0);
      if (!getCoreAlive('cityCore') && !getCoreAlive('labCore') && !getBossAlive()) {
        triggerEnd(true);
      } else {
        saveGame(false);
      }
      return;
    }
    if (e.isCore) {
      stats.coresDestroyed++;
      SoundFX.coreDestroy();
      camShake = 1.6;
      spawnParticles3D(e.x, e.y, 5.0, 0xa3e635, 42, 22);
      spawnParticles3D(e.x, e.y, 6.0, 0xfacc15, 28, 18);
      showToast(`💥 ${e.name}을(를) 파괴했습니다! 방사능 확산이 약해집니다!`, 'good');

      for (let i = 0; i < 4; i++) {
        const a = (Math.PI * 2 * i) / 4;
        spawnPickup(e.x + Math.cos(a) * 38, e.y + Math.sin(a) * 38, 'scrap', null);
      }
      spawnPickup(e.x + 28, e.y - 28, 'food', 'beef');
      spawnPickup(e.x - 28, e.y + 28, 'food', 'octopus');

      enemies = enemies.filter((en) => en.hp > 0);
      if (!getCoreAlive('cityCore') && !getCoreAlive('labCore') && !getBossAlive()) {
        triggerEnd(true);
      } else {
        saveGame(false);
      }
      return;
    } else {
      spawnParticles3D(e.x, e.y, 2.0, e.hex || 0xa3e635, 14, 12);
      const r = Math.random();
      if (e.type === 'octopus') {
        spawnPickup(e.x, e.y, 'food', 'octopus');
        if (r < 0.45) spawnPickup(e.x + 12, e.y, 'wood', null);
      } else if (e.type === 'boar') {
        spawnPickup(e.x, e.y, 'food', 'beef');
        if (r < 0.55) spawnPickup(e.x + 12, e.y, 'wood', null);
      } else if (e.type === 'zombie') {
        spawnPickup(e.x, e.y, r < 0.5 ? 'food' : 'scrap', 'bread');
      } else if (e.type === 'guard') {
        spawnPickup(e.x - 10, e.y, 'scrap', null);
        spawnPickup(e.x + 10, e.y, 'scrap', null);
      } else {
        if (r < 0.65) spawnPickup(e.x, e.y, 'scrap', null);
        else spawnPickup(e.x, e.y, 'wood', null);
      }
    }
    enemies = enemies.filter((en) => en.hp > 0);
  }

  function hurtActor(actor, dmg, sourceText = '') {
    if (!actor || actor.invuln > 0 || actor.downed || state !== 'playing') return;
    let finalDmg = dmg;
    if (actor.hazmat > 0) {
      finalDmg = Math.max(1, Math.round(dmg * 0.8));
      actor.hazmat = Math.max(0, actor.hazmat - 4);
      if (actor.hazmat <= 0) {
        actor.model.setHazmatVisual(false);
        showToast(`⚠️ ${actor.label}의 방호복이 손상되었습니다! H 키로 다시 제작하세요!`, 'warn');
      }
    }
    actor.hp -= finalDmg;
    actor.invuln = 0.65;
    camShake = Math.max(camShake, 0.75);
    SoundFX.playerHurt();
    spawnParticles3D(actor.x, actor.y, 2.2, 0xef4444, 12, 12);
    addFloatingText(actor.x, actor.y, 4.6, `-${finalDmg}`, '#f87171', 18);

    if (actor.hp <= 0) {
      actor.hp = 0;
      if (player2) {
        // Multiplayer Co-op Downed / Revive State!
        actor.downed = true;
        actor.reviveProgress = 0;
        showToast(`⚠️ ${actor.label}이(가) 쓰러졌습니다! 팀원이 가까이 다가가면 살릴 수 있어요!`, 'warn');
        if (getAlivePlayers().length === 0) {
          triggerEnd(false, '모든 팀원이 쓰러졌습니다.');
        }
      } else {
        triggerEnd(false, sourceText || '돌연변이에게 쓰러졌습니다.');
      }
    }
  }

  function triggerEnd(victory, reason = '') {
    state = victory ? 'victory' : 'gameover';
    cursorRing.visible = false;
    touchAttackDown = false;
    mouseDown = false;
    // Reset saved progress on both victory AND death!
    SaveSystem.clear();
    refreshTitleSaveUI();

    if (netRole === 'host') {
      OnlineNet.send({ type: 'end', victory, reason, stats, gameTime });
    }
    if (victory) {
      SoundFX.victory();
      document.getElementById('end-emoji').textContent = '🏆';
      document.getElementById('end-title').textContent = '3D 방사능 섬을 구했습니다!';
      document.getElementById('end-desc').textContent =
        '폐도시 오염원, 핵 실험실 원자로, 그리고 최종 보스 「방사능 거신」까지 모두 쓰러뜨렸습니다! 섬에 맑은 하늘이 돌아옵니다.';
    } else {
      SoundFX.gameOver();
      document.getElementById('end-emoji').textContent = '💀';
      document.getElementById('end-title').textContent = '사망! 진행 기록이 리셋되었습니다';
      document.getElementById('end-desc').textContent =
        `${reason} 죽으면 모든 진행이 초기화됩니다. 처음부터 다시 생존에 도전하세요!`;
    }
    const mins = Math.floor(gameTime / 60);
    const secs = Math.floor(gameTime % 60);
    document.getElementById('end-stats').innerHTML = `
      ⏱️ 생존 시간: <strong>${mins}분 ${secs}초</strong><br/>
      ⚔️ 처치한 적: <strong>${stats.kills}마리</strong><br/>
      🍱 먹은 음식: <strong>${stats.eaten}개</strong><br/>
      ☢️ 파괴한 오염원: <strong>${stats.coresDestroyed} / 2</strong>
    `;
    endModalEl.classList.remove('hidden');
  }

  // ==================== UPDATE & SYNC HELPERS ====================
  function syncPlayerMesh(actor) {
    if (!actor || !actor.model) return;
    const m = actor.model;
    const groundY = isOnBridge(actor.x, actor.y) ? 0.62 : 0;
    m.root.position.set(mapTo3DX(actor.x), groundY + actor.zHeight, mapTo3DZ(actor.y));
    m.bodyGroup.rotation.y = Math.PI / 2 - actor.angle;
    m.bodyGroup.rotation.z = actor.downed ? Math.PI / 2 : 0;
    m.bodyGroup.position.y = actor.downed ? 0.6 : 0;
    m.bodyGroup.visible = !(actor.invuln > 0 && Math.floor(gameTime * 22) % 2 === 0);

    const swing = actor.downed ? 0 : Math.sin(actor.walkCycle) * 0.65;
    m.leftLeg.rotation.x = swing;
    m.rightLeg.rotation.x = -swing;
    m.leftArm.rotation.x = -swing * 0.7;

    if (actor.attackAnim > 0) {
      const p = actor.attackAnim / 0.22;
      const wId = actor.weaponIdx >= 0 ? WEAPONS[actor.weaponIdx].id : 'fist';
      if (wId === 'fist') {
        m.rightArmPivot.position.z = 0.1 + Math.sin(p * Math.PI) * 0.9;
        m.rightArmPivot.rotation.x = -0.8;
      } else if (wId === 'sword') {
        m.rightArmPivot.rotation.y = (0.5 - p) * 2.2;
        m.rightArmPivot.rotation.x = -0.3;
      } else if (wId === 'spear') {
        m.rightArmPivot.position.z = 0.1 + Math.sin(p * Math.PI) * 1.4;
        m.rightArmPivot.rotation.y = 0;
      } else if (wId === 'axe') {
        m.rightArmPivot.rotation.y = (0.5 - p) * 4.2;
        m.rightArmPivot.rotation.x = -0.25;
      } else if (wId === 'hammer') {
        m.rightArmPivot.rotation.x = -1.6 + (1 - p) * 2.1;
        m.rightArmPivot.rotation.y = 0;
      } else if (wId === 'shotgun' || wId === 'rifle' || wId === 'sniper' || wId === 'bazooka' || wId === 'flamethrower' || wId === 'laser' || wId === 'minigun') {
        const kick = (wId === 'rifle' || wId === 'minigun' || wId === 'flamethrower') ? 0.18 : wId === 'bazooka' ? 0.62 : 0.42;
        m.rightArmPivot.rotation.x = -0.35 - Math.sin(p * Math.PI) * kick;
        m.rightArmPivot.position.z = 0.1 - Math.sin(p * Math.PI) * (kick * 0.75);
      }
    } else {
      m.rightArmPivot.rotation.y = 0;
      m.rightArmPivot.rotation.x = actor.chargingBow ? -0.35 : 0;
      m.rightArmPivot.position.z = 0.1;
    }

    if (m.muzzleFlashes) {
      const curId = actor.weaponIdx >= 0 ? WEAPONS[actor.weaponIdx].id : '';
      for (const key of Object.keys(m.muzzleFlashes)) {
        m.muzzleFlashes[key].visible = actor.muzzleFlashTimer > 0 && curId === key;
      }
    }
    if (m.loadedArrow) {
      m.loadedArrow.position.z = 0.75 - (actor.chargingBow ? actor.bowCharge * 0.65 : 0);
    }
  }

  function updateCamera3D(dt) {
    const local = getLocalPlayer();
    if (!local) return;
    if (keys['KeyQ']) camYaw += dt * 1.9;
    if (keys['KeyR']) camYaw -= dt * 1.9;

    let focusX = local.x;
    let focusY = local.y;
    let extraDist = 0;

    // In Local 2P Co-op, smoothly frame BOTH players!
    if (playMode === 'coop' && player && player2) {
      focusX = (player.x + player2.x) * 0.5;
      focusY = (player.y + player2.y) * 0.5;
      const sep = Math.hypot(player.x - player2.x, player.y - player2.y);
      extraDist = Math.min(28, sep * 0.055);
    }

    const targetDist = (camMode === 0 ? camDist : 16.5) + extraDist;
    const targetPitch = camMode === 0 ? camPitch : 0.36;

    const px = mapTo3DX(focusX);
    const py = 2.6 + local.zHeight;
    const pz = mapTo3DZ(focusY);

    const horiz = Math.cos(targetPitch) * targetDist;
    const vert = Math.sin(targetPitch) * targetDist;

    const desiredX = px + Math.sin(camYaw) * horiz;
    const desiredY = py + vert;
    const desiredZ = pz + Math.cos(camYaw) * horiz;

    const lerpAmt = Math.min(1, dt * 10);
    camera.position.x += (desiredX - camera.position.x) * lerpAmt;
    camera.position.y += (desiredY - camera.position.y) * lerpAmt;
    camera.position.z += (desiredZ - camera.position.z) * lerpAmt;

    if (camShake > 0) {
      camera.position.x += (Math.random() - 0.5) * camShake;
      camera.position.y += (Math.random() - 0.5) * camShake;
      camShake = Math.max(0, camShake - dt * 3.8);
    }

    const lookAhead = camMode === 1 ? 6 : 0;
    camera.lookAt(
      px - Math.sin(camYaw) * lookAhead,
      py + (camMode === 1 ? 1.2 : 0),
      pz - Math.cos(camYaw) * lookAhead
    );

    sunLight.position.set(px + 42, 72, pz + 35);
    sunLight.target.position.set(px, 0, pz);
    sunLight.target.updateMatrixWorld();
  }

  function animateWorldAtmosphere(dt, radLevel) {
    // Lightweight smooth sea tide bobbing (zero per-frame CPU vertex buffer upload!)
    world3D.seaMesh.position.y = -1.2 + Math.sin(gameTime * 1.8) * 0.24;

    const flick = 1 + Math.sin(gameTime * 16) * 0.14;
    world3D.flameOuter.scale.set(flick, 0.9 + Math.cos(gameTime * 13) * 0.16, flick);
    world3D.flameInner.scale.set(flick, 1 + Math.sin(gameTime * 19) * 0.15, flick);
    if (world3D.fireLight) world3D.fireLight.intensity = 2.0 + Math.sin(gameTime * 15) * 0.45;

    const cityAlive = player ? getCoreAlive('cityCore') : true;
    const labAlive = player ? getCoreAlive('labCore') : true;
    world3D.cityDome.visible = cityAlive;
    world3D.labDome.visible = labAlive;
    if (cityAlive) {
      const r = (460 + radSpread * 720) * SCALE_3D;
      world3D.cityDome.scale.set(r, Math.min(34, r * 0.4), r);
      world3D.cityDome.material.opacity = 0.1 + Math.sin(gameTime * 2.5) * 0.03;
    }
    if (labAlive) {
      const r = (500 + radSpread * 800) * SCALE_3D;
      world3D.labDome.scale.set(r, Math.min(38, r * 0.42), r);
      world3D.labDome.material.opacity = 0.12 + Math.cos(gameTime * 2.3) * 0.035;
    }

    const targetFogColor = cleanSkyColor.clone().lerp(radSkyColor, Math.min(1, radLevel * 1.15));
    scene.background.lerp(targetFogColor, Math.min(1, dt * 3));
    scene.fog.color.copy(scene.background);

    const local = getLocalPlayer();
    if (local) {
      radDust.position.set(mapTo3DX(local.x), 0, mapTo3DZ(local.y));
      dustMat.opacity = Math.min(0.85, radLevel * 1.2);
      if (radLevel > 0.03) {
        const dp = dustGeo.attributes.position;
        for (let i = 0; i < dustCount; i++) {
          let y = dp.getY(i) + dt * 2.4;
          if (y > 15) y = 0.5;
          dp.setY(i, y);
        }
        dp.needsUpdate = true;
      }
    }
  }

  function updateActorSurvival(actor, dt, d, cityAlive, labAlive) {
    if (actor.attackCd > 0) actor.attackCd -= dt;
    if (actor.attackAnim > 0) actor.attackAnim = Math.max(0, actor.attackAnim - dt);
    if (actor.muzzleFlashTimer > 0) actor.muzzleFlashTimer = Math.max(0, actor.muzzleFlashTimer - dt);
    if (actor.dashCd > 0) actor.dashCd -= dt;
    if (actor.invuln > 0) actor.invuln -= dt;
    if (actor.atkBuff > 0) actor.atkBuff = Math.max(0, actor.atkBuff - dt);
    if (actor.spdBuff > 0) actor.spdBuff = Math.max(0, actor.spdBuff - dt);

    // Jump physics
    if (actor.zHeight > 0 || actor.vz > 0) {
      actor.zHeight += actor.vz * dt;
      actor.vz -= 28 * dt;
      if (actor.zHeight <= 0) {
        actor.zHeight = 0;
        actor.vz = 0;
      }
    }

    if (actor.downed) return 0;

    // Hunger & Radiation & Safe Base
    const zone = getZoneAt(actor.x, actor.y);
    actor.hunger = Math.max(0, actor.hunger - dt * d.hungerRate);
    if (actor.hunger <= 0) {
      actor.hp -= dt * 4.5;
      if (actor.hp <= 0) hurtActor(actor, 1, '배고픔으로 쓰러졌습니다.');
    }

    const radLevel = getRadiationIntensity(actor.x, actor.y, radSpread, cityAlive, labAlive);
    if (zone === ZONES.base.name) {
      actor.hp = Math.min(actor.maxHp, actor.hp + dt * 12);
      actor.rad = Math.max(0, actor.rad - dt * 22);
    } else if (radLevel > 0.04) {
      const suitShield = actor.hazmat > 0 ? 0.2 : 1.0;
      actor.rad = Math.min(100, actor.rad + radLevel * dt * 8.5 * d.radRate * suitShield);
      if (actor.hazmat > 0) {
        actor.hazmat = Math.max(0, actor.hazmat - radLevel * dt * 2.6 * d.radRate);
        if (actor.hazmat <= 0) {
          actor.model.setHazmatVisual(false);
          showToast(`⚠️ ${actor.label}의 방호복 내구도가 다 되었습니다!`, 'warn');
        }
      }
    } else {
      actor.rad = Math.max(0, actor.rad - dt * 1.4);
    }

    if (actor.rad >= 75) {
      const dps = actor.rad >= 99 ? 11 : 4.5;
      actor.hp -= dt * dps;
      if (actor.hp <= 0) hurtActor(actor, 1, '심한 방사능 피폭으로 쓰러졌습니다.');
    }
    return radLevel;
  }

  function moveActorWithInput(actor, mx, my, dt) {
    if (actor.downed) return;
    if (actor.dashTimer > 0) {
      actor.dashTimer -= dt;
      tryMoveEntity(actor, actor.dashVx * dt, actor.dashVy * dt, false);
      if (Math.random() < 0.7) {
        spawnParticles3D(actor.x, actor.y, 1.5 + actor.zHeight, actor.isP2 ? 0xf97316 : 0x38bdf8, 1, 3);
      }
    } else if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
      const spdMult = (actor.spdBuff > 0 ? 1.28 : 1.0) * (actor.chargingBow ? 0.65 : 1.0);
      tryMoveEntity(actor, mx * actor.speed * spdMult * dt, my * actor.speed * spdMult * dt, false);
      actor.walkCycle += dt * 12;
    } else {
      actor.walkCycle *= Math.pow(0.05, dt);
    }
  }

  function triggerDashFor(actor, mx, my) {
    if (!actor || actor.dashCd > 0 || actor.downed) return;
    let dx = mx, dy = my;
    if (dx === 0 && dy === 0) {
      dx = Math.cos(actor.angle);
      dy = Math.sin(actor.angle);
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }
    actor.dashVx = dx * 590;
    actor.dashVy = dy * 590;
    actor.dashTimer = 0.16;
    actor.dashCd = 1.05;
    actor.invuln = Math.max(actor.invuln, 0.24);
    SoundFX.dash();
  }

  function autoAimForTouch(actor, moveX, moveY) {
    if (!actor) return;
    let nearest = null;
    let bestDist = 460;
    for (const e of enemies) {
      const ed = Math.hypot(e.x - actor.x, e.y - actor.y);
      if (ed < bestDist) {
        bestDist = ed;
        nearest = e;
      }
    }
    if (nearest) {
      actor.angle = Math.atan2(nearest.y - actor.y, nearest.x - actor.x);
      return;
    }
    // If holding fist/sword/spear/axe/hammer and near a harvestable tree or barrel, aim at it!
    const isMelee = actor.weaponIdx < 0 || actor.weaponIdx <= 1 || actor.weaponIdx === 7 || actor.weaponIdx === 10;
    if (isMelee) {
      let nearProp = null;
      let propDist = 140;
      for (const o of mapProps.obstacles) {
        if ((o.type === 'tree' || o.type === 'deadTree' || o.type === 'barrel') && !o.broken && !o.skippedOnMobile && o.harvestLeft > 0) {
          const od = Math.hypot(o.x - actor.x, o.y - actor.y);
          if (od < propDist) {
            propDist = od;
            nearProp = o;
          }
        }
      }
      if (nearProp) {
        actor.angle = Math.atan2(nearProp.y - actor.y, nearProp.x - actor.x);
        return;
      }
    }
    if (moveX !== 0 || moveY !== 0) {
      actor.angle = Math.atan2(moveY, moveX);
    }
  }

  // ==================== ONLINE P2P GUEST & HOST SYNC ====================
  function updateGuest(dt) {
    gameTime += dt;
    let forward = -joyInput.y;
    let right = joyInput.x;
    if (keys['KeyW'] || keys['ArrowUp']) forward += 1;
    if (keys['KeyS'] || keys['ArrowDown']) forward -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) right += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) right -= 1;
    const mx = -Math.sin(camYaw) * forward + Math.cos(camYaw) * right;
    const my = -Math.cos(camYaw) * forward - Math.sin(camYaw) * right;

    if (touchMode) {
      if (player2) autoAimForTouch(player2, mx, my);
    } else {
      raycaster.setFromCamera(ndcMouse, camera);
      if (raycaster.ray.intersectPlane(groundPlane, rayHit) && player2) {
        cursorRing.position.set(rayHit.x, 0.18, rayHit.z);
        player2.angle = Math.atan2(threeToMapY(rayHit.z) - player2.y, threeToMapX(rayHit.x) - player2.x);
      }
    }

    netSyncTimer += dt;
    if (netSyncTimer >= 0.04) {
      netSyncTimer = 0;
      OnlineNet.send({
        type: 'input',
        mx,
        my,
        angle: player2 ? player2.angle : 0,
        fire: mouseDown || touchAttackDown,
      });
    }

    // Smoothly interpolate visual entities on Guest
    const localRad = player2 ? getRadiationIntensity(player2.x, player2.y, radSpread, getCoreAlive('cityCore'), getCoreAlive('labCore')) : 0;
    syncPlayerMesh(player);
    syncPlayerMesh(player2);
    updateCamera3D(dt);
    animateWorldAtmosphere(dt, localRad);

    const vigAlpha = Math.max(localRad * 0.55, player2 && player2.rad > 55 ? ((player2.rad - 55) / 45) * 0.65 : 0);
    radVignetteEl.style.opacity = vigAlpha.toFixed(2);
    updateHud();
  }

  function applyGuestSnapshot(snap) {
    guestStateSnapshot = snap;
    gameTime = snap.gameTime;
    radSpread = snap.radSpread;
    stats = snap.stats;

    if (player && snap.p1) {
      Object.assign(player, snap.p1);
      player.wood = snap.wood;
      player.scrap = snap.scrap;
      player.foods = snap.foods;
      player.craftedWeapons = snap.craftedWeapons;
      player.weaponLevels = snap.weaponLevels;
      player.model.setHazmatVisual(player.hazmat > 0);
      syncWeaponMeshVisibility(player);
    }
    if (player2 && snap.p2) {
      const keepAngle = player2.angle;
      Object.assign(player2, snap.p2);
      if (netRole === 'guest') player2.angle = keepAngle;
      player2.model.setHazmatVisual(player2.hazmat > 0);
      syncWeaponMeshVisibility(player2);
    }

    // Reconcile 3D Enemy Meshes
    const aliveUids = new Set();
    enemies = [];
    for (const se of snap.enemies) {
      aliveUids.add(se.uid);
      let mesh = guestEnemyMeshes.get(se.uid);
      if (!mesh) {
        mesh = Models3D.createEnemy3D(se.type);
        entityGroup.add(mesh);
        guestEnemyMeshes.set(se.uid, mesh);
      }
      mesh.position.set(mapTo3DX(se.x), se.isCore ? 0 : 0.15, mapTo3DZ(se.y));
      if (!se.isCore) mesh.rotation.y = Math.PI / 2 - (se.facing || 0);
      enemies.push({ ...se, mesh });
    }
    for (const [uid, mesh] of guestEnemyMeshes.entries()) {
      if (!aliveUids.has(uid)) {
        entityGroup.remove(mesh);
        guestEnemyMeshes.delete(uid);
      }
    }

    // Lightweight Pooled Projectile Visual Sync (zero GPU leaks!)
    while (guestProjMeshes.length < snap.projectiles.length) {
      const pm = new THREE.Mesh(sharedGuestProjGeo, getBasicMat(0xfde047));
      entityGroup.add(pm);
      guestProjMeshes.push(pm);
    }
    for (let i = 0; i < guestProjMeshes.length; i++) {
      const pm = guestProjMeshes[i];
      if (i < snap.projectiles.length) {
        const sp = snap.projectiles[i];
        pm.visible = true;
        pm.material = getBasicMat(sp.friendly ? 0xfde047 : 0xa3e635);
        pm.position.set(mapTo3DX(sp.x), 2.1, mapTo3DZ(sp.y));
      } else {
        pm.visible = false;
      }
    }

    // Lightweight Pooled Pickup Visual Sync (zero GPU leaks!)
    while (guestPickupMeshes.length < snap.pickups.length) {
      const pm = new THREE.Mesh(sharedGuestPickupGeo, getBasicMat(0xfacc15));
      entityGroup.add(pm);
      guestPickupMeshes.push(pm);
    }
    for (let i = 0; i < guestPickupMeshes.length; i++) {
      const pm = guestPickupMeshes[i];
      if (i < snap.pickups.length) {
        const pk = snap.pickups[i];
        pm.visible = true;
        pm.material = getBasicMat(pk.kind === 'scrap' ? 0x38bdf8 : pk.kind === 'wood' ? 0xd97706 : pk.kind === 'hazmat' ? 0x4ade80 : 0xfacc15);
        pm.position.set(mapTo3DX(pk.x), 1.2, mapTo3DZ(pk.y));
      } else {
        pm.visible = false;
      }
    }
    if (state === 'craft') renderCraftModal();
  }

  function broadcastHostSnapshot() {
    if (netRole !== 'host' || !OnlineNet.isConnected()) return;
    OnlineNet.send({
      type: 'state',
      gameTime,
      radSpread,
      stats,
      wood: player.wood,
      scrap: player.scrap,
      foods: player.foods,
      craftedWeapons: player.craftedWeapons,
      weaponLevels: player.weaponLevels,
      cityAlive: getCoreAlive('cityCore'),
      labAlive: getCoreAlive('labCore'),
      bossesAlive: getBossesAliveCount(),
      p1: {
        x: player.x, y: player.y, zHeight: player.zHeight, angle: player.angle,
        hp: player.hp, hunger: player.hunger, rad: player.rad, hazmat: player.hazmat,
        weaponIdx: player.weaponIdx, walkCycle: player.walkCycle, attackAnim: player.attackAnim,
        downed: player.downed, reviveProgress: player.reviveProgress,
      },
      p2: player2 ? {
        x: player2.x, y: player2.y, zHeight: player2.zHeight, angle: player2.angle,
        hp: player2.hp, hunger: player2.hunger, rad: player2.rad, hazmat: player2.hazmat,
        weaponIdx: player2.weaponIdx, walkCycle: player2.walkCycle, attackAnim: player2.attackAnim,
        downed: player2.downed, reviveProgress: player2.reviveProgress,
      } : null,
      enemies: enemies.map((e) => ({
        uid: e.uid, id: e.id, type: e.type, name: e.name, isCore: !!e.isCore, isBoss: !!e.isBoss, enraged: !!e.enraged,
        x: Math.round(e.x), y: Math.round(e.y), hp: Math.round(e.hp), maxHp: e.maxHp, facing: e.facing || 0,
      })),
      projectiles: projectiles.map((pr) => ({
        x: Math.round(pr.x), y: Math.round(pr.y), friendly: pr.friendly,
      })),
      pickups: pickups.slice(0, 45).map((pk) => ({
        x: Math.round(pk.x), y: Math.round(pk.y), kind: pk.kind, food: pk.food,
      })),
    });
  }

  // ==================== MAIN UPDATE LOOP (SOLO / LOCAL COOP / HOST) ====================
  function update(dt) {
    if (netRole === 'guest') {
      updateGuest(dt);
      return;
    }

    const d = DIFFICULTIES[selectedDiff];
    gameTime += dt;

    // Periodic Auto-Save every 15 seconds
    autoSaveTimer += dt;
    if (autoSaveTimer >= 15) {
      autoSaveTimer = 0;
      saveGame(false);
    }

    const cityAlive = getCoreAlive('cityCore');
    const labAlive = getCoreAlive('labCore');

    if (cityAlive || labAlive) {
      const aliveFactor = (cityAlive ? 0.48 : 0) + (labAlive ? 0.52 : 0);
      radSpread = Math.min(1, radSpread + dt * d.spreadRate * aliveFactor);
    } else {
      radSpread = Math.max(0, radSpread - dt * 0.25);
    }

    // 1P Movement (WASD + Mobile Virtual Joystick! Arrows belong to 2P in Local Co-op!)
    let p1F = -joyInput.y;
    let p1R = joyInput.x;
    if (keys['KeyW'] || (playMode !== 'coop' && keys['ArrowUp'])) p1F += 1;
    if (keys['KeyS'] || (playMode !== 'coop' && keys['ArrowDown'])) p1F -= 1;
    if (keys['KeyD'] || (playMode !== 'coop' && keys['ArrowRight'])) p1R += 1;
    if (keys['KeyA'] || (playMode !== 'coop' && keys['ArrowLeft'])) p1R -= 1;
    const p1mx = -Math.sin(camYaw) * p1F + Math.cos(camYaw) * p1R;
    const p1my = -Math.cos(camYaw) * p1F - Math.sin(camYaw) * p1R;
    moveActorWithInput(player, p1mx, p1my, dt);

    // 1P Aiming (Mouse raycast on PC, Smart Auto-Aim on Phone Touch Mode!)
    if (touchMode) {
      autoAimForTouch(player, p1mx, p1my);
    } else {
      raycaster.setFromCamera(ndcMouse, camera);
      if (raycaster.ray.intersectPlane(groundPlane, rayHit)) {
        cursorRing.position.set(rayHit.x, 0.18, rayHit.z);
        player.angle = Math.atan2(threeToMapY(rayHit.z) - player.y, threeToMapX(rayHit.x) - player.x);
      }
    }

    // 1P Attack (Mouse or Mobile Touch Attack button)
    if ((mouseDown || touchAttackDown) && !player.downed) {
      if (player.weaponIdx >= 0 && WEAPONS[player.weaponIdx].id === 'bow') {
        player.chargingBow = true;
        player.bowCharge = Math.min(1, player.bowCharge + dt / 0.6);
      } else if (player.attackCd <= 0) {
        performAttackFor(player, 0);
      }
    }

    // 2P Update (Local Co-op OR Online Guest)
    if (player2) {
      if (playMode === 'coop') {
        let p2F = 0, p2R = 0;
        if (keys['ArrowUp']) p2F += 1;
        if (keys['ArrowDown']) p2F -= 1;
        if (keys['ArrowRight']) p2R += 1;
        if (keys['ArrowLeft']) p2R -= 1;
        const p2mx = -Math.sin(camYaw) * p2F + Math.cos(camYaw) * p2R;
        const p2my = -Math.cos(camYaw) * p2F - Math.sin(camYaw) * p2R;
        moveActorWithInput(player2, p2mx, p2my, dt);

        // Smart Auto-Aim for 2P on keyboard!
        let nearest = null;
        let bestD = 400;
        for (const e of enemies) {
          const ed = Math.hypot(e.x - player2.x, e.y - player2.y);
          if (ed < bestD) { bestD = ed; nearest = e; }
        }
        if (nearest) {
          player2.angle = Math.atan2(nearest.y - player2.y, nearest.x - player2.x);
        } else if (p2mx !== 0 || p2my !== 0) {
          player2.angle = Math.atan2(p2my, p2mx);
        }

        if ((keys['Enter'] || keys['Numpad0']) && !player2.downed && player2.attackCd <= 0) {
          performAttackFor(player2, player2.weaponIdx === 2 ? 0.85 : 0);
        }
      } else if (netRole === 'host' && OnlineNet.isConnected()) {
        player2.angle = remoteGuestInput.angle;
        moveActorWithInput(player2, remoteGuestInput.mx, remoteGuestInput.my, dt);
        if (remoteGuestInput.fire && !player2.downed && player2.attackCd <= 0) {
          performAttackFor(player2, player2.weaponIdx === 2 ? 0.85 : 0);
        }
      }

      // Co-op Revive Logic!
      const pairs = [[player, player2], [player2, player]];
      for (const [downedP, helperP] of pairs) {
        if (downedP.downed && !helperP.downed) {
          if (Math.hypot(downedP.x - helperP.x, downedP.y - helperP.y) < 62) {
            downedP.reviveProgress += dt / 2.0;
            if (downedP.reviveProgress >= 1) {
              downedP.downed = false;
              downedP.reviveProgress = 0;
              downedP.hp = 55;
              downedP.invuln = 1.5;
              SoundFX.craft();
              spawnParticles3D(downedP.x, downedP.y, 2.5, 0x4ade80, 22, 12);
              addFloatingText(downedP.x, downedP.y, 5.0, `❤️ ${downedP.label} 부활!`, '#4ade80', 18);
              showToast(`❤️ ${helperP.label}이(가) ${downedP.label}을(를) 살려냈습니다!`, 'good');
            }
          } else {
            downedP.reviveProgress = Math.max(0, downedP.reviveProgress - dt * 0.4);
          }
        }
      }
    }

    // Update destructible tree falling, shaking & regrow animations
    for (const o of mapProps.obstacles) {
      if (o.fallAnim > 0 && o.mesh) {
        o.fallAnim = Math.max(0, o.fallAnim - dt);
        const prog = 1 - o.fallAnim / 0.35; // 0 -> 1
        o.mesh.rotation.z = prog * 1.45; // tip sideways as it falls!
        o.mesh.scale.setScalar(Math.max(0.05, 1 - prog * 0.9));
        if (o.fallAnim <= 0) {
          o.mesh.visible = false;
          o.mesh.rotation.set(0, 0, 0);
          o.mesh.scale.setScalar(1);
        }
      } else if (o.broken && o.regrowTimer > 0) {
        o.regrowTimer -= dt;
        if (o.regrowTimer <= 0) {
          // Only regrow if no player is standing right on top of the stump
          const blocked = getAllPlayers().some((p) => Math.hypot(p.x - o.x, p.y - o.y) < (o.r || 24) + p.r + 12);
          if (blocked) {
            o.regrowTimer = 3;
          } else {
            o.broken = false;
            o.harvestLeft = 2;
            if (o.mesh) {
              o.mesh.visible = true;
              o.mesh.rotation.set(0, 0, 0);
              o.mesh.scale.setScalar(1);
            }
          }
        }
      } else if (o.shakeTimer > 0 && o.mesh) {
        o.shakeTimer = Math.max(0, o.shakeTimer - dt);
        o.mesh.rotation.z = o.shakeTimer > 0 ? Math.sin(o.shakeTimer * 48) * 0.16 : 0;
      }
    }

    // Zone Transition Toast for 1P
    const zone = getZoneAt(player.x, player.y);
    if (zone !== lastZoneName) {
      lastZoneName = zone;
      if (zone === ZONES.ruinedCity.name) showToast('🏚️ 폐도시에 진입했습니다! 방사능이 퍼지고 있어요!', 'warn');
      else if (zone === ZONES.nuclearLab.name) showToast('☢️ 핵 실험실에 진입했습니다! 원자로가 매우 위험해요!', 'warn');
      else if (zone === ZONES.base.name) showToast('🏠 안전 기지 (집): 모닥불 옆에서 체력 회복 & 방사능 해독!', 'good');
    }

    // Survival needs for all players
    const radLevel1 = updateActorSurvival(player, dt, d, cityAlive, labAlive);
    if (player2) updateActorSurvival(player2, dt, d, cityAlive, labAlive);
    if (state !== 'playing') return;

    if (radLevel1 > 0.04) {
      geigerTimer -= dt;
      if (geigerTimer <= 0) {
        SoundFX.geiger();
        geigerTimer = Math.max(0.24, 0.65 - radLevel1 * 0.4);
      }
    }

    const activePlayers = getAlivePlayers();

    // Update 3D Berry Bushes (any player can harvest!)
    for (const b of bushes) {
      if (!b.hasBerries) {
        b.regrow -= dt;
        if (b.regrow <= 0) {
          b.hasBerries = true;
          b.model.berriesGroup.visible = true;
        }
      } else {
        for (const p of activePlayers) {
          if (Math.hypot(p.x - b.x, p.y - b.y) < p.r + b.r + 8) {
            b.hasBerries = false;
            b.regrow = 28;
            b.model.berriesGroup.visible = false;
            player.foods.berry++;
            SoundFX.pickup();
            addFloatingText(b.x, b.y, 3.0, '+1 🫐 열매', '#c084fc', 15);
            break;
          }
        }
      }
    }

    // Update 3D Pickups (either player collects into shared team inventory!)
    for (let i = pickups.length - 1; i >= 0; i--) {
      const pk = pickups[i];
      pk.bob += dt * 3.5;

      let collector = null;
      let minDist = Infinity;
      for (const p of activePlayers) {
        const dist = Math.hypot(p.x - pk.x, p.y - pk.y);
        if (dist < minDist) { minDist = dist; collector = p; }
      }
      if (collector && minDist < 65) {
        pk.x += ((collector.x - pk.x) / (minDist || 1)) * 230 * dt;
        pk.y += ((collector.y - pk.y) / (minDist || 1)) * 230 * dt;
      }
      pk.mesh.position.set(mapTo3DX(pk.x), 1.1 + Math.sin(pk.bob) * 0.35, mapTo3DZ(pk.y));
      pk.mesh.rotation.y += dt * 1.8;

      if (collector && minDist < collector.r + pk.r + 5) {
        if (pk.kind === 'hazmat') {
          equipHazmatForAll('🦺 필드에서 방호복을 주워 팀 전체가 착용했습니다!');
        } else {
          SoundFX.pickup();
          if (pk.kind === 'food') {
            player.foods[pk.food] = (player.foods[pk.food] || 0) + 1;
            addFloatingText(pk.x, pk.y, 3.4, `+1 ${FOODS[pk.food].icon} ${FOODS[pk.food].name}`, '#fde047', 15);
          } else if (pk.kind === 'wood') {
            player.wood++;
            addFloatingText(pk.x, pk.y, 3.4, '+1 🪵 나무', '#fbbf24', 15);
          } else {
            player.scrap++;
            addFloatingText(pk.x, pk.y, 3.4, '+1 ⚙️ 부품', '#38bdf8', 15);
          }
        }
        entityGroup.remove(pk.mesh);
        pickups.splice(i, 1);
      }
    }

    // Update 3D Enemies & Boss Cores (target nearest alive player!)
    for (const e of enemies) {
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.mesh.scale.setScalar(1.12);
      } else {
        e.mesh.scale.setScalar(1.0);
      }

      let targetP = player;
      let distToTarget = Infinity;
      for (const p of activePlayers) {
        const pd = Math.hypot(p.x - e.x, p.y - e.y);
        if (pd < distToTarget) { distToTarget = pd; targetP = p; }
      }

      if (e.isCore) {
        if (e.mesh.userData.ring1) e.mesh.userData.ring1.rotation.y += dt * 1.8;
        if (e.mesh.userData.ring2) {
          e.mesh.userData.ring2.rotation.z += dt * 1.4;
          e.mesh.userData.ring2.rotation.y -= dt * 1.1;
        }
        if (e.mesh.userData.orb) e.mesh.userData.orb.scale.setScalar(1 + Math.sin(gameTime * 5) * 0.12);

        e.attackTimer -= dt;
        if (targetP && distToTarget < 440 && e.attackTimer <= 0) {
          e.attackTimer = e.id === 'labCore' ? 2.4 : 2.9;
          const count = e.id === 'labCore' ? 8 : 5;
          const baseA = Math.atan2(targetP.y - e.y, targetP.x - e.x);
          for (let k = 0; k < count; k++) {
            const a = baseA + (Math.PI * 2 * k) / count;
            spawnEnemyOrb(e.x + Math.cos(a) * (e.r + 6), e.y + Math.sin(a) * (e.r + 6), a, 215, e.dmg, 0xa3e635);
          }
          spawnParticles3D(e.x, e.y, 5.5, 0xa3e635, 14, 14);
        }
        continue;
      }

      // Giant 3D Boss AI — ONLY detects & fights players inside its own territory!
      if (e.isBoss) {
        if (e.mesh.userData.halo) e.mesh.userData.halo.rotation.z += dt * (e.enraged ? 3.5 : 1.8);
        if (e.mesh.userData.chestCore) e.mesh.userData.chestCore.scale.setScalar(1 + Math.sin(gameTime * 6) * 0.14);

        if (Math.hypot(e.vx, e.vy) > 4) {
          tryMoveBossInTerritory(e, e.vx * dt, e.vy * dt);
          e.vx *= Math.pow(0.05, dt);
          e.vy *= Math.pow(0.05, dt);
        }

        // Find closest alive player who is INSIDE this boss's own territory
        let zoneTarget = null;
        let zoneDist = Infinity;
        for (const p of activePlayers) {
          if (!isInBossTerritory(e, p.x, p.y)) continue;
          const pd = Math.hypot(p.x - e.x, p.y - e.y);
          if (pd < zoneDist) {
            zoneDist = pd;
            zoneTarget = p;
          }
        }

        if (zoneTarget) {
          const a = Math.atan2(zoneTarget.y - e.y, zoneTarget.x - e.x);
          if (e.chargeTimer > 0) {
            e.chargeTimer -= dt;
            tryMoveBossInTerritory(e, e.chargeVx * dt, e.chargeVy * dt);
            if (Math.random() < 0.7) {
              spawnParticles3D(e.x, e.y, 2.5, e.enraged ? 0xef4444 : e.hex || 0xa3e635, 2, 7);
            }
          } else {
            e.facing = a;
            const moveSpd = e.speed * (e.enraged ? 1.32 : 1.0);
            tryMoveBossInTerritory(e, Math.cos(a) * moveSpd * dt, Math.sin(a) * moveSpd * dt);
            e.walkCycle += dt * (e.enraged ? 8 : 5.5);
          }

          if (zoneDist < zoneTarget.r + e.r + 6 && zoneTarget.zHeight < 3.0) {
            hurtActor(zoneTarget, e.dmg, `${e.name}의 공격에 쓰러졌습니다.`);
          }

          // Boss Special Skills
          e.skillTimer -= dt;
          if (e.skillTimer <= 0 && e.chargeTimer <= 0) {
            e.skillTimer = e.enraged ? 2.25 : 3.2;
            const pattern = e.skillCycle % 3;
            e.skillCycle++;

            if (pattern === 0) {
              // Pattern 1: Shockwave Slam / Tentacle Sweep / Laser Ring!
              e.slamAnim = 0.45;
              SoundFX.bossSlam();
              camShake = Math.max(camShake, 1.25);
              if (e.type === 'bossMecha') {
                // Omega Mecha: 12-way 360° Red Laser Ring!
                const ringCnt = e.enraged ? 14 : 10;
                for (let k = 0; k < ringCnt; k++) {
                  const oa = a + (Math.PI * 2 * k) / ringCnt;
                  spawnEnemyOrb(e.x + Math.cos(oa) * (e.r + 8), e.y + Math.sin(oa) * (e.r + 8), oa, e.enraged ? 305 : 255, e.dmg, 0xef4444);
                }
                addFloatingText(e.x, e.y, 12.2, '☢️ 전방위 레이저 링!', '#f87171', 18);
              } else {
                const blastR = e.enraged ? 245 : 205;
                const ringColor = e.enraged ? 0xef4444 : e.hex || 0xa3e635;
                const ringGeo = new THREE.RingGeometry(blastR * SCALE_3D * 0.75, blastR * SCALE_3D, 28);
                ringGeo.rotateX(-Math.PI / 2);
                const ringMesh = new THREE.Mesh(
                  ringGeo,
                  new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
                );
                ringMesh.position.set(mapTo3DX(e.x), 0.35, mapTo3DZ(e.y));
                entityGroup.add(ringMesh);
                swingEffects3D.push({ mesh: ringMesh, life: 0.42, maxLife: 0.42, expand: 1.35 });
                spawnParticles3D(e.x, e.y, 1.5, ringColor, 18, 16);

                for (const p of activePlayers) {
                  if (Math.hypot(p.x - e.x, p.y - e.y) <= blastR && p.zHeight < 1.3) {
                    hurtActor(p, Math.round(e.dmg * 1.15), `${e.name}의 충격파에 맞았습니다! (Space 점프로 회피!)`);
                  }
                }
              }
            } else if (pattern === 1) {
              // Pattern 2: Signature Ranged Barrage per Boss!
              SoundFX.bossRoar();
              const orbColor = e.enraged ? 0xef4444 : e.hex || 0xa3e635;
              const count = e.type === 'bossOverlord' ? (e.enraged ? 5 : 3) : e.type === 'bossMecha' ? (e.enraged ? 7 : 4) : (e.enraged ? 9 : 6);
              const spread = e.type === 'bossOverlord' ? 0.7 : (e.enraged ? 1.8 : 1.15);
              const spd = e.type === 'bossMecha' ? 330 : e.type === 'bossOverlord' ? 310 : (e.enraged ? 285 : 240);
              for (let k = 0; k < count; k++) {
                const off = count === 1 ? 0 : (k / (count - 1) - 0.5) * spread;
                const oa = a + off;
                spawnEnemyOrb(e.x + Math.cos(oa) * (e.r + 8), e.y + Math.sin(oa) * (e.r + 8), oa, spd, e.dmg, orbColor);
              }
            } else {
              // Pattern 3: Boss Rush / Booster Charge!
              SoundFX.bossRoar();
              e.facing = a;
              const cSpd = (e.type === 'bossOverlord' || e.type === 'bossMecha' ? 410 : 340) * (e.enraged ? 1.2 : 1.0);
              e.chargeVx = Math.cos(a) * cSpd;
              e.chargeVy = Math.sin(a) * cSpd;
              e.chargeTimer = 0.62;
              addFloatingText(e.x, e.y, 12.2, `⚡ ${e.shortIcon || '👑'} 보스 돌진!`, '#f87171', 18);
            }
          }
        } else {
          // Player left Boss territory: stop charging & calmly patrol inside own territory!
          e.chargeTimer = 0;
          e.wanderTimer -= dt;
          const dHome = Math.hypot(e.homeX - e.x, e.homeY - e.y);
          if (dHome > 180) {
            e.wanderAngle = Math.atan2(e.homeY - e.y, e.homeX - e.x);
            e.facing = e.wanderAngle;
            tryMoveEntity(e, Math.cos(e.wanderAngle) * e.speed * 0.65 * dt, Math.sin(e.wanderAngle) * e.speed * 0.65 * dt, true);
            e.walkCycle += dt * 4.5;
          } else {
            if (e.wanderTimer <= 0) {
              e.wanderTimer = 2.2 + Math.random() * 2.0;
              e.wanderAngle = Math.random() * Math.PI * 2;
            }
            e.facing = e.wanderAngle;
            tryMoveBossInTerritory(e, Math.cos(e.wanderAngle) * e.speed * 0.32 * dt, Math.sin(e.wanderAngle) * e.speed * 0.32 * dt);
            e.walkCycle += dt * 3;
          }
        }

        // Boss 3D Animation
        if (e.slamAnim > 0) e.slamAnim = Math.max(0, e.slamAnim - dt);
        const stomp = Math.sin(e.walkCycle) * 0.5;
        if (e.mesh.userData.legL) e.mesh.userData.legL.rotation.x = stomp;
        if (e.mesh.userData.legR) e.mesh.userData.legR.rotation.x = -stomp;
        if (e.mesh.userData.armL) e.mesh.userData.armL.rotation.x = e.slamAnim > 0 ? -1.8 : -stomp * 0.7;
        if (e.mesh.userData.armR) e.mesh.userData.armR.rotation.x = e.slamAnim > 0 ? -1.8 : stomp * 0.7;
        if (e.mesh.userData.tentacles) {
          e.mesh.userData.tentacles.forEach((t, idx) => {
            t.scale.y = 0.85 + Math.sin(gameTime * 8 + idx) * 0.2;
          });
        }

        const jumpLift = e.slamAnim > 0 ? Math.sin((e.slamAnim / 0.45) * Math.PI) * 3.2 : Math.abs(stomp) * 0.4;
        e.mesh.position.set(mapTo3DX(e.x), jumpLift, mapTo3DZ(e.y));
        e.mesh.rotation.y = Math.PI / 2 - e.facing;
        continue;
      }

      if (Math.hypot(e.vx, e.vy) > 4) {
        tryMoveEntity(e, e.vx * dt, e.vy * dt, true);
        e.vx *= Math.pow(0.05, dt);
        e.vy *= Math.pow(0.05, dt);
      }

      const targetInBase = targetP ? Math.hypot(targetP.x - ZONES.base.x, targetP.y - ZONES.base.y) <= ZONES.base.r : true;
      if (targetP && distToTarget < e.aggro && !targetInBase) {
        const a = Math.atan2(targetP.y - e.y, targetP.x - e.x);
        e.facing = a;
        if (e.ranged && distToTarget < 260) {
          e.attackCd -= dt;
          if (e.attackCd <= 0) {
            e.attackCd = e.type === 'guard' ? 1.55 : 1.9;
            spawnEnemyOrb(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r, a, 260, e.dmg, e.type === 'guard' ? 0xf97316 : 0x84cc16);
          }
          if (distToTarget < 130) {
            tryMoveEntity(e, -Math.cos(a) * e.speed * 0.6 * dt, -Math.sin(a) * e.speed * 0.6 * dt, true);
          }
        } else {
          tryMoveEntity(e, Math.cos(a) * e.speed * dt, Math.sin(a) * e.speed * dt, true);
        }

        if (distToTarget < targetP.r + e.r + 4 && targetP.zHeight < 2.2) {
          hurtActor(targetP, e.dmg, `${e.name}의 공격에 쓰러졌습니다.`);
        }
      } else {
        e.wanderTimer -= dt;
        if (e.wanderTimer <= 0) {
          e.wanderTimer = 1.6 + Math.random() * 2.2;
          const distHome = Math.hypot(e.homeX - e.x, e.homeY - e.y);
          e.wanderAngle = distHome > 160 ? Math.atan2(e.homeY - e.y, e.homeX - e.x) : Math.random() * Math.PI * 2;
        }
        e.facing = e.wanderAngle;
        tryMoveEntity(e, Math.cos(e.wanderAngle) * e.speed * 0.35 * dt, Math.sin(e.wanderAngle) * e.speed * 0.35 * dt, true);
      }

      const hop = e.type === 'slime' ? Math.abs(Math.sin(gameTime * 5 + e.homeX)) * 0.85 : Math.abs(Math.sin(gameTime * 7 + e.homeX)) * 0.25;
      e.mesh.position.set(mapTo3DX(e.x), hop, mapTo3DZ(e.y));
      e.mesh.rotation.y = Math.PI / 2 - e.facing;
      if (e.mesh.userData.tentacles) {
        e.mesh.userData.tentacles.forEach((t, idx) => {
          t.scale.y = 0.88 + Math.sin(gameTime * 8 + idx) * 0.16;
        });
      }
    }

    // Periodic enemy respawn
    spawnTimer += dt;
    const maxEnemies = IS_MOBILE_PERF ? 15 : 28;
    if (spawnTimer >= 7.5 && enemies.length < maxEnemies) {
      spawnTimer = 0;
      const pool = ['octopus', 'boar', 'slime'];
      if (cityAlive) pool.push('zombie', 'spitter');
      if (labAlive) pool.push('guard', 'spitter');
      spawnEnemyType(pool[Math.floor(Math.random() * pool.length)]);
    }

    // Update 3D Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      pr.mesh.position.x = mapTo3DX(pr.x);
      pr.mesh.position.z = mapTo3DZ(pr.y);

      if (pr.isRocket && Math.random() < 0.65) {
        spawnParticles3D(pr.x, pr.y, 2.2, 0xe2e8f0, 1, 3);
      }

      if (pr.life <= 0 || collidesObstacle(pr.x, pr.y, pr.r * 0.7)) {
        if (pr.isRocket) {
          explodeRocket(pr.x, pr.y, pr.dmg, pr.blastRadius);
        } else {
          if (pr.friendly) {
            // Friendly bullets/arrows/flames/lasers can also damage & break trees and barrels!
            for (const o of mapProps.obstacles) {
              if ((o.type === 'tree' || o.type === 'deadTree' || o.type === 'barrel') && !o.broken && !o.skippedOnMobile) {
                if (Math.hypot(o.x - pr.x, o.y - pr.y) < (o.r || 20) + pr.r + 10) {
                  hitDestructibleProp(o, pr.x - pr.vx * 0.05, pr.y - pr.vy * 0.05, 1, 1);
                  break;
                }
              }
            }
          }
          spawnParticles3D(pr.x, pr.y, 2.0, pr.friendly ? 0xfde047 : pr.hex || 0xa3e635, 5, 7);
        }
        entityGroup.remove(pr.mesh);
        projectiles.splice(i, 1);
        continue;
      }

      if (pr.friendly) {
        let remove = false;
        for (const e of enemies) {
          if (pr.hitSet.has(e)) continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) < e.r + pr.r) {
            if (pr.isRocket) {
              explodeRocket(pr.x, pr.y, pr.dmg, pr.blastRadius);
              remove = true;
              break;
            }
            pr.hitSet.add(e);
            damageEnemy(e, pr.dmg, pr.vx * 0.18, pr.vy * 0.18);
            if (pr.pierce > 0) pr.pierce--;
            else { remove = true; break; }
          }
        }
        if (remove) {
          entityGroup.remove(pr.mesh);
          projectiles.splice(i, 1);
        }
      } else {
        for (const p of activePlayers) {
          if (Math.hypot(p.x - pr.x, p.y - pr.y) < p.r + pr.r && p.zHeight < 2.2) {
            hurtActor(p, pr.dmg, '방사능 에너지탄에 맞았습니다.');
            entityGroup.remove(pr.mesh);
            projectiles.splice(i, 1);
            break;
          }
        }
      }
    }

    // Update Swing Effects, Particles, Floating Texts
    for (let i = swingEffects3D.length - 1; i >= 0; i--) {
      const s = swingEffects3D[i];
      s.life -= dt;
      const ratio = Math.max(0, s.life / s.maxLife);
      s.mesh.material.opacity = ratio * 0.85;
      if (s.expand) s.mesh.scale.setScalar(1 + (1 - ratio) * (s.expand - 1));
      if (s.life <= 0) {
        entityGroup.remove(s.mesh);
        disposeEffectMesh(s.mesh);
        swingEffects3D.splice(i, 1);
      }
    }
    for (let i = particles3D.length - 1; i >= 0; i--) {
      const p = particles3D[i];
      p.life -= dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 20 * dt;
      if (p.mesh.position.y < 0.2) p.mesh.position.y = 0.2;
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
      if (p.life <= 0) {
        entityGroup.remove(p.mesh);
        particles3D.splice(i, 1);
      }
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const t = floatingTexts[i];
      t.y += dt * 3.8;
      t.life -= dt;
      if (t.life <= 0) floatingTexts.splice(i, 1);
    }

    syncPlayerMesh(player);
    if (player2) syncPlayerMesh(player2);
    updateCamera3D(dt);
    animateWorldAtmosphere(dt, radLevel1);

    // Host broadcasts 20Hz snapshot to online guest
    if (netRole === 'host' && OnlineNet.isConnected()) {
      netSyncTimer += dt;
      if (netSyncTimer >= 0.05) {
        netSyncTimer = 0;
        broadcastHostSnapshot();
      }
    }

    const vigAlpha = Math.max(radLevel1 * 0.55, player.rad > 55 ? ((player.rad - 55) / 45) * 0.65 : 0);
    radVignetteEl.style.opacity = vigAlpha.toFixed(2);

    // Throttle DOM HUD updates to 10Hz to prevent browser layout thrashing!
    hudUpdateTimer += dt;
    if (hudUpdateTimer >= 0.1) {
      hudUpdateTimer = 0;
      updateHud();
    }
  }

  function spawnEnemyOrb(x, y, angle, speed, dmg, hex) {
    const mesh = new THREE.Mesh(sharedEnemyOrbGeo, getBasicMat(hex));
    mesh.position.set(mapTo3DX(x), 2.1, mapTo3DZ(y));
    entityGroup.add(mesh);
    projectiles.push({
      friendly: false,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 8,
      dmg,
      life: 2.1,
      hex,
      mesh,
    });
  }

  // ==================== 2D OVERLAY & HUD & MINIMAP ====================
  const projVec = new THREE.Vector3();
  function projectToScreen(x, y, z) {
    projVec.set(x, y, z).project(camera);
    if (projVec.z > 1) return null;
    return {
      x: (projVec.x * 0.5 + 0.5) * overlayCanvas.width,
      y: (-projVec.y * 0.5 + 0.5) * overlayCanvas.height,
    };
  }

  function render2DOverlay() {
    octx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    const local = getLocalPlayer();
    if (!local || state === 'title') return;

    // Bow Charge Ring
    if (local.chargingBow && local.bowCharge > 0.05) {
      const sp = projectToScreen(mapTo3DX(local.x), 2.2 + local.zHeight, mapTo3DZ(local.y));
      if (sp) {
        octx.strokeStyle = local.bowCharge >= 0.76 ? '#facc15' : '#38bdf8';
        octx.lineWidth = 4;
        octx.beginPath();
        octx.arc(sp.x, sp.y, 32, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * local.bowCharge);
        octx.stroke();
      }
    }

    // 1P / 2P Overhead Name & Revive Tags in Multiplayer
    octx.textAlign = 'center';
    if (player2) {
      for (const p of getAllPlayers()) {
        const sp = projectToScreen(mapTo3DX(p.x), 4.7 + p.zHeight, mapTo3DZ(p.y));
        if (!sp) continue;
        octx.font = '800 13px "Malgun Gothic", sans-serif';
        const tag = p.downed
          ? (p.reviveProgress > 0 ? `❤️ 살리는 중 ${Math.round(p.reviveProgress * 100)}%` : `⚠️ ${p.label} 쓰러짐!`)
          : p.label;
        octx.fillStyle = '#0f172a';
        octx.fillText(tag, sp.x + 1.5, sp.y + 1.5);
        octx.fillStyle = p.downed ? '#fde047' : p.isP2 ? '#fdba74' : '#7dd3fc';
        octx.fillText(tag, sp.x, sp.y);
      }
    }

    // Enemy & Boss Core HP bars
    for (const e of enemies) {
      if (e.isBoss) {
        if (Math.hypot(e.x - local.x, e.y - local.y) > 760) continue;
        const sp = projectToScreen(mapTo3DX(e.x), 11.6, mapTo3DZ(e.y));
        if (!sp) continue;
        octx.font = '800 15px "Malgun Gothic", sans-serif';
        const label = e.enraged ? `🔥 ${e.name}` : e.name;
        octx.fillStyle = '#0f172a';
        octx.fillText(label, sp.x + 1.5, sp.y + 1.5);
        octx.fillStyle = e.enraged ? '#f87171' : '#fef08a';
        octx.fillText(label, sp.x, sp.y);
        continue;
      }
      if (!e.isCore && e.hp >= e.maxHp) continue;
      if (Math.hypot(e.x - local.x, e.y - local.y) > 680) continue;
      const sp = projectToScreen(mapTo3DX(e.x), e.isCore ? 12.2 : 4.6, mapTo3DZ(e.y));
      if (!sp) continue;

      if (e.isCore) {
        octx.font = '800 14px "Malgun Gothic", sans-serif';
        octx.fillStyle = '#0f172a';
        octx.fillText(e.name, sp.x + 1.5, sp.y - 12.5);
        octx.fillStyle = '#fef08a';
        octx.fillText(e.name, sp.x, sp.y - 14);
        octx.fillStyle = 'rgba(15,23,42,0.85)';
        octx.fillRect(sp.x - 56, sp.y - 6, 112, 11);
        octx.fillStyle = '#a3e635';
        octx.fillRect(sp.x - 54, sp.y - 4, 108 * Math.max(0, e.hp / e.maxHp), 7);
      } else {
        octx.fillStyle = 'rgba(15,23,42,0.8)';
        octx.fillRect(sp.x - 24, sp.y - 4, 48, 6);
        octx.fillStyle = '#ef4444';
        octx.fillRect(sp.x - 23, sp.y - 3, 46 * Math.max(0, e.hp / e.maxHp), 4);
      }
    }

    for (const t of floatingTexts) {
      const sp = projectToScreen(t.x, t.y, t.z);
      if (!sp) continue;
      octx.globalAlpha = Math.max(0, t.life / t.maxLife);
      octx.font = `800 ${t.size}px "Malgun Gothic", sans-serif`;
      octx.fillStyle = '#0f172a';
      octx.fillText(t.text, sp.x + 1.5, sp.y + 1.5);
      octx.fillStyle = t.color;
      octx.fillText(t.text, sp.x, sp.y);
    }
    octx.globalAlpha = 1;
  }

  function updateHud() {
    const local = getLocalPlayer();
    if (!local || !player) return;

    hpBar.style.width = `${(local.hp / local.maxHp) * 100}%`;
    hpText.textContent = `${Math.ceil(local.hp)}/${local.maxHp}`;
    hungerBar.style.width = `${(local.hunger / local.maxHunger) * 100}%`;
    hungerText.textContent = `${Math.ceil(local.hunger)}/${local.maxHunger}`;
    radBar.style.width = `${local.rad}%`;
    radText.textContent = `${Math.floor(local.rad)}%`;
    suitBar.style.width = `${local.hazmat}%`;
    suitText.textContent = local.hazmat > 0 ? `${Math.ceil(local.hazmat)}%` : '미착용';

    // Partner HUD (2P or Host on Guest's screen)
    const partner = netRole === 'guest' ? player : player2;
    if (partner) {
      p2HudEl.classList.remove('hidden');
      p2WeaponLabelEl.textContent = partner.weaponIdx >= 0 ? `${WEAPONS[partner.weaponIdx].icon} ${WEAPONS[partner.weaponIdx].name}` : '맨손';
      p2HpBar.style.width = `${(partner.hp / partner.maxHp) * 100}%`;
      p2HpText.textContent = `${Math.ceil(partner.hp)}/${partner.maxHp}`;
      p2RadText.textContent = `☢️ ${Math.floor(partner.rad)}%`;
      p2SuitText.textContent = partner.hazmat > 0 ? `🦺 ${Math.ceil(partner.hazmat)}%` : '🦺 미착용';
      p2StateText.textContent = partner.downed ? '⚠️ 쓰러짐!' : '';
    } else {
      p2HudEl.classList.add('hidden');
    }

    const cityAlive = getCoreAlive('cityCore');
    const labAlive = getCoreAlive('labCore');
    const bossesLeft = getBossesAliveCount();
    const bossesDefeated = BOSS_DEFS.length - bossesLeft;
    missionCityEl.textContent = cityAlive ? '⬜ 폐도시 방사능 오염원 파괴' : '✅ 폐도시 방사능 오염원 정화 완료!';
    missionCityEl.classList.toggle('done', !cityAlive);
    missionLabEl.textContent = labAlive ? '⬜ 핵 실험실 원자로 파괴' : '✅ 핵 실험실 원자로 정화 완료!';
    missionLabEl.classList.toggle('done', !labAlive);
    missionBossEl.textContent = bossesLeft > 0
      ? `⬜ 👑 보스 4종 처치 (${bossesDefeated}/${BOSS_DEFS.length})`
      : '✅ 👑 모든 3D 보스 4종 처치 완료!';
    missionBossEl.classList.toggle('done', bossesLeft === 0);

    // Dynamic Boss HP Bar HUD (ONLY shows when player enters that Boss's territory!)
    let activeBoss = null;
    for (const e of enemies) {
      if (!e.isBoss) continue;
      if (isInBossTerritory(e, local.x, local.y)) {
        activeBoss = e;
        break;
      }
    }
    if (activeBoss) {
      bossHudEl.classList.remove('hidden');
      bossHudEl.classList.toggle('enraged', !!activeBoss.enraged);
      if (bossTitleTextEl) bossTitleTextEl.textContent = activeBoss.name;
      bossPhaseBadgeEl.textContent = activeBoss.enraged ? '🔥 2페이즈 광폭화' : '1페이즈';
      bossHpBarEl.style.width = `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%`;
      bossHpTextEl.textContent = `${Math.ceil(activeBoss.hp)} / ${activeBoss.maxHp}`;
    } else {
      bossHudEl.classList.add('hidden');
    }

    currentZoneEl.textContent = getZoneAt(local.x, local.y);
    radSpreadInfoEl.textContent = `☢️ 방사능 확산도: ${Math.round(radSpread * 100)}%`;

    for (const key of Object.keys(FOODS)) {
      const cnt = player.foods[key] || 0;
      const el = document.getElementById(`cnt-${key}`);
      if (el) el.textContent = cnt;
      const slot = document.querySelector(`.food-slot[data-food="${key}"]`);
      if (slot) slot.classList.toggle('empty', cnt <= 0);
    }

    const lvlIds = [
      'lvl-sword', 'lvl-spear', 'lvl-bow', 'lvl-shotgun', 'lvl-rifle', 'lvl-sniper', 'lvl-bazooka',
      'lvl-axe', 'lvl-flamethrower', 'lvl-laser', 'lvl-hammer', 'lvl-minigun',
    ];
    let anyCraftable = false;
    document.querySelectorAll('.weapon-slot').forEach((slot, i) => {
      const owned = player.craftedWeapons[i];
      const craftable = canCraftWeapon(i);
      if (craftable) anyCraftable = true;
      slot.classList.toggle('locked', !owned);
      slot.classList.toggle('can-craft', craftable);
      slot.classList.toggle('active', i === local.weaponIdx);
      const lbl = document.getElementById(lvlIds[i]);
      if (lbl) lbl.textContent = owned ? `Lv.${player.weaponLevels[i]}` : craftable ? '제작!' : '🔒';
    });

    woodCountEl.textContent = player.wood;
    scrapCountEl.textContent = player.scrap;
    craftBtn.classList.toggle('ready', anyCraftable || (player.scrap >= 4 && local.hazmat < 99));

    if (local.weaponIdx < 0) {
      upgradeCostLabel.textContent = '맨손';
      upgradeBtn.classList.remove('ready');
    } else {
      const curLvl = player.weaponLevels[local.weaponIdx];
      const cost = curLvl * 3;
      if (curLvl >= 5) {
        upgradeCostLabel.textContent = 'MAX';
        upgradeBtn.classList.remove('ready');
      } else {
        upgradeCostLabel.textContent = `강화 (${cost})`;
        upgradeBtn.classList.toggle('ready', player.scrap >= cost);
      }
    }

    hazmatBtn.classList.toggle('wearing', local.hazmat > 0);
    hazmatBtn.classList.toggle('ready', player.scrap >= 4 && local.hazmat < 99);
    hazmatCostLabel.textContent = local.hazmat >= 99 ? '착용중 100%' : local.hazmat > 0 ? '수리 (4)' : '제작 (4)';

    let buffsHtml = '';
    if (local.hazmat > 0) buffsHtml += `<span class="buff-chip">🦺 방호복 보호중 (${Math.ceil(local.hazmat)}%)</span>`;
    if (local.atkBuff > 0) buffsHtml += `<span class="buff-chip">🥩 공격력↑ ${Math.ceil(local.atkBuff)}초</span>`;
    if (local.spdBuff > 0) buffsHtml += `<span class="buff-chip">🐙 이동속도↑ ${Math.ceil(local.spdBuff)}초</span>`;
    if (buffsHtml !== lastBuffsHtml) {
      lastBuffsHtml = buffsHtml;
      buffBarEl.innerHTML = buffsHtml;
    }
  }

  function renderBlueprintMap(targetCtx, w, h, detailed = false) {
    const sx = w / WORLD_W;
    const sy = h / WORLD_H;

    targetCtx.save();
    targetCtx.fillStyle = '#0c4a6e';
    targetCtx.fillRect(0, 0, w, h);
    targetCtx.scale(sx, sy);

    targetCtx.beginPath();
    ISLAND_POLY.forEach((p, idx) => (idx === 0 ? targetCtx.moveTo(p.x, p.y) : targetCtx.lineTo(p.x, p.y)));
    targetCtx.closePath();
    targetCtx.fillStyle = '#4d7c43';
    targetCtx.fill();
    targetCtx.strokeStyle = '#e2c792';
    targetCtx.lineWidth = 24;
    targetCtx.lineJoin = 'round';
    targetCtx.stroke();

    targetCtx.fillStyle = '#52525b';
    targetCtx.beginPath();
    targetCtx.ellipse(ZONES.ruinedCity.x, ZONES.ruinedCity.y, ZONES.ruinedCity.rx, ZONES.ruinedCity.ry, 0, 0, Math.PI * 2);
    targetCtx.fill();

    targetCtx.fillStyle = '#5c6b3c';
    targetCtx.beginPath();
    targetCtx.ellipse(ZONES.radZone.x, ZONES.radZone.y, ZONES.radZone.rx, ZONES.radZone.ry, 0, 0, Math.PI * 2);
    targetCtx.fill();

    targetCtx.fillStyle = '#475569';
    targetCtx.beginPath();
    targetCtx.ellipse(ZONES.nuclearLab.x, ZONES.nuclearLab.y, ZONES.nuclearLab.rx, ZONES.nuclearLab.ry, 0, 0, Math.PI * 2);
    targetCtx.fill();

    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';
    for (let i = 0; i < RIVER_CURVE.length - 1; i++) {
      const a = RIVER_CURVE[i];
      const b = RIVER_CURVE[i + 1];
      targetCtx.beginPath();
      targetCtx.moveTo(a.x, a.y);
      targetCtx.lineTo(b.x, b.y);
      targetCtx.strokeStyle = '#0284c7';
      targetCtx.lineWidth = a.r + b.r + 10;
      targetCtx.stroke();
    }
    for (const b of BRIDGES) {
      targetCtx.save();
      targetCtx.translate(b.x, b.y);
      targetCtx.rotate(b.angle);
      targetCtx.fillStyle = '#b45309';
      targetCtx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      targetCtx.restore();
    }

    const cityAlive = getCoreAlive('cityCore');
    const labAlive = getCoreAlive('labCore');
    if (cityAlive) {
      const r = 460 + radSpread * 720;
      targetCtx.fillStyle = 'rgba(132, 204, 22, 0.28)';
      targetCtx.beginPath();
      targetCtx.arc(ZONES.ruinedCity.corePos.x, ZONES.ruinedCity.corePos.y, r, 0, Math.PI * 2);
      targetCtx.fill();
    }
    if (labAlive) {
      const r = 500 + radSpread * 800;
      targetCtx.fillStyle = 'rgba(163, 230, 53, 0.32)';
      targetCtx.beginPath();
      targetCtx.arc(ZONES.nuclearLab.corePos.x, ZONES.nuclearLab.corePos.y, r, 0, Math.PI * 2);
      targetCtx.fill();
    }

    targetCtx.fillStyle = '#facc15';
    targetCtx.beginPath();
    targetCtx.arc(ZONES.base.x, ZONES.base.y, 95, 0, Math.PI * 2);
    targetCtx.fill();

    targetCtx.fillStyle = '#ef4444';
    if (cityAlive) {
      targetCtx.beginPath();
      targetCtx.arc(ZONES.ruinedCity.corePos.x, ZONES.ruinedCity.corePos.y, 75, 0, Math.PI * 2);
      targetCtx.fill();
    }
    if (labAlive) {
      targetCtx.beginPath();
      targetCtx.arc(ZONES.nuclearLab.corePos.x, ZONES.nuclearLab.corePos.y, 82, 0, Math.PI * 2);
      targetCtx.fill();
    }

    // All 4 Giant Boss Markers live on Minimap & Big Map!
    for (const bEnt of enemies) {
      if (!bEnt.isBoss) continue;
      targetCtx.fillStyle = bEnt.enraged ? '#ef4444' : (bEnt.mapColor || '#a855f7');
      targetCtx.strokeStyle = '#fef08a';
      targetCtx.lineWidth = 36;
      targetCtx.beginPath();
      targetCtx.arc(bEnt.x, bEnt.y, 96, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      if (detailed && bEnt.shortIcon) {
        targetCtx.font = '140px sans-serif';
        targetCtx.textAlign = 'center';
        targetCtx.textBaseline = 'middle';
        targetCtx.fillText(bEnt.shortIcon, bEnt.x, bEnt.y - 140);
      }
    }

    targetCtx.textAlign = 'center';
    targetCtx.textBaseline = 'alphabetic';
    targetCtx.fillStyle = '#ffffff';
    targetCtx.font = detailed ? '800 135px "Malgun Gothic", sans-serif' : '800 155px "Malgun Gothic", sans-serif';
    targetCtx.fillText('바다', 320, 1180);
    targetCtx.fillText('강', 1020, 2540);
    targetCtx.fillText('폐도시', ZONES.ruinedCity.x, ZONES.ruinedCity.y + 185);
    targetCtx.fillText('방사능', ZONES.radZone.x, ZONES.radZone.y + 50);
    targetCtx.fillText('핵실험실', ZONES.nuclearLab.x, ZONES.nuclearLab.y + 230);
    if (detailed) {
      targetCtx.fillStyle = '#fef08a';
      targetCtx.font = '800 110px "Malgun Gothic", sans-serif';
      targetCtx.fillText('집(기지)', ZONES.base.x + 120, ZONES.base.y - 125);
    }

    if (player) {
      targetCtx.fillStyle = '#38bdf8';
      targetCtx.strokeStyle = '#ffffff';
      targetCtx.lineWidth = 36;
      targetCtx.beginPath();
      targetCtx.arc(player.x, player.y, 82, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
    }
    if (player2) {
      targetCtx.fillStyle = '#f97316';
      targetCtx.strokeStyle = '#ffffff';
      targetCtx.lineWidth = 36;
      targetCtx.beginPath();
      targetCtx.arc(player2.x, player2.y, 82, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
    }
    targetCtx.restore();
  }

  // ==================== ANIMATION LOOP ====================
  let lastTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    try {
      if (state === 'title') {
        gameTime += dt;
        const a = gameTime * 0.14;
        camera.position.set(Math.sin(a) * 185, 96, Math.cos(a) * 205);
        camera.lookAt(8, 0, 8);
        animateWorldAtmosphere(dt, 0.08);
      } else if (state === 'playing') {
        update(dt);
      }

      renderer.render(scene, camera);
      render2DOverlay();

      if (player) {
        minimapUpdateTimer += dt;
        if (minimapUpdateTimer >= 0.12) {
          minimapUpdateTimer = 0;
          renderBlueprintMap(miniCtx, miniCanvas.width, miniCanvas.height, false);
          if (state === 'map') {
            renderBlueprintMap(bigMapCtx, bigMapCanvas.width, bigMapCanvas.height, true);
          }
        }
      }
    } catch (err) {
      console.error('Frame error:', err);
    }
  }
  requestAnimationFrame(animate);

  // ==================== INPUT & UI EVENTS ====================
  function toggleCameraMode() {
    camMode = camMode === 0 ? 1 : 0;
    showToast(camMode === 0 ? '🎥 3D 액션 뷰로 전환했습니다.' : '🎥 가까운 3D 숄더뷰로 전환했습니다!', 'good');
  }

  function cycleWeaponFor(actor, dir = 1) {
    if (!actor || !player) return;
    const owned = WEAPONS.map((_, i) => i).filter((i) => player.craftedWeapons[i]);
    if (owned.length === 0) {
      if (!actor.isP2) showToast('🛠️ 제작한 무기가 없습니다! B 키를 눌러 무기를 제작해 보세요!', 'warn');
      return;
    }
    const curPos = owned.indexOf(actor.weaponIdx);
    const nextIdx = owned[(curPos + dir + owned.length) % owned.length];
    selectWeaponFor(actor, nextIdx);
  }

  window.addEventListener('keydown', (e) => {
    // Allow typing inside room code input cleanly
    if (document.activeElement === inputRoomCodeEl) return;
    keys[e.code] = true;

    if (e.code === 'KeyB' && (state === 'playing' || state === 'craft')) {
      toggleCraftModal();
    } else if (e.code === 'KeyM' && (state === 'playing' || state === 'map')) {
      toggleBigMap();
    } else if ((e.code === 'Escape' || e.code === 'KeyP') && (state === 'playing' || state === 'paused' || state === 'map' || state === 'craft')) {
      if (state === 'map') toggleBigMap();
      else if (state === 'craft') toggleCraftModal();
      else togglePause();
    } else if (state === 'playing') {
      // 1P / Local Guest Controls (12 Weapons: 1~9, 0, -, =)
      if (e.code === 'Digit1') selectWeapon(0);
      if (e.code === 'Digit2') selectWeapon(1);
      if (e.code === 'Digit3') selectWeapon(2);
      if (e.code === 'Digit4') selectWeapon(3);
      if (e.code === 'Digit5') selectWeapon(4);
      if (e.code === 'Digit6') selectWeapon(5);
      if (e.code === 'Digit7') selectWeapon(6);
      if (e.code === 'Digit8') selectWeapon(7);
      if (e.code === 'Digit9') selectWeapon(8);
      if (e.code === 'Digit0') selectWeapon(9);
      if (e.code === 'Minus') selectWeapon(10);
      if (e.code === 'Equal') selectWeapon(11);
      if (e.code === 'Tab') {
        e.preventDefault();
        cycleWeaponFor(getLocalPlayer(), 1);
      }
      if (e.code === 'KeyZ') eatFood('bread');
      if (e.code === 'KeyX') eatFood('beef');
      if (e.code === 'KeyC') eatFood('octopus');
      if (e.code === 'KeyF') eatFood('berry');
      if (e.code === 'KeyE') upgradeCurrentWeapon();
      if (e.code === 'KeyH') craftOrRepairHazmat();
      if (e.code === 'KeyV') toggleCameraMode();

      if (e.code === 'ShiftLeft' || (playMode !== 'coop' && e.code === 'ShiftRight')) {
        if (netRole === 'guest') {
          OnlineNet.send({ type: 'action', action: 'dash' });
        } else {
          let f = 0, r = 0;
          if (keys['KeyW']) f += 1;
          if (keys['KeyS']) f -= 1;
          if (keys['KeyD']) r += 1;
          if (keys['KeyA']) r -= 1;
          triggerDashFor(player, -Math.sin(camYaw) * f + Math.cos(camYaw) * r, -Math.cos(camYaw) * f - Math.sin(camYaw) * r);
        }
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (netRole === 'guest') {
          OnlineNet.send({ type: 'action', action: 'jump' });
        } else if (player && player.zHeight <= 0.05 && !player.downed) {
          player.vz = 12.2;
          SoundFX.dash();
        }
      }

      // 2P Local Co-op Dedicated Controls!
      if (playMode === 'coop' && player2) {
        if (e.code === 'ControlRight' || e.code === 'Slash') {
          if (player2.zHeight <= 0.05 && !player2.downed) {
            player2.vz = 12.2;
            SoundFX.dash();
          }
        }
        if (e.code === 'ShiftRight') {
          let f = 0, r = 0;
          if (keys['ArrowUp']) f += 1;
          if (keys['ArrowDown']) f -= 1;
          if (keys['ArrowRight']) r += 1;
          if (keys['ArrowLeft']) r -= 1;
          triggerDashFor(player2, -Math.sin(camYaw) * f + Math.cos(camYaw) * r, -Math.cos(camYaw) * f - Math.sin(camYaw) * r);
        }
        if (e.code === 'Comma') cycleWeaponFor(player2, -1);
        if (e.code === 'Period') cycleWeaponFor(player2, 1);
        if (e.code === 'Numpad1') selectWeaponFor(player2, 0, true);
        if (e.code === 'Numpad2') selectWeaponFor(player2, 1, true);
        if (e.code === 'Numpad3') selectWeaponFor(player2, 2, true);
        if (e.code === 'Numpad4') selectWeaponFor(player2, 3, true);
        if (e.code === 'Numpad5') selectWeaponFor(player2, 4, true);
        if (e.code === 'Numpad6') selectWeaponFor(player2, 5, true);
        if (e.code === 'Numpad7') selectWeaponFor(player2, 6, true);
        if (e.code === 'KeyL' || e.code === 'NumpadAdd') smartEatForP2();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  renderer.domElement.addEventListener('mousemove', (e) => {
    ndcMouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    ndcMouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    if (rightDragging && state === 'playing') {
      const dx = e.clientX - lastDragX;
      camYaw -= dx * 0.007;
      lastDragX = e.clientX;
    }
  });

  renderer.domElement.addEventListener('mousedown', (e) => {
    if (state !== 'playing') return;
    if (e.button === 2) {
      rightDragging = true;
      lastDragX = e.clientX;
      return;
    }
    if (e.button !== 0) return;
    mouseDown = true;
    if (netRole === 'guest') return;
    if (player.weaponIdx < 0 || WEAPONS[player.weaponIdx].id !== 'bow') {
      performAttackFor(player, 0);
    } else {
      player.chargingBow = true;
      player.bowCharge = 0;
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 2) {
      rightDragging = false;
      return;
    }
    if (e.button !== 0) return;
    if (state === 'playing' && netRole !== 'guest' && player && player.chargingBow) {
      performAttackFor(player, player.bowCharge);
      player.chargingBow = false;
      player.bowCharge = 0;
    }
    mouseDown = false;
  });

  renderer.domElement.addEventListener('wheel', (e) => {
    if (state !== 'playing' || camMode !== 0) return;
    camDist = Math.max(18, Math.min(54, camDist + e.deltaY * 0.02));
  }, { passive: true });

  // ==================== MOBILE MULTI-TOUCH CONTROLS ====================
  btnTouchToggle.addEventListener('click', () => {
    touchMode = !touchMode;
    applyTouchModeUI();
    showToast(touchMode ? '📱 모바일 터치패드를 켰습니다! (자동 조준 활성화)' : '🖱️ PC 마우스/키보드 조작으로 전환했습니다.', 'good');
  });

  function updateJoystickFromTouch(touch) {
    const rect = joyBaseEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = touch.clientX - cx;
    let dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyKnobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    joyInput.x = dx / maxR;
    joyInput.y = dy / maxR;
  }

  function resetJoystick() {
    joyTouchId = null;
    joyInput.x = 0;
    joyInput.y = 0;
    joyKnobEl.style.transform = 'translate(0px, 0px)';
  }

  joyBaseEl.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (!touchMode) { touchMode = true; applyTouchModeUI(); }
    if (joyTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      updateJoystickFromTouch(t);
    }
  }, { passive: false });

  joyBaseEl.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        updateJoystickFromTouch(t);
        break;
      }
    }
  }, { passive: false });

  joyBaseEl.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) resetJoystick();
    }
  });
  joyBaseEl.addEventListener('touchcancel', resetJoystick);

  // Touch Attack Button (supports hold auto-fire & hold-release Bow charge!)
  touchAttackBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (state !== 'playing') return;
    touchAttackDown = true;
    touchAttackBtn.classList.add('pressed');
    if (netRole !== 'guest' && player && !player.downed) {
      if (player.weaponIdx < 0 || WEAPONS[player.weaponIdx].id !== 'bow') {
        performAttackFor(player, 0);
      } else {
        player.chargingBow = true;
        player.bowCharge = 0;
      }
    }
  }, { passive: false });

  function releaseTouchAttack() {
    touchAttackBtn.classList.remove('pressed');
    if (state === 'playing' && netRole !== 'guest' && player && player.chargingBow) {
      performAttackFor(player, player.bowCharge);
      player.chargingBow = false;
      player.bowCharge = 0;
    }
    touchAttackDown = false;
  }
  touchAttackBtn.addEventListener('touchend', releaseTouchAttack);
  touchAttackBtn.addEventListener('touchcancel', releaseTouchAttack);

  // Touch Jump Button
  touchJumpBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (state !== 'playing') return;
    touchJumpBtn.classList.add('pressed');
    if (netRole === 'guest') {
      OnlineNet.send({ type: 'action', action: 'jump' });
    } else if (player && player.zHeight <= 0.05 && !player.downed) {
      player.vz = 12.2;
      SoundFX.dash();
    }
  }, { passive: false });
  touchJumpBtn.addEventListener('touchend', () => touchJumpBtn.classList.remove('pressed'));
  touchJumpBtn.addEventListener('touchcancel', () => touchJumpBtn.classList.remove('pressed'));

  // Touch Dash Button
  touchDashBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (state !== 'playing') return;
    touchDashBtn.classList.add('pressed');
    if (netRole === 'guest') {
      OnlineNet.send({ type: 'action', action: 'dash' });
    } else if (player) {
      const f = -joyInput.y;
      const r = joyInput.x;
      triggerDashFor(player, -Math.sin(camYaw) * f + Math.cos(camYaw) * r, -Math.cos(camYaw) * f - Math.sin(camYaw) * r);
    }
  }, { passive: false });
  touchDashBtn.addEventListener('touchend', () => touchDashBtn.classList.remove('pressed'));
  touchDashBtn.addEventListener('touchcancel', () => touchDashBtn.classList.remove('pressed'));

  // Swipe anywhere on 3D Canvas to rotate 3D camera on phones!
  renderer.domElement.addEventListener('touchstart', (e) => {
    if (state !== 'playing') return;
    if (!touchMode) { touchMode = true; applyTouchModeUI(); }
    if (camTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      camTouchId = t.identifier;
      lastCamTouchX = t.clientX;
    }
  }, { passive: true });

  renderer.domElement.addEventListener('touchmove', (e) => {
    if (state !== 'playing') return;
    for (const t of e.changedTouches) {
      if (t.identifier === camTouchId) {
        const dx = t.clientX - lastCamTouchX;
        camYaw -= dx * 0.008;
        lastCamTouchX = t.clientX;
        break;
      }
    }
  }, { passive: true });

  renderer.domElement.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === camTouchId) camTouchId = null;
    }
  });
  renderer.domElement.addEventListener('touchcancel', () => { camTouchId = null; });

  // ==================== TITLE SCREEN & ONLINE EVENTS ====================
  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      playMode = btn.dataset.mode;
      coopHintEl.classList.toggle('hidden', playMode !== 'coop');
      onlinePanelEl.classList.toggle('hidden', playMode !== 'online');
      if (playMode === 'online' && OnlineNet.prewarm) OnlineNet.prewarm();
    });
  });

  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedDiff = btn.dataset.diff;
    });
  });

  function launchGame(saveData = null) {
    titleEl.classList.add('hidden');
    hudEl.classList.remove('hidden');
    endModalEl.classList.add('hidden');
    pauseModalEl.classList.add('hidden');
    craftModalEl.classList.add('hidden');
    mapModalEl.classList.add('hidden');
    initGame(saveData);
    state = 'playing';
  }

  document.getElementById('btn-start').addEventListener('click', () => {
    if (playMode === 'online') {
      onlineStatusEl.textContent = '☝️ 위에서 [방 만들기] 또는 [방 참가]를 눌러주세요!';
      return;
    }
    OnlineNet.disconnect();
    netRole = null;
    roomBadgeEl.classList.add('hidden');
    launchGame(null);
  });

  document.getElementById('btn-continue').addEventListener('click', () => {
    const saved = SaveSystem.load();
    if (!saved) return;
    OnlineNet.disconnect();
    netRole = null;
    roomBadgeEl.classList.add('hidden');
    launchGame(saved);
  });

  clearSaveBtn.addEventListener('click', () => {
    SaveSystem.clear();
    refreshTitleSaveUI();
    showToast('🗑️ 저장된 기록을 삭제했습니다.', 'warn');
  });

  // Online Host Room
  document.getElementById('btn-host-online').addEventListener('click', () => {
    onlineStatusEl.textContent = '⏳ 1/2 온라인 방을 생성하는 중...';
    playMode = 'online';
    netRole = 'host';
    OnlineNet.hostRoom({
      onStatus(msg) {
        onlineStatusEl.textContent = msg;
      },
      onReady(code) {
        roomBadgeEl.classList.remove('hidden');
        roomCodeDisplayEl.textContent = code;
        roomStatusTextEl.textContent = '(친구 대기중...)';
        launchGame(null);
        showToast(`🌐 방 [ ${code} ] 생성 완료! 위 "🔗 초대 링크"를 친구에게 보내면 바로 접속돼요!`, 'good');
      },
      onGuestJoin() {
        roomStatusTextEl.textContent = '(2P 연결됨 ✅)';
        spawnPlayer2(player.x + 36, player.y + 12);
        showToast('🎉 친구(2P)가 온라인으로 섬에 합류했습니다!', 'good');
        broadcastHostSnapshot();
      },
      onData(msg) {
        if (!player2 || state !== 'playing') return;
        if (msg.type === 'input') {
          remoteGuestInput = msg;
        } else if (msg.type === 'action') {
          if (msg.action === 'jump' && player2.zHeight <= 0.05 && !player2.downed) {
            player2.vz = 12.2;
            SoundFX.dash();
          } else if (msg.action === 'dash') {
            triggerDashFor(player2, remoteGuestInput.mx, remoteGuestInput.my);
          } else if (msg.action === 'selectWeapon') {
            selectWeaponFor(player2, msg.idx, true);
          } else if (msg.action === 'craftWeapon') {
            craftWeapon(msg.idx, player2);
          } else if (msg.action === 'upgradeWeapon') {
            upgradeWeaponByIndex(msg.idx);
          } else if (msg.action === 'hazmat') {
            craftOrRepairHazmat();
          } else if (msg.action === 'eatFood') {
            eatFoodFor(player2, msg.key);
          }
        }
      },
      onClose() {
        roomStatusTextEl.textContent = '(2P 연결 끊김)';
        if (player2) {
          entityGroup.remove(player2.model.root);
          player2 = null;
        }
        p2HudEl.classList.add('hidden');
        showToast('⚠️ 2P 친구의 연결이 끊어졌습니다.', 'warn');
      },
      onError(errMsg) {
        onlineStatusEl.textContent = '❌ ' + errMsg + ' (같은 PC 2인 협동 모드는 인터넷 없이 바로 됩니다!)';
        netRole = null;
      },
    });
  });

  // Online Join Room
  function startJoinOnline(code) {
    const clean = String(code || '').trim();
    if (!clean) {
      onlineStatusEl.textContent = '⚠️ 호스트 친구가 알려준 4자리 방 코드를 입력해 주세요!';
      return;
    }
    onlineStatusEl.textContent = `⏳ 1/3 방 [ ${clean} ] 찾는 중...`;
    playMode = 'online';
    netRole = 'guest';
    OnlineNet.joinRoom(clean, {
      onStatus(msg) {
        onlineStatusEl.textContent = msg;
      },
      onConnected(joinedCode) {
        roomBadgeEl.classList.remove('hidden');
        roomCodeDisplayEl.textContent = joinedCode;
        roomStatusTextEl.textContent = '(호스트 연결됨 ✅)';
        launchGame(null);
        showToast(`🌐 방 [ ${joinedCode} ] 에 2P로 빠르게 참가했습니다!`, 'good');
      },
      onData(msg) {
        if (msg.type === 'state') {
          applyGuestSnapshot(msg);
        } else if (msg.type === 'end') {
          stats = msg.stats || stats;
          gameTime = msg.gameTime || gameTime;
          triggerEnd(msg.victory, msg.reason);
        }
      },
      onClose() {
        showToast('⚠️ 호스트와의 연결이 종료되었습니다.', 'warn');
      },
      onError(errMsg) {
        onlineStatusEl.textContent = '❌ ' + errMsg;
        netRole = null;
      },
    });
  }

  document.getElementById('btn-join-online').addEventListener('click', () => {
    startJoinOnline(inputRoomCodeEl.value);
  });
  inputRoomCodeEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') startJoinOnline(inputRoomCodeEl.value);
  });

  // 1-Click Invite Link Copy Button
  const copyInviteBtn = document.getElementById('btn-copy-invite');
  if (copyInviteBtn) {
    copyInviteBtn.addEventListener('click', () => {
      const code = OnlineNet.getRoomCode();
      if (!code) return;
      const baseUrl = window.location.href.split('?')[0];
      const inviteUrl = `${baseUrl}?room=${code}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(inviteUrl).then(() => {
          showToast(`🔗 초대 링크 복사 완료! 친구가 열면 방 [${code}]에 자동 접속됩니다!`, 'good');
        }).catch(() => {
          showToast(`방 코드: ${code} (주소 뒤에 ?room=${code})`, 'good');
        });
      } else {
        showToast(`방 코드: ${code} (주소 뒤에 ?room=${code})`, 'good');
      }
    });
  }

  // Auto-join immediately if opened via ?room=XXXX invite link!
  try {
    const params = new URLSearchParams(window.location.search);
    const autoRoom = params.get('room');
    if (autoRoom) {
      document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === 'online'));
      playMode = 'online';
      coopHintEl.classList.add('hidden');
      onlinePanelEl.classList.remove('hidden');
      inputRoomCodeEl.value = autoRoom;
      setTimeout(() => startJoinOnline(autoRoom), 300);
    }
  } catch {}

  // Hotbar & Crafting Events
  document.querySelectorAll('.weapon-slot').forEach((slot) => {
    slot.addEventListener('click', () => {
      const idx = Number(slot.dataset.weapon);
      if (!player) return;
      if (player.craftedWeapons[idx] || canCraftWeapon(idx)) {
        selectWeapon(idx);
      } else {
        toggleCraftModal();
      }
    });
  });

  document.querySelectorAll('.food-slot').forEach((slot) => {
    slot.addEventListener('click', () => eatFood(slot.dataset.food));
  });

  upgradeBtn.addEventListener('click', upgradeCurrentWeapon);
  hazmatBtn.addEventListener('click', craftOrRepairHazmat);
  craftBtn.addEventListener('click', toggleCraftModal);
  document.getElementById('btn-craft-top').addEventListener('click', toggleCraftModal);
  document.getElementById('btn-close-craft').addEventListener('click', toggleCraftModal);
  document.getElementById('btn-save-top').addEventListener('click', () => saveGame(true));
  document.getElementById('btn-save-pause').addEventListener('click', () => saveGame(true));

  function renderCraftModal() {
    const local = getLocalPlayer();
    if (!player || !local) return;
    craftWoodEl.textContent = player.wood;
    craftScrapEl.textContent = player.scrap;

    let html = '';
    WEAPONS.forEach((w, idx) => {
      const owned = player.craftedWeapons[idx];
      const lvl = player.weaponLevels[idx];
      const upgCost = lvl * 3;
      const canMake = canCraftWeapon(idx);
      const canUpg = owned && lvl < 5 && player.scrap >= upgCost;

      let buttonsHtml = '';
      if (!owned) {
        buttonsHtml = `<button class="craft-action-btn ${canMake ? 'can' : ''}" data-craft-weapon="${idx}">제작하기</button>`;
      } else {
        const isEq = local.weaponIdx === idx;
        buttonsHtml = `<div style="display:flex;gap:6px;">
          <button class="craft-action-btn equip" data-equip-weapon="${idx}">${isEq ? '장착중' : '장착'}</button>
          <button class="craft-action-btn ${canUpg ? 'can' : ''}" data-upg-weapon="${idx}">${lvl >= 5 ? 'MAX' : `강화 ⚙️${upgCost}`}</button>
        </div>`;
      }

      html += `
        <div class="craft-item ${owned ? 'owned' : ''}">
          <div class="craft-info">
            <div class="craft-emoji">${w.icon}</div>
            <div>
              <div class="craft-title">${w.name} ${owned ? `(Lv.${lvl})` : '🔒'}</div>
              <div class="craft-desc">${w.desc}</div>
              <div class="craft-recipe">${owned ? (lvl >= 5 ? '✨ 최대 강화 완료' : `다음 강화: ⚙️ 부품 ${upgCost}`) : `제작: ${formatRecipe(w.woodCost, w.scrapCost)}`}</div>
            </div>
          </div>
          ${buttonsHtml}
        </div>
      `;
    });

    const canSuit = player.scrap >= 4 && local.hazmat < 99;
    html += `
      <div class="craft-item ${local.hazmat > 0 ? 'owned' : ''}">
        <div class="craft-info">
          <div class="craft-emoji">🦺</div>
          <div>
            <div class="craft-title">방호복 ${local.hazmat > 0 ? `(${Math.ceil(local.hazmat)}%)` : '🔒'}</div>
            <div class="craft-desc">방사능 80% 차단 &amp; 받는 데미지 20% 감소 (멀티 시 팀원 동시 착용)</div>
            <div class="craft-recipe">제작/수리: ⚙️ 부품 4</div>
          </div>
        </div>
        <button class="craft-action-btn ${canSuit ? 'can' : ''}" id="craft-hazmat-modal-btn">
          ${local.hazmat >= 99 ? '100%' : local.hazmat > 0 ? '수리하기' : '제작하기'}
        </button>
      </div>
    `;

    craftListEl.innerHTML = html;

    craftListEl.querySelectorAll('[data-craft-weapon]').forEach((btn) => {
      btn.addEventListener('click', () => craftWeapon(Number(btn.dataset.craftWeapon)));
    });
    craftListEl.querySelectorAll('[data-equip-weapon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectWeapon(Number(btn.dataset.equipWeapon));
        renderCraftModal();
      });
    });
    craftListEl.querySelectorAll('[data-upg-weapon]').forEach((btn) => {
      btn.addEventListener('click', () => upgradeWeaponByIndex(Number(btn.dataset.upgWeapon)));
    });
    const suitBtn = document.getElementById('craft-hazmat-modal-btn');
    if (suitBtn) suitBtn.addEventListener('click', craftOrRepairHazmat);
  }

  function toggleCraftModal() {
    if (state === 'playing') {
      state = 'craft';
      mouseDown = false;
      craftModalEl.classList.remove('hidden');
      renderCraftModal();
    } else if (state === 'craft') {
      state = 'playing';
      craftModalEl.classList.add('hidden');
    }
  }

  function toggleBigMap() {
    if (state === 'playing') {
      state = 'map';
      mapModalEl.classList.remove('hidden');
      renderBlueprintMap(bigMapCtx, bigMapCanvas.width, bigMapCanvas.height, true);
    } else if (state === 'map') {
      state = 'playing';
      mapModalEl.classList.add('hidden');
    }
  }

  function togglePause() {
    if (state === 'playing') {
      saveGame(false);
      state = 'paused';
      pauseModalEl.classList.remove('hidden');
    } else if (state === 'paused') {
      state = 'playing';
      pauseModalEl.classList.add('hidden');
    }
  }

  function returnToTitle() {
    saveGame(false);
    OnlineNet.disconnect();
    netRole = null;
    roomBadgeEl.classList.add('hidden');
    p2HudEl.classList.add('hidden');
    endModalEl.classList.add('hidden');
    pauseModalEl.classList.add('hidden');
    craftModalEl.classList.add('hidden');
    mapModalEl.classList.add('hidden');
    hudEl.classList.add('hidden');
    titleEl.classList.remove('hidden');
    cursorRing.visible = false;
    state = 'title';
    refreshTitleSaveUI();
  }

  document.getElementById('btn-cam').addEventListener('click', toggleCameraMode);

  // Fullscreen Mode Toggle (PC & Mobile Android)
  function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function updateFullscreenButtons() {
    const fs = isFullscreen();
    if (btnFullscreen) btnFullscreen.textContent = fs ? '🗗' : '⛶';
    if (btnFullscreenTitle) btnFullscreenTitle.textContent = fs ? '🗗 전체화면 종료' : '⛶ 전체화면';
    resize();
  }
  function toggleFullscreen() {
    const el = document.documentElement;
    if (!isFullscreen()) {
      const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (req) {
        Promise.resolve(req.call(el)).catch(() => {
          showToast('🖥️ 이 브라우저에서는 F11 키로 전체화면을 켜주세요.', 'warn');
        });
      } else {
        showToast('📱 아이폰 사파리에서는 공유 → "홈 화면에 추가"로 전체화면 실행이 가능해요!', 'warn');
      }
    } else {
      const ex = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (ex) Promise.resolve(ex.call(document)).catch(() => {});
    }
  }
  if (btnFullscreen) btnFullscreen.addEventListener('click', toggleFullscreen);
  if (btnFullscreenTitle) btnFullscreenTitle.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', updateFullscreenButtons);
  document.addEventListener('webkitfullscreenchange', updateFullscreenButtons);
  document.getElementById('minimap-box').addEventListener('click', toggleBigMap);
  document.getElementById('btn-map').addEventListener('click', toggleBigMap);
  document.getElementById('btn-close-map').addEventListener('click', toggleBigMap);
  document.getElementById('btn-pause').addEventListener('click', togglePause);
  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-to-title-pause').addEventListener('click', returnToTitle);

  document.getElementById('btn-sound').addEventListener('click', (e) => {
    const muted = SoundFX.toggleMute();
    e.currentTarget.textContent = muted ? '🔇' : '🔊';
  });

  document.getElementById('btn-restart-pause').addEventListener('click', () => {
    pauseModalEl.classList.add('hidden');
    initGame(null);
    state = 'playing';
  });

  document.getElementById('btn-retry').addEventListener('click', () => {
    endModalEl.classList.add('hidden');
    initGame(null);
    state = 'playing';
  });

  document.getElementById('btn-to-title').addEventListener('click', returnToTitle);

  // Auto-save when closing browser tab & reset frame timer when switching apps on phone!
  document.addEventListener('visibilitychange', () => {
    lastTime = performance.now();
    if (document.hidden) saveGame(false);
  });
  window.addEventListener('beforeunload', () => {
    saveGame(false);
  });
})();
