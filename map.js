// Expanded Blueprint Island Map Geometry (3200 x 3840 - 2.5x Larger World!) & Dynamic Radiation Spreading
const WORLD_W = 3200;
const WORLD_H = 3840;

// Island coastline polygon faithfully scaled 1.6x from the user's hand-drawn blueprint!
const ISLAND_POLY = [
  { x: 1344, y: 344 },
  { x: 1792, y: 312 },
  { x: 2336, y: 360 },
  { x: 2656, y: 544 },
  { x: 2808, y: 928 },
  { x: 2808, y: 1568 },
  { x: 2760, y: 2208 },
  { x: 2704, y: 2864 },
  { x: 2640, y: 3392 },
  { x: 2432, y: 3544 },
  { x: 1920, y: 3488 },
  { x: 1312, y: 3496 },
  { x: 736, y: 3544 },
  { x: 520, y: 3416 },
  { x: 432, y: 3072 },
  { x: 424, y: 2560 },
  { x: 472, y: 2112 },
  { x: 624, y: 1776 },
  { x: 832, y: 1552 },
  { x: 1184, y: 1592 },
  { x: 1536, y: 1592 },
  { x: 1632, y: 1672 },
  // Deep central sea bay curving up-right then up-left
  { x: 1840, y: 1800 },
  { x: 1992, y: 1688 },
  { x: 1864, y: 1456 },
  { x: 1544, y: 1256 },
  { x: 1312, y: 1048 },
  { x: 1208, y: 736 },
  { x: 1232, y: 480 },
];

// Curved river (강) scaled cleanly across the expanded island
const RIVER_CURVE = [
  { x: 1784, y: 1736, r: 86 },
  { x: 1504, y: 1792, r: 84 },
  { x: 1192, y: 1896, r: 86 },
  { x: 944, y: 2120, r: 92 },
  { x: 872, y: 2400, r: 88 },
  { x: 984, y: 2664, r: 84 },
  { x: 1248, y: 2792, r: 78 },
  { x: 1544, y: 2808, r: 66 },
];

// 3 Wooden bridges across the wider curved river for smooth exploration!
const BRIDGES = [
  { x: 1330, y: 1850, w: 96, h: 215, angle: -0.32 },
  { x: 904, y: 2256, w: 230, h: 88, angle: -0.18 },
  { x: 1352, y: 2802, w: 96, h: 210, angle: 0.08 },
];

// Expanded Named Zones matching the blueprint + 4 Boss Arena locations!
const ZONES = {
  base: {
    id: 'base',
    name: '안전 기지 (집)',
    x: 632,
    y: 3288,
    r: 235,
  },
  ruinedCity: {
    id: 'city',
    name: '폐도시 (방사능 퍼짐)',
    x: 1736,
    y: 680,
    rx: 530,
    ry: 340,
    corePos: { x: 1728, y: 640 },
  },
  radZone: {
    id: 'radZone',
    name: '방사능 지역',
    x: 2104,
    y: 2072,
    rx: 445,
    ry: 390,
  },
  nuclearLab: {
    id: 'lab',
    name: '핵 실험실 (방사능 퍼짐)',
    x: 2320,
    y: 2904,
    rx: 405,
    ry: 545,
    corePos: { x: 2360, y: 2940 },
  },
};

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 0.0001) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return { dist: Math.hypot(px - cx, py - cy), t };
}

