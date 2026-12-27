// Procedural 3D Models & World Builder using Three.js (100% offline, no external GLTF needed!)
const SCALE_3D = 0.1; // 10 map units = 1 3D meter

function mapTo3DX(mx) {
  return (mx - WORLD_W * 0.5) * SCALE_3D;
}
function mapTo3DZ(my) {
  return (my - WORLD_H * 0.5) * SCALE_3D;
}
function threeToMapX(tx) {
  return tx / SCALE_3D + WORLD_W * 0.5;
}
function threeToMapY(tz) {
  return tz / SCALE_3D + WORLD_H * 0.5;
}

const IS_MOBILE_PERF = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || window.innerWidth <= 920;

const Models3D = (() => {
  // Use lightweight Lambert material on phones (5x faster fragment shaders!) and Standard on desktop
  function makeMat(opts) {
    if (IS_MOBILE_PERF) {
      const lambertOpts = { color: opts.color };
      if (opts.emissive !== undefined) lambertOpts.emissive = opts.emissive;
      if (opts.emissiveIntensity !== undefined) lambertOpts.emissiveIntensity = opts.emissiveIntensity;
      if (opts.transparent !== undefined) lambertOpts.transparent = opts.transparent;
      if (opts.opacity !== undefined) lambertOpts.opacity = opts.opacity;
      return new THREE.MeshLambertMaterial(lambertOpts);
    }
    return new THREE.MeshStandardMaterial(opts);
  }

  // Geometry cache so identical boxes/cylinders/spheres share ONE GPU buffer instead of 900+!
  const geoCache = new Map();
  function getBoxGeo(w, h, d) {
    const k = `b_${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}`;
    let g = geoCache.get(k);
    if (!g) { g = new THREE.BoxGeometry(w, h, d); geoCache.set(k, g); }
    return g;
  }
  function getCylGeo(rt, rb, h, seg) {
    const s = IS_MOBILE_PERF ? Math.max(5, Math.min(seg, 8)) : seg;
    const k = `c_${rt.toFixed(2)}_${rb.toFixed(2)}_${h.toFixed(2)}_${s}`;
    let g = geoCache.get(k);
    if (!g) { g = new THREE.CylinderGeometry(rt, rb, h, s); geoCache.set(k, g); }
    return g;
  }
  function getSphereGeo(r, seg) {
    const s = IS_MOBILE_PERF ? Math.max(6, Math.min(seg, 8)) : seg;
    const k = `s_${r.toFixed(2)}_${s}`;
    let g = geoCache.get(k);
    if (!g) { g = new THREE.SphereGeometry(r, s, s); geoCache.set(k, g); }
    return g;
  }

  // Shared reusable materials for smooth 60fps performance
  const mats = {
    grass: makeMat({ color: 0x4d8b46, roughness: 0.92 }),
    sand: makeMat({ color: 0xdfbe84, roughness: 0.95 }),
    concrete: makeMat({ color: 0x52525b, roughness: 0.88 }),
    labFloor: makeMat({ color: 0x475569, roughness: 0.75, metalness: 0.15 }),
    radGround: makeMat({ color: 0x5c6e3b, roughness: 0.95 }),
    asphalt: makeMat({ color: 0x2e2e34, roughness: 0.92 }),
    yellowStripe: makeMat({ color: 0xfacc15, roughness: 0.7 }),
    wood: makeMat({ color: 0x8b4513, roughness: 0.9 }),
    darkWood: makeMat({ color: 0x5c2c0c, roughness: 0.92 }),
    roof: makeMat({ color: 0xb45309, roughness: 0.85 }),
    windowGlow: makeMat({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.8 }),
    steel: makeMat({ color: 0x94a3b8, metalness: 0.55, roughness: 0.35 }),
    darkSteel: makeMat({ color: 0x334155, metalness: 0.45, roughness: 0.5 }),
    gold: makeMat({ color: 0xfacc15, metalness: 0.6, roughness: 0.3 }),
    radGlow: makeMat({
      color: 0xa3e635,
      emissive: 0x84cc16,
      emissiveIntensity: 1.1,
      roughness: 0.3,
    }),
    rust: makeMat({ color: 0x7c2d12, roughness: 0.85, metalness: 0.25 }),
    leafDark: makeMat({ color: 0x166534, roughness: 0.9 }),
    leafLight: makeMat({ color: 0x22c55e, roughness: 0.85 }),
    rock: makeMat({ color: 0x64748b, roughness: 0.95 }),
    berry: makeMat({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.25 }),
    bread: makeMat({ color: 0xd97706, roughness: 0.85 }),
    beef: makeMat({ color: 0xb91c1c, roughness: 0.7 }),
    octopus: makeMat({ color: 0xa855f7, roughness: 0.55 }),
    sucker: makeMat({ color: 0xf5d0fe, roughness: 0.6 }),
    scrap: makeMat({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
      metalness: 0.7,
      roughness: 0.25,
    }),
  };

  function makeBox(w, h, d, mat, cast = true, recv = true) {
    const m = new THREE.Mesh(getBoxGeo(w, h, d), mat);
    m.castShadow = !IS_MOBILE_PERF && cast;
    m.receiveShadow = !IS_MOBILE_PERF && recv;
    return m;
  }

  function makeCyl(rt, rb, h, seg, mat, cast = true, recv = true) {
    const m = new THREE.Mesh(getCylGeo(rt, rb, h, seg), mat);
    m.castShadow = !IS_MOBILE_PERF && cast;
    m.receiveShadow = !IS_MOBILE_PERF && recv;
    return m;
  }

  function makeSphere(r, seg, mat, cast = true) {
    const m = new THREE.Mesh(getSphereGeo(r, seg), mat);
    m.castShadow = !IS_MOBILE_PERF && cast;
    m.receiveShadow = !IS_MOBILE_PERF;
    return m;
  }

  // Create a crisp floating 3D text sign (canvas texture billboard)
  function createZoneSign(text, bgColor = 'rgba(15,23,42,0.78)', textColor = '#fef08a') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = bgColor;
    if (g.roundRect) {
      g.beginPath();
      g.roundRect(12, 16, 488, 96, 24);
      g.fill();
      g.strokeStyle = textColor;
      g.lineWidth = 6;
      g.stroke();
    } else {
      g.fillRect(12, 16, 488, 96);
      g.strokeStyle = textColor;
      g.lineWidth = 6;
      g.strokeRect(12, 16, 488, 96);
    }
    g.fillStyle = textColor;
    g.font = '800 44px "Malgun Gothic", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 66);

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(22, 5.5, 1);
    return spr;
  }

  // Build the entire 3D Blueprint Island Terrain, Sea, River, Bridges, Zones & Props!
  function buildWorld(scene, mapProps) {
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // 1. Lightweight 3D Sea (바다) scaled for the expanded 3200x3840 island!
    const seaGeo = new THREE.PlaneGeometry(860, 860, IS_MOBILE_PERF ? 4 : 14, IS_MOBILE_PERF ? 4 : 14);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = makeMat({
      color: 0x0284c7,
      roughness: 0.25,
      metalness: 0.2,
    });
    const seaMesh = new THREE.Mesh(seaGeo, seaMat);
    seaMesh.position.y = -1.2;
    seaMesh.receiveShadow = false;
    worldGroup.add(seaMesh);

    // 2. Extruded 3D Island Landmass from ISLAND_POLY!
    const shape = new THREE.Shape();
    ISLAND_POLY.forEach((p, idx) => {
      const sx = mapTo3DX(p.x);
      const sy = -mapTo3DZ(p.y); // flip Y because rotateX(-PI/2) maps +Y to -Z
      if (idx === 0) shape.moveTo(sx, sy);
      else shape.lineTo(sx, sy);
    });
    shape.closePath();

    // Sandy beach base slightly larger & lower
    const sandGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 2.2,
      bevelEnabled: true,
      bevelThickness: 0.6,
      bevelSize: 2.4,
      bevelSegments: 2,
    });
    sandGeo.rotateX(-Math.PI / 2);
    const sandMesh = new THREE.Mesh(sandGeo, mats.sand);
    sandMesh.position.y = -3.05;
    sandMesh.receiveShadow = true;
    worldGroup.add(sandMesh);

    // Main grassy plateau sitting right at y = 0 (depth 2.4 + bevelThickness 0.35 = 2.75)
    const landGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 2.4,
      bevelEnabled: true,
      bevelThickness: 0.35,
      bevelSize: 0.6,
      bevelSegments: 2,
    });
    landGeo.rotateX(-Math.PI / 2);
    const landMesh = new THREE.Mesh(landGeo, mats.grass);
    landMesh.position.y = -2.75;
    landMesh.receiveShadow = true;
    worldGroup.add(landMesh);

    // 3. Biome Ground Overlays (y = 0.05..0.09)
    // Radiation Zone pad
    const radPad = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.14, 32), mats.radGround);
    radPad.scale.set(ZONES.radZone.rx * SCALE_3D, 1, ZONES.radZone.ry * SCALE_3D);
    radPad.position.set(mapTo3DX(ZONES.radZone.x), 0.01, mapTo3DZ(ZONES.radZone.y));
    radPad.receiveShadow = true;
    worldGroup.add(radPad);

    // Ruined City concrete pad + crossroads
    const cityPad = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.18, 36), mats.concrete);
    cityPad.scale.set(ZONES.ruinedCity.rx * SCALE_3D, 1, ZONES.ruinedCity.ry * SCALE_3D);
    cityPad.position.set(mapTo3DX(ZONES.ruinedCity.x), 0.02, mapTo3DZ(ZONES.ruinedCity.y));
    cityPad.receiveShadow = true;
    worldGroup.add(cityPad);

    const roadH = makeBox(82, 0.22, 6.4, mats.asphalt, false, true);
    roadH.position.set(mapTo3DX(1744), 0.04, mapTo3DZ(652));
    worldGroup.add(roadH);
    const roadV = makeBox(6.4, 0.22, 58, mats.asphalt, false, true);
    roadV.position.set(mapTo3DX(1724), 0.04, mapTo3DZ(672));
    worldGroup.add(roadV);

    // Road dashed yellow lines
    for (let i = -34; i <= 34; i += 6) {
      const dash = makeBox(2.4, 0.24, 0.4, mats.yellowStripe, false, true);
      dash.position.set(mapTo3DX(1744) + i, 0.05, mapTo3DZ(652));
      worldGroup.add(dash);
    }

    // Nuclear Lab concrete pad + yellow hazard border ring
    const labPad = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.2, 36), mats.labFloor);
    labPad.scale.set(ZONES.nuclearLab.rx * SCALE_3D, 1, ZONES.nuclearLab.ry * SCALE_3D);
    labPad.position.set(mapTo3DX(ZONES.nuclearLab.x), 0.03, mapTo3DZ(ZONES.nuclearLab.y));
    labPad.receiveShadow = !IS_MOBILE_PERF;
    worldGroup.add(labPad);

    // 3 Giant Nuclear Cooling Towers on the eastern edge of Nuclear Lab
    const towerPositions = [
      { x: 2610, y: 2480 },
      { x: 2635, y: 2900 },
      { x: 2595, y: 3320 },
    ];
    for (const tp of towerPositions) {
      const tower = new THREE.Group();
      const base = makeCyl(4.4, 6.2, 7.5, 16, mats.concrete);
      base.position.y = 3.75;
      const top = makeCyl(5.0, 4.4, 5.5, 16, mats.concrete);
      top.position.y = 10.25;
      const stripe = makeCyl(4.9, 5.2, 1.1, 16, mats.yellowStripe);
      stripe.position.y = 7.2;
      const rim = makeCyl(5.1, 5.1, 0.5, 16, mats.radGlow, false, false);
      rim.position.y = 13.0;
      tower.add(base, top, stripe, rim);
      tower.position.set(mapTo3DX(tp.x), 0, mapTo3DZ(tp.y));
      worldGroup.add(tower);
    }

    // 4. Curved 3D River (강) carved with shimmering water ribbon + banks
    const riverWaterMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.18,
      metalness: 0.25,
    });
    for (let i = 0; i < RIVER_CURVE.length - 1; i++) {
      const a = RIVER_CURVE[i];
      const b = RIVER_CURVE[i + 1];
      const ax = mapTo3DX(a.x), az = mapTo3DZ(a.y);
      const bx = mapTo3DX(b.x), bz = mapTo3DZ(b.y);
      const dist = Math.hypot(bx - ax, bz - az);
      const ang = Math.atan2(bz - az, bx - ax);
      const avgW = (a.r + b.r) * SCALE_3D;

      const bankSeg = makeBox(dist + avgW * 0.55, 0.22, avgW + 2.2, mats.sand, false, true);
      bankSeg.position.set((ax + bx) / 2, 0.02, (az + bz) / 2);
      bankSeg.rotation.y = -ang;
      worldGroup.add(bankSeg);

      const waterSeg = makeBox(dist + avgW * 0.45, 0.26, avgW, riverWaterMat, false, true);
      waterSeg.position.set((ax + bx) / 2, 0.06, (az + bz) / 2);
      waterSeg.rotation.y = -ang;
      worldGroup.add(waterSeg);

      // Rounded joint cap
      const cap = makeCyl(a.r * SCALE_3D, a.r * SCALE_3D, 0.26, 14, riverWaterMat, false, true);
      cap.position.set(ax, 0.06, az);
      worldGroup.add(cap);
    }
    const endPt = RIVER_CURVE[RIVER_CURVE.length - 1];
    const endCap = makeCyl(endPt.r * SCALE_3D, endPt.r * SCALE_3D, 0.26, 14, riverWaterMat, false, true);
    endCap.position.set(mapTo3DX(endPt.x), 0.06, mapTo3DZ(endPt.y));
    worldGroup.add(endCap);

    // 5. 3D Wooden Bridges over the River
    for (const b of BRIDGES) {
      const bg = new THREE.Group();
      const bw = b.w * SCALE_3D;
      const bd = b.h * SCALE_3D;
      const deck = makeBox(bw, 0.55, bd, mats.wood, true, true);
      deck.position.y = 0.35;
      bg.add(deck);

      // Bridge railings along the crossing edges
      const horiz = bw > bd;
      if (horiz) {
        for (const side of [-1, 1]) {
          const rail = makeBox(bw, 0.28, 0.28, mats.darkWood);
          rail.position.set(0, 1.45, side * (bd / 2 - 0.25));
          bg.add(rail);
          for (let px = -bw / 2 + 0.6; px <= bw / 2 - 0.5; px += 3.2) {
            const post = makeBox(0.32, 1.4, 0.32, mats.darkWood);
            post.position.set(px, 0.9, side * (bd / 2 - 0.25));
            bg.add(post);
          }
        }
      } else {
        for (const side of [-1, 1]) {
          const rail = makeBox(0.28, 0.28, bd, mats.darkWood);
          rail.position.set(side * (bw / 2 - 0.25), 1.45, 0);
          bg.add(rail);
          for (let pz = -bd / 2 + 0.6; pz <= bd / 2 - 0.5; pz += 3.2) {
            const post = makeBox(0.32, 1.4, 0.32, mats.darkWood);
            post.position.set(side * (bw / 2 - 0.25), 0.9, pz);
            bg.add(post);
          }
        }
      }

      bg.position.set(mapTo3DX(b.x), 0, mapTo3DZ(b.y));
      bg.rotation.y = -b.angle;
      worldGroup.add(bg);
    }

    // 6. Safe Base Healing Ring + Campfire with real warm PointLight (집 / 안전 기지)
    const baseRingGeo = new THREE.RingGeometry(ZONES.base.r * SCALE_3D - 0.5, ZONES.base.r * SCALE_3D, 42);
    baseRingGeo.rotateX(-Math.PI / 2);
    const baseRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const baseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
    baseRing.position.set(mapTo3DX(ZONES.base.x), 0.14, mapTo3DZ(ZONES.base.y));
    worldGroup.add(baseRing);

    // Kraken Boss Territory Ring (서쪽 해안 보스 구역 경계)
    const krakenRingGeo = new THREE.RingGeometry(39.4, 40.0, 42);
    krakenRingGeo.rotateX(-Math.PI / 2);
    const krakenRing = new THREE.Mesh(
      krakenRingGeo,
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
    );
    krakenRing.position.set(mapTo3DX(960), 0.14, mapTo3DZ(1740));
    worldGroup.add(krakenRing);

    const campfireGroup = new THREE.Group();
    const log1 = makeCyl(0.22, 0.22, 2.2, 8, mats.darkWood);
    log1.rotation.z = Math.PI / 2;
    log1.position.y = 0.22;
    const log2 = makeCyl(0.22, 0.22, 2.2, 8, mats.darkWood);
    log2.rotation.x = Math.PI / 2;
    log2.position.y = 0.22;
    const flameOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 1.8, 7),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    flameOuter.position.y = 1.05;
    const flameInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.2, 6),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    flameInner.position.y = 0.9;
    const fireLight = IS_MOBILE_PERF ? null : new THREE.PointLight(0xff9933, 2.2, 28);
    if (fireLight) {
      fireLight.position.y = 2.4;
      campfireGroup.add(log1, log2, flameOuter, flameInner, fireLight);
    } else {
      campfireGroup.add(log1, log2, flameOuter, flameInner);
    }
    campfireGroup.position.set(mapTo3DX(685), 0, mapTo3DZ(3330));
    worldGroup.add(campfireGroup);

    // 7. Zone 3D Floating Signs scaled to the expanded 3200x3840 island!
    const signs = [
      { text: '🏠 안전 기지 (집)', x: 632, y: 3288, h: 11.5, color: '#fef08a' },
      { text: '🦑 해안 보스 구역', x: 960, y: 1740, h: 13.0, color: '#e879f9' },
      { text: '🏚️ 폐도시 (방사능 퍼짐)', x: 1736, y: 500, h: 18.0, color: '#bef264' },
      { text: '☢️ 방사능 지역', x: 2104, y: 2072, h: 14.0, color: '#a3e635' },
      { text: '☢️ 핵 실험실 (방사능 퍼짐)', x: 2320, y: 2640, h: 18.5, color: '#bef264' },
      { text: '🌊 강', x: 990, y: 2540, h: 8.5, color: '#7dd3fc' },
    ];
    for (const s of signs) {
      const sp = createZoneSign(s.text, 'rgba(15,23,42,0.75)', s.color);
      sp.position.set(mapTo3DX(s.x), s.h, mapTo3DZ(s.y));
      worldGroup.add(sp);
    }

    // 8. 3D Obstacles (skip half of purely decorative trees/rocks on mobile to slash draw calls!)
    let mobilePropCounter = 0;
    for (const o of mapProps.obstacles) {
      if (IS_MOBILE_PERF && (o.type === 'tree' || o.type === 'deadTree' || o.type === 'rock')) {
        mobilePropCounter++;
        if (mobilePropCounter % 2 === 0) {
          o.skippedOnMobile = true;
          continue;
        }
      }
      const obj = buildObstacle3D(o);
      obj.position.set(mapTo3DX(o.x), 0, mapTo3DZ(o.y));
      worldGroup.add(obj);
      o.mesh = obj;
    }

    // 9. Toxic puddles on the ground (fewer on mobile)
    let puddleIdx = 0;
    for (const d of mapProps.decor) {
      if (d.type === 'puddle') {
        puddleIdx++;
        if (IS_MOBILE_PERF && puddleIdx % 3 !== 0) continue;
        const p = makeCyl(d.r * SCALE_3D, d.r * SCALE_3D, 0.08, 8, mats.radGlow, false, false);
        p.position.set(mapTo3DX(d.x), 0.09, mapTo3DZ(d.y));
        worldGroup.add(p);
      }
    }

    // 10. Dynamic Spreading 3D Radiation Domes (translucent eerie green domes!)
    const domeGeo = new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const cityDomeMat = new THREE.MeshBasicMaterial({
      color: 0x84cc16,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cityDome = new THREE.Mesh(domeGeo, cityDomeMat);
    cityDome.position.set(mapTo3DX(ZONES.ruinedCity.corePos.x), 0, mapTo3DZ(ZONES.ruinedCity.corePos.y));
    worldGroup.add(cityDome);

    const labDomeMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const labDome = new THREE.Mesh(domeGeo, labDomeMat);
    labDome.position.set(mapTo3DX(ZONES.nuclearLab.corePos.x), 0, mapTo3DZ(ZONES.nuclearLab.corePos.y));
    worldGroup.add(labDome);

    return {
      worldGroup,
      seaMesh,
      flameOuter,
      flameInner,
      fireLight,
      cityDome,
      labDome,
    };
  }

  function buildObstacle3D(o) {
    const g = new THREE.Group();
    if (o.type === 'cabin') {
      // Cozy 3D Log Cabin (집)
      const body = makeBox(6.8, 4.2, 5.4, mats.wood);
      body.position.y = 2.1;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.2, 4), mats.roof);
      roof.position.y = 5.6;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const door = makeBox(1.5, 2.5, 0.25, mats.darkWood);
      door.position.set(0, 1.25, 2.72);
      const win1 = makeBox(1.3, 1.2, 0.22, mats.windowGlow, false, false);
      win1.position.set(2.0, 2.2, 2.72);
      const win2 = makeBox(1.3, 1.2, 0.22, mats.windowGlow, false, false);
      win2.position.set(-2.0, 2.2, 2.72);
      const chimney = makeBox(1.0, 2.8, 1.0, mats.rock);
      chimney.position.set(1.8, 5.5, -1.0);
      g.add(body, roof, door, win1, win2, chimney);
    } else if (o.type === 'ruin') {
      // Tall 3D Ruined City Building with dark windows & broken top!
      const w = o.w * SCALE_3D;
      const d = o.h * SCALE_3D;
      const h = 7.5 + ((o.x * 7 + o.y * 3) % 7);
      const tower = makeBox(w, h, d, mats.concrete);
      tower.position.y = h / 2;
      g.add(tower);

      // Broken top concrete block
      const rubble = makeBox(w * 0.55, 2.0, d * 0.55, mats.darkSteel);
      rubble.position.set(-w * 0.16, h + 1.0, -d * 0.12);
      g.add(rubble);

      // Dark windows along front & back (skip extra tiny window meshes on mobile)
      if (!IS_MOBILE_PERF) {
        const winMat = makeMat({ color: 0x18181b, roughness: 0.4 });
        for (let fy = 2.0; fy < h - 1.2; fy += 2.2) {
          for (let fx = -w * 0.3; fx <= w * 0.31; fx += w * 0.3) {
            const wf = makeBox(1.2, 1.2, d + 0.14, winMat, false, false);
            wf.position.set(fx, fy, 0);
            g.add(wf);
          }
        }
      }
    } else if (o.type === 'car') {
      // Rusted 3D Car
      const w = o.w * SCALE_3D;
      const d = o.h * SCALE_3D;
      const chassis = makeBox(w, 1.1, d, mats.rust);
      chassis.position.y = 0.85;
      const cabin = makeBox(w * 0.52, 0.95, d * 0.86, mats.darkSteel);
      cabin.position.set(-0.2, 1.8, 0);
      g.add(chassis, cabin);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827 });
      for (const wx of [-w * 0.32, w * 0.32]) {
        for (const wz of [-d * 0.48, d * 0.48]) {
          const wh = makeCyl(0.42, 0.42, 0.32, 10, wheelMat);
          wh.rotation.x = Math.PI / 2;
          wh.position.set(wx, 0.42, wz);
          g.add(wh);
        }
      }
    } else if (o.type === 'labWall') {
      // 3D Nuclear Lab Bunker Structure
      const w = o.w * SCALE_3D;
      const d = o.h * SCALE_3D;
      const wall = makeBox(w, 4.8, d, mats.darkSteel);
      wall.position.y = 2.4;
      const stripe = makeBox(w + 0.15, 0.55, d + 0.15, mats.yellowStripe, false, false);
      stripe.position.y = 4.2;
      const glow = makeBox(1.6, 0.9, d + 0.2, mats.radGlow, false, false);
      glow.position.y = 2.4;
      g.add(wall, stripe, glow);
    } else if (o.type === 'tree') {
      // Lush 3D Pine / Forest Tree (lightweight shared geometry!)
      const trunk = makeCyl(0.45, 0.65, 2.8, 6, mats.darkWood, false, true);
      trunk.position.y = 1.4;
      const c1 = new THREE.Mesh(getCylGeo(0.05, 2.5, 3.8, 6), mats.leafDark);
      c1.position.y = 3.6;
      c1.castShadow = !IS_MOBILE_PERF;
      if (IS_MOBILE_PERF) {
        g.add(trunk, c1);
      } else {
        const c2 = new THREE.Mesh(getCylGeo(0.05, 1.9, 3.2, 6), mats.leafLight);
        c2.position.y = 5.4;
        g.add(trunk, c1, c2);
      }
    } else if (o.type === 'deadTree') {
      // Twisted Dead Radiation Tree
      const trunk = makeCyl(0.32, 0.55, 4.2, 6, mats.darkWood, false, true);
      trunk.position.y = 2.1;
      const b1 = makeCyl(0.14, 0.24, 2.2, 5, mats.darkWood, false, false);
      b1.position.set(0.8, 3.2, 0);
      b1.rotation.z = -0.75;
      const b2 = makeCyl(0.14, 0.24, 2.0, 5, mats.darkWood, false, false);
      b2.position.set(-0.7, 3.6, 0.4);
      b2.rotation.z = 0.8;
      g.add(trunk, b1, b2);
    } else if (o.type === 'rock') {
      const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.8, 0), mats.rock);
      r1.scale.set(1.1, 0.72, 0.95);
      r1.position.y = 0.95;
      r1.receiveShadow = true;
      g.add(r1);
    } else if (o.type === 'barrel') {
      const body = makeCyl(0.95, 0.95, 2.1, 10, mats.yellowStripe, false, true);
      body.position.y = 1.05;
      const band = makeCyl(1.0, 1.0, 0.3, 10, mats.darkSteel, false, false);
      band.position.y = 1.05;
      const topGlow = makeCyl(0.7, 0.7, 0.12, 10, mats.radGlow, false, false);
      topGlow.position.y = 2.12;
      g.add(body, band, topGlow);
    }
    return g;
  }

  // 3D Berry Bush (uses shared cached spheres!)
  function createBerryBush3D() {
    const g = new THREE.Group();
    const bush = makeSphere(1.5, 8, mats.leafDark, false);
    bush.scale.set(1.15, 0.85, 1.15);
    bush.position.y = 1.0;
    g.add(bush);

    const berriesGroup = new THREE.Group();
    const spots = IS_MOBILE_PERF
      ? [[0.8, 1.5, 0.7], [-0.8, 1.4, -0.5], [0.0, 1.75, 0.2]]
      : [[0.8, 1.5, 0.7], [-0.9, 1.3, 0.6], [0.2, 1.9, -0.5], [-0.5, 1.6, -0.9], [1.1, 1.1, -0.4], [0.0, 1.2, 1.25]];
    for (const [bx, by, bz] of spots) {
      const b = makeSphere(0.3, 6, mats.berry, false);
      b.position.set(bx, by, bz);
      berriesGroup.add(b);
    }
    g.add(berriesGroup);
    return { group: g, berriesGroup };
  }

  // 3D Food & Scrap Pickups (빵, 소고기, 문어다리, 열매, 부품)
  function createPickup3D(kind, foodType) {
    const g = new THREE.Group();
    if (kind === 'scrap') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.22, 8, 12), mats.scrap);
      const core = makeBox(0.9, 0.35, 0.9, mats.steel);
      g.add(ring, core);
    } else if (kind === 'wood') {
      // 3D Bundled Wood Logs (나무 재료)
      const log1 = makeCyl(0.32, 0.32, 1.75, 8, mats.wood);
      log1.rotation.z = Math.PI / 2;
      log1.position.set(0, -0.15, 0.22);
      const log2 = makeCyl(0.32, 0.32, 1.75, 8, mats.darkWood);
      log2.rotation.z = Math.PI / 2;
      log2.position.set(0, -0.15, -0.22);
      const log3 = makeCyl(0.3, 0.3, 1.75, 8, mats.wood);
      log3.rotation.z = Math.PI / 2;
      log3.position.set(0, 0.28, 0);
      g.add(log1, log2, log3);
    } else if (kind === 'hazmat') {
      // 3D Yellow Hazmat Suit Pickup (body + helmet + visor)
      const suitMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.25, roughness: 0.45 });
      const visorMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4, metalness: 0.5, roughness: 0.2 });
      const torso = makeBox(1.15, 1.15, 0.65, suitMat);
      torso.position.y = 0.05;
      const helmet = makeSphere(0.56, 10, suitMat);
      helmet.position.y = 0.95;
      const visor = makeBox(0.75, 0.42, 0.35, visorMat, false, false);
      visor.position.set(0, 0.98, 0.38);
      const tank = makeCyl(0.24, 0.24, 0.85, 8, mats.steel);
      tank.position.set(0, 0.1, -0.45);
      g.add(torso, helmet, visor, tank);
    } else if (foodType === 'bread') {
      // 3D Baguette Bread
      const loaf = makeCyl(0.55, 0.55, 1.9, 10, mats.bread);
      loaf.rotation.z = Math.PI / 2;
      loaf.scale.set(1, 1, 0.75);
      g.add(loaf);
      for (const sx of [-0.45, 0, 0.45]) {
        const slash = makeBox(0.14, 0.5, 0.86, mats.gold, false, false);
        slash.position.set(sx, 0.25, 0);
        slash.rotation.z = 0.4;
        g.add(slash);
      }
    } else if (foodType === 'beef') {
      // 3D Steak / Beef
      const meat = makeCyl(0.85, 0.85, 0.48, 10, mats.beef);
      meat.scale.set(1.2, 1, 0.85);
      const bone = makeCyl(0.22, 0.22, 0.52, 8, mats.sucker, false, false);
      bone.position.set(0.32, 0, 0.1);
      g.add(meat, bone);
    } else if (foodType === 'octopus') {
      // 3D Curving Octopus Tentacle with white suction cups!
      for (let i = 0; i < 5; i++) {
        const r = 0.42 - i * 0.06;
        const seg = makeSphere(r, 8, mats.octopus);
        seg.position.set(-0.7 + i * 0.38, Math.sin(i * 0.8) * 0.22, 0);
        g.add(seg);
        const cup = makeSphere(r * 0.45, 6, mats.sucker, false);
        cup.position.set(-0.7 + i * 0.38, Math.sin(i * 0.8) * 0.22 - r * 0.7, 0.12);
        g.add(cup);
      }
    } else {
      // 3D Berry cluster
      for (const [bx, by, bz] of [[-0.35, 0, 0.2], [0.35, 0.1, 0.15], [0, 0.28, -0.25]]) {
        const b = makeSphere(0.38, 8, mats.berry);
        b.position.set(bx, by, bz);
        g.add(b);
      }
    }

    // Subtle glow pedestal ring under pickup
    const glowRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.15, 16),
      new THREE.MeshBasicMaterial({
        color: kind === 'scrap' ? 0x38bdf8 : kind === 'wood' ? 0xd97706 : kind === 'hazmat' ? 0x4ade80 : 0xfacc15,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.y = -0.85;
    g.add(glowRing);

    return g;
  }

  // 3D Articulated Survivor Character + 7 Swappable 3D Weapons (color customizable for 1P/2P!)
  function createPlayer3D(jacketHex = 0x2563eb, capHex = 0x0284c7, ringHex = 0x38bdf8) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const jacketMat = new THREE.MeshStandardMaterial({ color: jacketHex, roughness: 0.7 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.75 });
    const packMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
    const capMat = new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.65 });
    const hazmatSuitMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
    const hazmatTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const hazmatVisorMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      metalness: 0.6,
      roughness: 0.15,
    });

    // Legs
    const leftLeg = makeBox(0.55, 1.2, 0.55, pantsMat);
    leftLeg.position.set(-0.36, 0.6, 0);
    const rightLeg = makeBox(0.55, 1.2, 0.55, pantsMat);
    rightLeg.position.set(0.36, 0.6, 0);

    // Torso & Backpack
    const torso = makeBox(1.35, 1.45, 0.85, jacketMat);
    torso.position.y = 1.9;
    const backpack = makeBox(1.0, 1.1, 0.55, packMat);
    backpack.position.set(0, 1.95, -0.65);

    // Head & Explorer Cap
    const head = makeSphere(0.62, 12, skinMat);
    head.position.y = 3.15;
    const cap = makeCyl(0.64, 0.66, 0.35, 12, capMat);
    cap.position.y = 3.55;
    const visor = makeBox(0.95, 0.14, 0.55, capMat);
    visor.position.set(0, 3.42, 0.48);

    // 3D Hazmat Gear Overlay (Helmet + Glass Visor + Oxygen Tanks + Filter)
    const hazmatGear = new THREE.Group();
    const hHelmet = makeSphere(0.78, 12, hazmatSuitMat);
    hHelmet.position.y = 3.2;
    const hVisor = makeBox(0.96, 0.55, 0.42, hazmatVisorMat, false, false);
    hVisor.position.set(0, 3.22, 0.52);
    const hFilter = makeCyl(0.22, 0.24, 0.32, 8, hazmatTrimMat);
    hFilter.rotation.x = Math.PI / 2;
    hFilter.position.set(0, 2.86, 0.72);
    const hTankL = makeCyl(0.24, 0.24, 1.25, 10, hazmatSuitMat);
    hTankL.position.set(-0.32, 2.0, -0.72);
    const hTankR = makeCyl(0.24, 0.24, 1.25, 10, hazmatSuitMat);
    hTankR.position.set(0.32, 2.0, -0.72);
    const hBelt = makeBox(1.42, 0.24, 0.92, hazmatTrimMat);
    hBelt.position.y = 1.32;
    hazmatGear.add(hHelmet, hVisor, hFilter, hTankL, hTankR, hBelt);
    hazmatGear.visible = false;

    // Arms
    const leftArm = makeBox(0.42, 1.15, 0.42, jacketMat);
    leftArm.position.set(-0.92, 1.85, 0.15);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.92, 2.35, 0.1);
    const rightArm = makeBox(0.42, 1.15, 0.42, jacketMat);
    rightArm.position.set(0, -0.45, 0.2);
    rightArm.rotation.x = -0.65;
    rightArmPivot.add(rightArm);

    // 3D Weapon 0: Sword (검)
    const swordMesh = new THREE.Group();
    const sHilt = makeCyl(0.1, 0.1, 0.75, 8, mats.darkWood);
    sHilt.rotation.x = Math.PI / 2;
    const sGuard = makeBox(1.15, 0.22, 0.25, mats.gold);
    sGuard.position.z = 0.42;
    const sBlade = makeBox(0.28, 0.1, 3.0, mats.steel);
    sBlade.position.z = 1.95;
    swordMesh.add(sHilt, sGuard, sBlade);
    swordMesh.position.set(0, -0.7, 0.75);
    rightArmPivot.add(swordMesh);

    // 3D Weapon 1: Spear (창)
    const spearMesh = new THREE.Group();
    const shaft = makeCyl(0.09, 0.09, 5.2, 8, mats.wood);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 1.6;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.25, 4), mats.steel);
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 4.7;
    spearMesh.add(shaft, tip);
    spearMesh.position.set(0, -0.65, 0.6);
    spearMesh.visible = false;
    rightArmPivot.add(spearMesh);

    // 3D Weapon 2: Bow (활)
    const bowMesh = new THREE.Group();
    const bowArc = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.11, 8, 16, Math.PI * 1.1),
      mats.wood
    );
    bowArc.rotation.y = Math.PI / 2;
    bowArc.rotation.z = -Math.PI * 0.55;
    const bowStr = makeCyl(0.03, 0.03, 2.2, 5, mats.sucker, false, false);
    bowStr.position.z = -0.25;
    const loadedArrow = makeCyl(0.05, 0.05, 2.2, 6, mats.gold, false, false);
    loadedArrow.rotation.x = Math.PI / 2;
    loadedArrow.position.z = 0.75;
    bowMesh.add(bowArc, bowStr, loadedArrow);
    bowMesh.position.set(0, -0.55, 1.0);
    bowMesh.visible = false;
    rightArmPivot.add(bowMesh);

    // 3D Weapon 3: Shotgun (샷건)
    const shotgunMesh = new THREE.Group();
    const sgStock = makeBox(0.28, 0.42, 1.05, mats.wood);
    sgStock.position.set(0, -0.08, -0.25);
    const sgBody = makeBox(0.34, 0.44, 1.35, mats.darkSteel);
    sgBody.position.set(0, 0.04, 0.75);
    const sgBarrel = makeCyl(0.12, 0.12, 1.85, 8, mats.steel);
    sgBarrel.rotation.x = Math.PI / 2;
    sgBarrel.position.set(0, 0.12, 1.95);
    const sgPump = makeBox(0.38, 0.24, 0.85, mats.darkWood);
    sgPump.position.set(0, -0.06, 1.65);
    const sgSight = makeBox(0.12, 0.16, 0.35, mats.gold, false, false);
    sgSight.position.set(0, 0.3, 0.85);
    const sgFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    sgFlash.position.set(0, 0.12, 3.0);
    sgFlash.visible = false;
    shotgunMesh.add(sgStock, sgBody, sgBarrel, sgPump, sgSight, sgFlash);
    shotgunMesh.position.set(0, -0.62, 0.65);
    shotgunMesh.visible = false;
    rightArmPivot.add(shotgunMesh);

    // 3D Weapon 4: Assault Rifle / Machine Gun (기관총)
    const rifleMesh = new THREE.Group();
    const rfStock = makeBox(0.24, 0.38, 0.9, mats.darkSteel);
    rfStock.position.set(0, -0.05, -0.35);
    const rfBody = makeBox(0.3, 0.42, 1.65, mats.darkSteel);
    rfBody.position.set(0, 0.06, 0.75);
    const rfMag = makeBox(0.22, 0.85, 0.34, mats.steel);
    rfMag.position.set(0, -0.45, 0.95);
    rfMag.rotation.x = 0.22;
    const rfBarrel = makeCyl(0.08, 0.08, 1.55, 8, mats.steel);
    rfBarrel.rotation.x = Math.PI / 2;
    rfBarrel.position.set(0, 0.12, 2.15);
    const rfSight = makeBox(0.16, 0.22, 0.45, mats.steel);
    rfSight.position.set(0, 0.35, 0.75);
    const rfDot = makeSphere(0.08, 6, new THREE.MeshBasicMaterial({ color: 0xef4444 }), false);
    rfDot.position.set(0, 0.36, 0.95);
    const rfFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    rfFlash.position.set(0, 0.12, 3.05);
    rfFlash.visible = false;
    rifleMesh.add(rfStock, rfBody, rfMag, rfBarrel, rfSight, rfDot, rfFlash);
    rifleMesh.position.set(0, -0.62, 0.65);
    rifleMesh.visible = false;
    rightArmPivot.add(rifleMesh);

    // 3D Weapon 5: Sniper Rifle (저격총)
    const sniperMesh = new THREE.Group();
    const snStock = makeBox(0.24, 0.42, 1.1, mats.darkWood);
    snStock.position.set(0, -0.08, -0.35);
    const snBody = makeBox(0.28, 0.36, 1.6, mats.darkSteel);
    snBody.position.set(0, 0.06, 0.85);
    const snBarrel = makeCyl(0.075, 0.085, 3.1, 8, mats.steel);
    snBarrel.rotation.x = Math.PI / 2;
    snBarrel.position.set(0, 0.14, 2.95);
    const snScope = makeCyl(0.17, 0.14, 1.15, 10, mats.darkSteel);
    snScope.rotation.x = Math.PI / 2;
    snScope.position.set(0, 0.42, 0.9);
    const snLens = makeCyl(0.14, 0.14, 0.08, 10, hazmatVisorMat, false, false);
    snLens.rotation.x = Math.PI / 2;
    snLens.position.set(0, 0.42, 1.48);
    // Subtle red laser sight beam
    const snLaser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 18, 5),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.38 })
    );
    snLaser.rotation.x = Math.PI / 2;
    snLaser.position.set(0, 0.14, 13.5);
    const snFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );
    snFlash.position.set(0, 0.14, 4.65);
    snFlash.visible = false;
    sniperMesh.add(snStock, snBody, snBarrel, snScope, snLens, snLaser, snFlash);
    sniperMesh.position.set(0, -0.6, 0.55);
    sniperMesh.visible = false;
    rightArmPivot.add(sniperMesh);

    // 3D Weapon 6: Bazooka / Rocket Launcher (바주카)
    const bazookaMesh = new THREE.Group();
    const bzGreenMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.65, metalness: 0.25 });
    const bzRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.35 });
    const bzTube = makeCyl(0.32, 0.32, 3.8, 12, bzGreenMat);
    bzTube.rotation.x = Math.PI / 2;
    bzTube.position.set(0, 0.15, 1.0);
    const bzFront = makeCyl(0.4, 0.32, 0.45, 12, mats.darkSteel);
    bzFront.rotation.x = Math.PI / 2;
    bzFront.position.set(0, 0.15, 2.95);
    const bzBack = makeCyl(0.32, 0.42, 0.45, 12, mats.darkSteel);
    bzBack.rotation.x = Math.PI / 2;
    bzBack.position.set(0, 0.15, -0.95);
    const bzWarhead = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 10), bzRedMat);
    bzWarhead.rotation.x = Math.PI / 2;
    bzWarhead.position.set(0, 0.15, 3.32);
    const bzFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    bzFlash.position.set(0, 0.15, 3.55);
    bzFlash.visible = false;
    bazookaMesh.add(bzTube, bzFront, bzBack, bzWarhead, bzFlash);
    bazookaMesh.position.set(0, -0.45, 0.45);
    bazookaMesh.visible = false;
    rightArmPivot.add(bazookaMesh);

    // 3D Weapon 7: Battle Axe (전투 도끼)
    const axeMesh = new THREE.Group();
    const axShaft = makeCyl(0.12, 0.12, 3.8, 8, mats.darkWood);
    axShaft.rotation.x = Math.PI / 2;
    axShaft.position.z = 1.4;
    const axBladeL = makeBox(1.15, 0.16, 1.35, mats.steel);
    axBladeL.position.set(-0.65, 0, 2.75);
    const axBladeR = makeBox(1.15, 0.16, 1.35, mats.steel);
    axBladeR.position.set(0.65, 0, 2.75);
    const axRim = makeBox(0.35, 0.24, 1.45, mats.gold, false, false);
    axRim.position.set(0, 0, 2.75);
    axeMesh.add(axShaft, axBladeL, axBladeR, axRim);
    axeMesh.position.set(0, -0.68, 0.65);
    axeMesh.visible = false;
    rightArmPivot.add(axeMesh);

    // 3D Weapon 8: Flamethrower (화염방사기)
    const flameMesh = new THREE.Group();
    const flTank = makeCyl(0.32, 0.32, 1.4, 8, makeMat({ color: 0xea580c }));
    flTank.rotation.x = Math.PI / 2;
    flTank.position.set(0, -0.22, 0.65);
    const flBody = makeBox(0.36, 0.4, 1.6, mats.darkSteel);
    flBody.position.set(0, 0.12, 0.9);
    const flNozzle = makeCyl(0.14, 0.18, 1.85, 8, mats.steel);
    flNozzle.rotation.x = Math.PI / 2;
    flNozzle.position.set(0, 0.12, 2.4);
    const flPilot = makeSphere(0.22, 6, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), false);
    flPilot.position.set(0, 0.12, 3.4);
    const flFlash = new THREE.Mesh(getSphereGeo(0.65, 7), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    flFlash.position.set(0, 0.12, 3.6);
    flFlash.visible = false;
    flameMesh.add(flTank, flBody, flNozzle, flPilot, flFlash);
    flameMesh.position.set(0, -0.6, 0.6);
    flameMesh.visible = false;
    rightArmPivot.add(flameMesh);

    // 3D Weapon 9: Plasma Laser Rifle (레이저총)
    const laserMesh = new THREE.Group();
    const lsWhite = makeMat({ color: 0xe2e8f0 });
    const lsCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const lsBody = makeBox(0.34, 0.46, 2.1, lsWhite);
    lsBody.position.set(0, 0.08, 0.95);
    const lsCore = makeBox(0.4, 0.2, 1.35, lsCyan, false, false);
    lsCore.position.set(0, 0.14, 1.15);
    const lsBarrel = makeCyl(0.11, 0.14, 1.5, 8, mats.darkSteel);
    lsBarrel.rotation.x = Math.PI / 2;
    lsBarrel.position.set(0, 0.12, 2.55);
    const lsFlash = new THREE.Mesh(getSphereGeo(0.48, 7), lsCyan);
    lsFlash.position.set(0, 0.12, 3.45);
    lsFlash.visible = false;
    laserMesh.add(lsBody, lsCore, lsBarrel, lsFlash);
    laserMesh.position.set(0, -0.6, 0.6);
    laserMesh.visible = false;
    rightArmPivot.add(laserMesh);

    // 3D Weapon 10: Thunder Hammer (번개 해머)
    const hammerMesh = new THREE.Group();
    const hmShaft = makeCyl(0.13, 0.13, 3.6, 8, mats.darkWood);
    hmShaft.rotation.x = Math.PI / 2;
    hmShaft.position.z = 1.4;
    const hmHead = makeBox(1.9, 1.15, 1.15, mats.steel);
    hmHead.position.set(0, 0, 3.15);
    const hmBand = makeBox(2.0, 0.35, 1.24, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }), false, false);
    hmBand.position.set(0, 0, 3.15);
    const hmCap = makeBox(0.45, 1.25, 1.25, mats.gold, false, false);
    hmCap.position.set(0, 0, 3.15);
    hammerMesh.add(hmShaft, hmHead, hmBand, hmCap);
    hammerMesh.position.set(0, -0.65, 0.65);
    hammerMesh.visible = false;
    rightArmPivot.add(hammerMesh);

    // 3D Weapon 11: Rotating 6-Barrel Minigun (미니건)
    const minigunMesh = new THREE.Group();
    const mgBody = makeBox(0.55, 0.58, 1.4, mats.darkSteel);
    mgBody.position.set(0, 0.0, 0.6);
    const mgAmmo = makeBox(0.42, 0.65, 0.65, makeMat({ color: 0x3f6212 }));
    mgAmmo.position.set(0, -0.52, 0.65);
    const mgBarrelSpin = new THREE.Group();
    mgBarrelSpin.position.set(0, 0.05, 2.35);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      const b = makeCyl(0.06, 0.06, 2.25, 6, mats.steel, false, false);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0);
      mgBarrelSpin.add(b);
    }
    const mgRing = makeCyl(0.28, 0.28, 0.18, 8, mats.gold, false, false);
    mgRing.rotation.x = Math.PI / 2;
    mgRing.position.z = 0.65;
    mgBarrelSpin.add(mgRing);
    const mgFlash = new THREE.Mesh(getSphereGeo(0.52, 7), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    mgFlash.position.set(0, 0.05, 3.65);
    mgFlash.visible = false;
    minigunMesh.add(mgBody, mgAmmo, mgBarrelSpin, mgFlash);
    minigunMesh.position.set(0, -0.62, 0.5);
    minigunMesh.visible = false;
    rightArmPivot.add(minigunMesh);

    bodyGroup.add(leftLeg, rightLeg, torso, backpack, head, cap, visor, hazmatGear, leftArm, rightArmPivot);

    function setHazmatVisual(active) {
      hazmatGear.visible = active;
      cap.visible = !active;
      visor.visible = !active;
      backpack.visible = !active;
      const bodyMat = active ? hazmatSuitMat : jacketMat;
      const legMat = active ? hazmatSuitMat : pantsMat;
      torso.material = bodyMat;
      leftArm.material = bodyMat;
      rightArm.material = bodyMat;
      leftLeg.material = legMat;
      rightLeg.material = legMat;
    }

    // Aim indicator ring under player
    const aimRing = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 1.85, 24),
      new THREE.MeshBasicMaterial({ color: ringHex, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    aimRing.rotation.x = -Math.PI / 2;
    aimRing.position.y = 0.15;
    root.add(aimRing);

    return {
      root,
      bodyGroup,
      leftLeg,
      rightLeg,
      leftArm,
      rightArmPivot,
      weapons: [swordMesh, spearMesh, bowMesh, shotgunMesh, rifleMesh, sniperMesh, bazookaMesh, axeMesh, flameMesh, laserMesh, hammerMesh, minigunMesh],
      loadedArrow,
      minigunBarrel: mgBarrelSpin,
      muzzleFlashes: {
        shotgun: sgFlash,
        rifle: rfFlash,
        sniper: snFlash,
        bazooka: bzFlash,
        flamethrower: flFlash,
        laser: lsFlash,
        minigun: mgFlash,
      },
      setHazmatVisual,
    };
  }

  // 3D Monsters & Boss Cores & Giant Radioactive Titan Boss!
  function createEnemy3D(type) {
    const g = new THREE.Group();

    if (type === 'bossKraken') {
      // Boss 1: Giant Radioactive Kraken (거대 방사능 크라켄)
      const krakMat = makeMat({ color: 0x9333ea, roughness: 0.45 });
      const krakDark = makeMat({ color: 0x581c87, roughness: 0.55 });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const head = makeSphere(3.4, 10, krakMat);
      head.scale.set(1.0, 1.35, 1.0);
      head.position.y = 4.6;
      const crest = makeSphere(1.3, 8, mats.radGlow, false);
      crest.position.set(0, 8.2, -0.4);
      const e1 = makeSphere(0.55, 6, eyeMat, false); e1.position.set(-1.3, 4.9, 2.8);
      const e2 = makeSphere(0.55, 6, eyeMat, false); e2.position.set(1.3, 4.9, 2.8);
      const e3 = makeSphere(0.42, 6, eyeMat, false); e3.position.set(0, 6.2, 2.95);
      g.add(head, crest, e1, e2, e3);
      const tentacles = [];
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        const t = makeCyl(0.65, 0.25, 4.6, 7, i % 2 === 0 ? krakMat : krakDark);
        t.position.set(Math.cos(a) * 3.1, 1.8, Math.sin(a) * 3.1);
        t.rotation.z = -Math.cos(a) * 0.65;
        t.rotation.x = Math.sin(a) * 0.65;
        g.add(t);
        tentacles.push(t);
      }
      g.userData.tentacles = tentacles;
      g.userData.chestCore = crest;
      return g;
    }

    if (type === 'bossOverlord') {
      // Boss 2: Ruined City Overlord (폐도시 군주 · 데스 로드 - Crown + Giant Radioactive Greatsword!)
      const cloakMat = makeMat({ color: 0x18181b, roughness: 0.85 });
      const skinMat = makeMat({ color: 0x4d7c0f, roughness: 0.75 });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
      const legL = makeBox(1.2, 2.8, 1.2, cloakMat); legL.position.set(-1.0, 1.4, 0);
      const legR = makeBox(1.2, 2.8, 1.2, cloakMat); legR.position.set(1.0, 1.4, 0);
      const torso = makeBox(3.4, 4.0, 2.0, cloakMat); torso.position.y = 4.8;
      const cape = makeBox(3.8, 5.2, 0.35, mats.rust, false, false); cape.position.set(0, 4.2, -1.2);
      const head = makeBox(2.0, 2.0, 2.0, skinMat); head.position.y = 7.9;
      const eL = makeBox(0.45, 0.25, 0.2, eyeMat, false, false); eL.position.set(-0.48, 8.1, 1.0);
      const eR = makeBox(0.45, 0.25, 0.2, eyeMat, false, false); eR.position.set(0.48, 8.1, 1.0);
      // Golden Crown
      const crown = makeCyl(1.15, 1.0, 0.85, 6, mats.gold, false, false); crown.position.y = 9.35;
      // Articulated Arms + Giant Greatsword!
      const armLPivot = new THREE.Group();
      armLPivot.position.set(-2.3, 6.2, 0);
      const armL = makeBox(1.0, 3.2, 1.0, skinMat); armL.position.set(0, -1.4, 0.4); armL.rotation.x = -0.5;
      armLPivot.add(armL);

      const armRPivot = new THREE.Group();
      armRPivot.position.set(2.3, 6.2, 0);
      const armR = makeBox(1.0, 3.2, 1.0, skinMat); armR.position.set(0, -1.4, 0.4); armR.rotation.x = -0.5;
      const swGuard = makeBox(2.4, 0.45, 0.5, mats.gold, false, false); swGuard.position.set(0, -2.5, 1.4);
      const swBlade = makeBox(0.65, 0.28, 7.6, mats.radGlow, false, false); swBlade.position.set(0, -2.5, 5.3);
      armRPivot.add(armR, swGuard, swBlade);

      g.add(legL, legR, torso, cape, head, eL, eR, crown, armLPivot, armRPivot);
      g.userData.legL = legL;
      g.userData.legR = legR;
      g.userData.armL = armLPivot;
      g.userData.armR = armRPivot;
      return g;
    }

    if (type === 'bossMecha') {
      // Boss 4: Omega Nuclear Mecha (최종 병기: 오메가 핵 메카 - Twin Arm Cannons + Fusion Jetpack!)
      const chassisMat = makeMat({ color: 0x0f172a, roughness: 0.4, metalness: 0.65 });
      const redVisor = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const legL = makeBox(1.6, 3.4, 1.8, chassisMat); legL.position.set(-1.55, 1.7, 0);
      const legR = makeBox(1.6, 3.4, 1.8, chassisMat); legR.position.set(1.55, 1.7, 0);
      const torso = makeBox(4.8, 4.4, 3.4, chassisMat); torso.position.y = 5.4;
      const stripe = makeBox(4.95, 0.7, 3.55, mats.yellowStripe, false, false); stripe.position.y = 4.1;
      const chestCore = makeCyl(1.1, 1.1, 0.6, 10, mats.radGlow, false, false);
      chestCore.rotation.x = Math.PI / 2;
      chestCore.position.set(0, 5.7, 1.6);
      const head = makeBox(2.6, 1.8, 2.2, mats.darkSteel); head.position.y = 8.4;
      const visor = makeBox(2.1, 0.52, 0.3, redVisor, false, false); visor.position.set(0, 8.45, 1.12);
      const jetpack = makeBox(3.4, 3.2, 1.4, mats.darkSteel); jetpack.position.set(0, 5.8, -2.2);
      const boosterL = makeCyl(0.55, 0.75, 1.2, 8, redVisor, false, false); boosterL.position.set(-1.0, 3.9, -2.3);
      const boosterR = makeCyl(0.55, 0.75, 1.2, 8, redVisor, false, false); boosterR.position.set(1.0, 3.9, -2.3);

      // Twin Arm Cannons!
      const armLPivot = new THREE.Group();
      armLPivot.position.set(-3.2, 6.2, 0.2);
      const cannonL = makeCyl(0.62, 0.72, 4.6, 8, mats.steel);
      cannonL.rotation.x = Math.PI / 2;
      cannonL.position.set(0, -0.6, 1.9);
      const muzzleL = makeCyl(0.45, 0.45, 0.35, 8, redVisor, false, false);
      muzzleL.rotation.x = Math.PI / 2;
      muzzleL.position.set(0, -0.6, 4.25);
      armLPivot.add(cannonL, muzzleL);

      const armRPivot = new THREE.Group();
      armRPivot.position.set(3.2, 6.2, 0.2);
      const cannonR = makeCyl(0.62, 0.72, 4.6, 8, mats.steel);
      cannonR.rotation.x = Math.PI / 2;
      cannonR.position.set(0, -0.6, 1.9);
      const muzzleR = makeCyl(0.45, 0.45, 0.35, 8, redVisor, false, false);
      muzzleR.rotation.x = Math.PI / 2;
      muzzleR.position.set(0, -0.6, 4.25);
      armRPivot.add(cannonR, muzzleR);

      const halo = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.24, 8, 18), mats.yellowStripe);
      halo.position.set(0, 6.2, -2.8);

      g.add(legL, legR, torso, stripe, chestCore, head, visor, jetpack, boosterL, boosterR, armLPivot, armRPivot, halo);
      g.userData.legL = legL;
      g.userData.legR = legR;
      g.userData.armL = armLPivot;
      g.userData.armR = armRPivot;
      g.userData.chestCore = chestCore;
      g.userData.halo = halo;
      return g;
    }

    if (type === 'boss') {
      // Giant 3D Radioactive Titan Boss (최종 보스: 방사능 거신)
      const armorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.45 });
      const fleshMat = new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.75 });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const spikeMat = new THREE.MeshStandardMaterial({ color: 0xa3e635, emissive: 0x65a30d, emissiveIntensity: 0.9 });

      // Heavy Legs
      const legL = makeBox(1.5, 3.0, 1.6, armorMat); legL.position.set(-1.35, 1.5, 0);
      const legR = makeBox(1.5, 3.0, 1.6, armorMat); legR.position.set(1.35, 1.5, 0);

      // Massive Armored Torso + Glowing Nuclear Chest Core
      const torso = makeBox(4.4, 4.2, 2.8, armorMat); torso.position.y = 5.0;
      const chestCore = makeSphere(1.15, 12, mats.radGlow, false);
      chestCore.position.set(0, 5.1, 1.35);

      // Spiked Pauldrons (Shoulders)
      const shL = makeSphere(1.45, 10, fleshMat); shL.position.set(-2.8, 6.7, 0);
      const shR = makeSphere(1.45, 10, fleshMat); shR.position.set(2.8, 6.7, 0);
      const spL = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.3, 6), spikeMat);
      spL.position.set(-3.3, 8.2, 0); spL.rotation.z = 0.45;
      const spR = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.3, 6), spikeMat);
      spR.position.set(3.3, 8.2, 0); spR.rotation.z = -0.45;

      // Articulated Massive Arms & Glowing Knuckles
      const armLPivot = new THREE.Group();
      armLPivot.position.set(-3.0, 6.3, 0);
      const armL = makeBox(1.25, 3.8, 1.3, fleshMat); armL.position.set(0, -1.7, 0.4); armL.rotation.x = -0.35;
      const fistL = makeSphere(0.95, 8, spikeMat, false); fistL.position.set(0, -3.5, 1.15);
      armLPivot.add(armL, fistL);

      const armRPivot = new THREE.Group();
      armRPivot.position.set(3.0, 6.3, 0);
      const armR = makeBox(1.25, 3.8, 1.3, fleshMat); armR.position.set(0, -1.7, 0.4); armR.rotation.x = -0.35;
      const fistR = makeSphere(0.95, 8, spikeMat, false); fistR.position.set(0, -3.5, 1.15);
      armRPivot.add(armR, fistR);

      // Horned Head + Blazing Red Eyes
      const head = makeBox(2.2, 2.1, 2.1, fleshMat); head.position.y = 8.15;
      const eyeL = makeBox(0.55, 0.32, 0.25, eyeMat, false, false); eyeL.position.set(-0.52, 8.3, 1.05);
      const eyeR = makeBox(0.55, 0.32, 0.25, eyeMat, false, false); eyeR.position.set(0.52, 8.3, 1.05);
      const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.9, 6), mats.gold);
      hornL.position.set(-0.95, 9.75, 0.2); hornL.rotation.z = 0.35;
      const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.9, 6), mats.gold);
      hornR.position.set(0.95, 9.75, 0.2); hornR.rotation.z = -0.35;

      // Rotating Radioactive Halo Ring Behind Back
      const halo = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.28, 10, 24), spikeMat);
      halo.position.set(0, 6.4, -1.75);

      // Boss Aura Light (skip extra dynamic PointLight on mobile GPUs!)
      const light = IS_MOBILE_PERF ? null : new THREE.PointLight(0xa3e635, 3.2, 46);
      if (light) {
        light.position.set(0, 6.5, 1.5);
        g.add(legL, legR, torso, chestCore, shL, shR, spL, spR, armLPivot, armRPivot, head, eyeL, eyeR, hornL, hornR, halo, light);
      } else {
        g.add(legL, legR, torso, chestCore, shL, shR, spL, spR, armLPivot, armRPivot, head, eyeL, eyeR, hornL, hornR, halo);
      }
      g.userData.legL = legL;
      g.userData.legR = legR;
      g.userData.armL = armLPivot;
      g.userData.armR = armRPivot;
      g.userData.halo = halo;
      g.userData.chestCore = chestCore;
      g.userData.light = light;
      return g;
    }

    if (type === 'cityCore' || type === 'labCore') {
      const isLab = type === 'labCore';
      const base = makeCyl(3.8, 4.4, 2.0, 10, mats.darkSteel);
      base.position.y = 1.0;
      const corePillar = makeCyl(2.2, 2.6, isLab ? 7.5 : 6.2, 10, mats.radGlow);
      corePillar.position.y = isLab ? 5.2 : 4.5;
      const orb = makeSphere(2.1, 10, mats.radGlow, false);
      orb.position.y = isLab ? 9.8 : 8.2;

      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.32, 8, 18), isLab ? mats.yellowStripe : mats.radGlow);
      ring1.position.y = isLab ? 6.5 : 5.5;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.25, 8, 18), mats.radGlow);
      ring2.position.y = isLab ? 6.5 : 5.5;
      ring2.rotation.x = Math.PI / 3;

      const light = IS_MOBILE_PERF ? null : new THREE.PointLight(0xa3e635, 3.0, 42);
      if (light) {
        light.position.y = 8;
        g.add(base, corePillar, orb, ring1, ring2, light);
      } else {
        g.add(base, corePillar, orb, ring1, ring2);
      }
      g.userData.ring1 = ring1;
      g.userData.ring2 = ring2;
      g.userData.orb = orb;
      return g;
    }

    if (type === 'octopus') {
      const head = makeSphere(1.35, 12, mats.octopus);
      head.scale.set(1, 1.15, 1);
      head.position.y = 1.9;
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const e1 = makeSphere(0.24, 6, eyeMat, false); e1.position.set(-0.45, 2.0, 1.15);
      const e2 = makeSphere(0.24, 6, eyeMat, false); e2.position.set(0.45, 2.0, 1.15);
      g.add(head, e1, e2);
      const tentacles = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        const t = makeCyl(0.28, 0.14, 1.7, 7, mats.octopus);
        t.position.set(Math.cos(a) * 1.15, 0.75, Math.sin(a) * 1.15);
        t.rotation.z = -Math.cos(a) * 0.55;
        t.rotation.x = Math.sin(a) * 0.55;
        g.add(t);
        tentacles.push(t);
      }
      g.userData.tentacles = tentacles;
    } else if (type === 'boar') {
      const fur = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.92 });
      const body = makeBox(1.7, 1.35, 2.5, fur);
      body.position.y = 1.25;
      const snout = makeBox(0.95, 0.65, 0.7, mats.rust);
      snout.position.set(0, 1.05, 1.45);
      const t1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.75, 6), mats.sucker);
      t1.position.set(-0.55, 1.15, 1.65); t1.rotation.x = 0.6;
      const t2 = t1.clone(); t2.position.x = 0.55;
      g.add(body, snout, t1, t2);
      for (const [lx, lz] of [[-0.55, 0.8], [0.55, 0.8], [-0.55, -0.8], [0.55, -0.8]]) {
        const leg = makeBox(0.38, 0.8, 0.38, mats.darkWood);
        leg.position.set(lx, 0.4, lz);
        g.add(leg);
      }
    } else if (type === 'slime') {
      const slimeMat = new THREE.MeshStandardMaterial({
        color: 0x84cc16,
        emissive: 0x4d7c0f,
        emissiveIntensity: 0.6,
        transparent: true,
        opacity: 0.85,
        roughness: 0.2,
      });
      const blob = makeSphere(1.5, 12, slimeMat);
      blob.scale.set(1.15, 0.85, 1.15);
      blob.position.y = 1.1;
      const core = makeSphere(0.55, 8, mats.radGlow, false);
      core.position.y = 1.05;
      g.add(blob, core);
      g.userData.blob = blob;
    } else if (type === 'zombie') {
      const zSkin = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85 });
      const zShirt = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
      const torso = makeBox(1.3, 1.45, 0.8, zShirt); torso.position.y = 1.85;
      const head = makeBox(0.95, 0.95, 0.95, zSkin); head.position.y = 3.05;
      const a1 = makeBox(0.38, 0.38, 1.35, zSkin); a1.position.set(-0.85, 2.15, 0.65);
      const a2 = makeBox(0.38, 0.38, 1.35, zSkin); a2.position.set(0.85, 2.15, 0.65);
      const l1 = makeBox(0.48, 1.15, 0.48, mats.darkSteel); l1.position.set(-0.35, 0.58, 0);
      const l2 = makeBox(0.48, 1.15, 0.48, mats.darkSteel); l2.position.set(0.35, 0.58, 0);
      g.add(torso, head, a1, a2, l1, l2);
    } else if (type === 'spitter') {
      const spMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x15803d, emissiveIntensity: 0.45 });
      const body = makeSphere(1.3, 10, spMat);
      body.position.y = 1.65;
      const mouth = makeCyl(0.55, 0.75, 0.9, 8, mats.radGlow);
      mouth.rotation.x = Math.PI / 2;
      mouth.position.set(0, 1.85, 1.25);
      g.add(body, mouth);
    } else {
      // Lab Guard Robot (실험실 경비봇)
      const body = makeBox(1.9, 2.1, 1.5, mats.steel);
      body.position.y = 2.0;
      const head = makeBox(1.35, 1.0, 1.2, mats.darkSteel);
      head.position.y = 3.55;
      const visor = makeBox(1.1, 0.32, 0.2, new THREE.MeshBasicMaterial({ color: 0xef4444 }), false, false);
      visor.position.set(0, 3.6, 0.62);
      const l1 = makeBox(0.55, 1.0, 0.65, mats.darkSteel); l1.position.set(-0.55, 0.5, 0);
      const l2 = makeBox(0.55, 1.0, 0.65, mats.darkSteel); l2.position.set(0.55, 0.5, 0);
      const ant = makeCyl(0.06, 0.06, 0.9, 6, mats.gold, false, false); ant.position.set(0, 4.45, 0);
      g.add(body, head, visor, l1, l2, ant);
    }

    return g;
  }

  return {
    mats,
    buildWorld,
    createBerryBush3D,
    createPickup3D,
    createPlayer3D,
    createEnemy3D,
  };
})();