function isOnBridge(x, y) {
  for (const b of BRIDGES) {
    const dx = x - b.x;
    const dy = y - b.y;
    const cos = Math.cos(-b.angle);
    const sin = Math.sin(-b.angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    if (Math.abs(lx) <= b.w * 0.5 && Math.abs(ly) <= b.h * 0.5) {
      return true;
    }
  }
  return false;
}

function isInRiver(x, y) {
  for (let i = 0; i < RIVER_CURVE.length - 1; i++) {
    const a = RIVER_CURVE[i];
    const b = RIVER_CURVE[i + 1];
    const res = distToSegment(x, y, a.x, a.y, b.x, b.y);
    const radius = a.r + (b.r - a.r) * res.t;
    if (res.dist < radius) return true;
  }
  return false;
}

function isLand(x, y) {
  if (x < 60 || x > WORLD_W - 60 || y < 60 || y > WORLD_H - 60) return false;
  if (!pointInPoly(x, y, ISLAND_POLY)) return false;
  if (isInRiver(x, y) && !isOnBridge(x, y)) return false;
  return true;
}

function isNearWater(x, y, pad = 135) {
  if (!isLand(x, y)) return false;
  const dirs = [
    [pad, 0], [-pad, 0], [0, pad], [0, -pad],
    [pad * 0.7, pad * 0.7], [-pad * 0.7, pad * 0.7],
    [pad * 0.7, -pad * 0.7], [-pad * 0.7, -pad * 0.7],
  ];
  for (const [dx, dy] of dirs) {
    if (!pointInPoly(x + dx, y + dy, ISLAND_POLY) || isInRiver(x + dx, y + dy)) {
      return true;
    }
  }
  return false;
}

function inEllipse(x, y, cx, cy, rx, ry) {
  const nx = (x - cx) / rx;
  const ny = (y - cy) / ry;
  return nx * nx + ny * ny <= 1;
}

function getZoneAt(x, y) {
  if (!pointInPoly(x, y, ISLAND_POLY)) return '바다';
  if (isInRiver(x, y) && !isOnBridge(x, y)) return '강';
  if (Math.hypot(x - ZONES.base.x, y - ZONES.base.y) <= ZONES.base.r) {
    return ZONES.base.name;
  }
  if (inEllipse(x, y, ZONES.ruinedCity.x, ZONES.ruinedCity.y, ZONES.ruinedCity.rx, ZONES.ruinedCity.ry)) {
    return ZONES.ruinedCity.name;
  }
  if (inEllipse(x, y, ZONES.nuclearLab.x, ZONES.nuclearLab.y, ZONES.nuclearLab.rx, ZONES.nuclearLab.ry)) {
    return ZONES.nuclearLab.name;
  }
  if (inEllipse(x, y, ZONES.radZone.x, ZONES.radZone.y, ZONES.radZone.rx, ZONES.radZone.ry)) {
    return ZONES.radZone.name;
  }
  if (isOnBridge(x, y)) return '강 다리';
  if (isNearWater(x, y, 120)) return '해안가 / 강가';
  return '평원 지대';
}

// Live radiation intensity (0..1) scaled to the expanded island
function getRadiationIntensity(x, y, radSpread, cityAlive, labAlive) {
  if (Math.hypot(x - ZONES.base.x, y - ZONES.base.y) <= ZONES.base.r * 0.92) {
    return 0;
  }

  let level = 0;

  if (cityAlive) {
    const cityRadius = 460 + radSpread * 720;
    const dCity = Math.hypot(x - ZONES.ruinedCity.corePos.x, y - ZONES.ruinedCity.corePos.y);
    if (dCity < cityRadius) {
      level = Math.max(level, Math.min(1, (1 - dCity / cityRadius) * 1.15));
    }
  }

  if (labAlive) {
    const labRadius = 500 + radSpread * 800;
    const dLab = Math.hypot(x - ZONES.nuclearLab.corePos.x, y - ZONES.nuclearLab.corePos.y);
    if (dLab < labRadius) {
      level = Math.max(level, Math.min(1, (1 - dLab / labRadius) * 1.35));
    }
  }

  if (cityAlive || labAlive) {
    const dMid = Math.hypot(x - ZONES.radZone.x, y - ZONES.radZone.y);
    const midRadius = 400 + radSpread * 250;
    if (dMid < midRadius) {
      const mult = cityAlive && labAlive ? 0.55 : 0.25;
      level = Math.max(level, (1 - dMid / midRadius) * mult);
    }
  }

  return level;
}

// Generate props & solid obstacles across the huge 3200 x 3840 island
function generateMapProps() {
  const obstacles = [];
  const decor = [];

  // Safe Base cabin (bottom-left corner)
  obstacles.push({ x: 560, y: 3350, r: 42, type: 'cabin' });

  // Expanded Ruined City buildings (leaving wide avenues & boss arena around core/boss)
  const cityBuildings = [
    { x: 1410, y: 495, w: 115, h: 78 },
    { x: 2040, y: 470, w: 120, h: 82 },
    { x: 1385, y: 800, w: 105, h: 72 },
    { x: 2065, y: 815, w: 112, h: 76 },
    { x: 2370, y: 670, w: 108, h: 86 },
    { x: 2480, y: 950, w: 102, h: 74 },
    { x: 1550, y: 1020, w: 96, h: 68 },
  ];
  for (const b of cityBuildings) obstacles.push({ ...b, type: 'ruin' });

  // Rusted cars in Ruined City
  const cars = [
    { x: 1615, y: 880, w: 58, h: 30 },
    { x: 1895, y: 450, w: 58, h: 30 },
    { x: 2215, y: 985, w: 58, h: 30 },
    { x: 2380, y: 1240, w: 58, h: 30 },
  ];
  for (const c of cars) obstacles.push({ ...c, type: 'car' });

  // Expanded Nuclear Lab bunkers (spacious arena for Omega Mecha Boss & Reactor Core)
  const labStructures = [
    { x: 2080, y: 2560, w: 88, h: 62 },
    { x: 2545, y: 2610, w: 92, h: 66 },
    { x: 2530, y: 3210, w: 98, h: 68 },
    { x: 2100, y: 3250, w: 86, h: 62 },
    { x: 1960, y: 2910, w: 72, h: 64 },
  ];
  for (const s of labStructures) obstacles.push({ ...s, type: 'labWall' });

  let seed = 20261226;
  function rand() {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  }

  // Boss spawn clearings so bosses never spawn stuck in a tree
  const clearings = [
    { x: ZONES.base.x, y: ZONES.base.y, r: 270 },
    { x: ZONES.ruinedCity.corePos.x, y: ZONES.ruinedCity.corePos.y, r: 170 },
    { x: ZONES.nuclearLab.corePos.x, y: ZONES.nuclearLab.corePos.y, r: 190 },
    { x: 960, y: 1740, r: 170 },   // Kraken Boss clearing
    { x: 1730, y: 920, r: 170 },   // City Overlord Boss clearing
    { x: 2080, y: 2060, r: 190 },  // Titan Boss clearing
    { x: 2280, y: 2740, r: 180 },  // Omega Mecha Boss clearing
  ];

  function tooCloseToObstacle(x, y, minDist) {
    for (const cl of clearings) {
      if (Math.hypot(x - cl.x, y - cl.y) < cl.r) return true;
    }
    for (const b of BRIDGES) {
      if (Math.hypot(x - b.x, y - b.y) < 175) return true;
    }
    for (const o of obstacles) {
      const or = o.r || Math.max(o.w, o.h) * 0.65;
      if (Math.hypot(x - o.x, y - o.y) < or + minDist) return true;
    }
    return false;
  }

  // Trees, dead trees, rocks, barrels distributed across the larger island (balanced count for mobile!)
  for (let i = 0; i < 185; i++) {
    const x = 440 + rand() * 2340;
    const y = 340 + rand() * 3160;
    if (!isLand(x, y)) continue;
    if (isNearWater(x, y, 48)) continue;
    if (tooCloseToObstacle(x, y, 75)) continue;

    const zone = getZoneAt(x, y);
    if (zone === ZONES.ruinedCity.name || zone === ZONES.nuclearLab.name) {
      if (rand() < 0.45) obstacles.push({ x, y, r: 16, type: 'barrel' });
    } else if (zone === ZONES.radZone.name) {
      obstacles.push({ x, y, r: 22, type: rand() < 0.6 ? 'deadTree' : 'barrel' });
    } else {
      obstacles.push({ x, y, r: 24, type: rand() < 0.78 ? 'tree' : 'rock' });
    }
  }

  for (let i = 0; i < 160; i++) {
    const x = 440 + rand() * 2340;
    const y = 340 + rand() * 3160;
    if (!isLand(x, y)) continue;
    const zone = getZoneAt(x, y);
    if (zone === ZONES.radZone.name || zone === ZONES.nuclearLab.name || zone === ZONES.ruinedCity.name) {
      decor.push({ x, y, r: 14 + rand() * 22, type: 'puddle' });
    }
  }

  return { obstacles, decor };
}
