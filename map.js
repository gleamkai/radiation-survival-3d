// Blueprint Island Map Geometry & Dynamic Radiation Spreading
const WORLD_W = 2000;
const WORLD_H = 2400;

// Island coastline polygon faithfully matching the user's hand-drawn map:
// Sea (바다) on the left with a deep central bay, Ruined City at top, Nuclear Lab at bottom-right, Base at bottom-left.
const ISLAND_POLY = [
  { x: 840, y: 215 },
  { x: 1120, y: 195 },
  { x: 1460, y: 225 },
  { x: 1660, y: 340 },
  { x: 1755, y: 580 },
  { x: 1755, y: 980 },
  { x: 1725, y: 1380 },
  { x: 1690, y: 1790 },
  { x: 1650, y: 2120 },
  { x: 1520, y: 2215 },
  { x: 1200, y: 2180 },
  { x: 820, y: 2185 },
  { x: 460, y: 2215 },
  { x: 325, y: 2135 },
  { x: 270, y: 1920 },
  { x: 265, y: 1600 },
  { x: 295, y: 1320 },
  { x: 390, y: 1110 },
  { x: 520, y: 970 },
  { x: 740, y: 995 },
  { x: 960, y: 995 },
  { x: 1020, y: 1045 },
  // Central sea bay curving up-right then up-left
  { x: 1150, y: 1125 },
  { x: 1245, y: 1055 },
  { x: 1165, y: 910 },
  { x: 965, y: 785 },
  { x: 820, y: 655 },
  { x: 755, y: 460 },
  { x: 770, y: 300 },
];

// Curved river (강) branching from the central bay, sweeping west-south and ending inland
const RIVER_CURVE = [
  { x: 1115, y: 1085, r: 58 },
  { x: 940, y: 1120, r: 56 },
  { x: 745, y: 1185, r: 58 },
  { x: 590, y: 1325, r: 62 },
  { x: 545, y: 1500, r: 60 },
  { x: 615, y: 1665, r: 56 },
  { x: 780, y: 1745, r: 52 },
  { x: 965, y: 1755, r: 44 },
];

// Wooden bridges across the river so the player can move smoothly across the island
const BRIDGES = [
  { x: 565, y: 1410, w: 155, h: 66, angle: -0.18 },
  { x: 845, y: 1752, w: 72, h: 145, angle: 0.08 },
];

// Named zones matching the blueprint
const ZONES = {
  base: {
    id: 'base',
    name: '안전 기지 (집)',
    x: 395,
    y: 2055,
    r: 175,
  },
  ruinedCity: {
    id: 'city',
    name: '폐도시 (방사능 퍼짐)',
    x: 1085,
    y: 425,
    rx: 335,
    ry: 215,
    corePos: { x: 1080, y: 405 },
  },
  radZone: {
    id: 'radZone',
    name: '방사능 지역',
    x: 1315,
    y: 1295,
    rx: 280,
    ry: 245,
  },
  nuclearLab: {
    id: 'lab',
    name: '핵 실험실 (방사능 퍼짐)',
    x: 1450,
    y: 1815,
    rx: 255,
    ry: 345,
    corePos: { x: 1475, y: 1835 },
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
  if (x < 40 || x > WORLD_W - 40 || y < 40 || y > WORLD_H - 40) return false;
  if (!pointInPoly(x, y, ISLAND_POLY)) return false;
  if (isInRiver(x, y) && !isOnBridge(x, y)) return false;
  return true;
}

function isNearWater(x, y, pad = 95) {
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
  if (isNearWater(x, y, 85)) return '해안가 / 강가';
  return '평원 지대';
}

// Compute live radiation intensity (0..1) at any point, including dynamic spread from Ruined City & Nuclear Lab!
function getRadiationIntensity(x, y, radSpread, cityAlive, labAlive) {
  // Safe base completely shields against radiation
  if (Math.hypot(x - ZONES.base.x, y - ZONES.base.y) <= ZONES.base.r * 0.92) {
    return 0;
  }

  let level = 0;

  // 1. Ruined City spreading radiation
  if (cityAlive) {
    const cityRadius = 290 + radSpread * 460;
    const dCity = Math.hypot(x - ZONES.ruinedCity.corePos.x, y - ZONES.ruinedCity.corePos.y);
    if (dCity < cityRadius) {
      level = Math.max(level, Math.min(1, (1 - dCity / cityRadius) * 1.15));
    }
  }

  // 2. Nuclear Lab spreading radiation (stronger!)
  if (labAlive) {
    const labRadius = 310 + radSpread * 520;
    const dLab = Math.hypot(x - ZONES.nuclearLab.corePos.x, y - ZONES.nuclearLab.corePos.y);
    if (dLab < labRadius) {
      level = Math.max(level, Math.min(1, (1 - dLab / labRadius) * 1.35));
    }
  }

  // 3. Central Radiation Zone ambient radiation (reduces once both cores are destroyed)
  if (cityAlive || labAlive) {
    const dMid = Math.hypot(x - ZONES.radZone.x, y - ZONES.radZone.y);
    const midRadius = 250 + radSpread * 160;
    if (dMid < midRadius) {
      const mult = cityAlive && labAlive ? 0.55 : 0.25;
      level = Math.max(level, (1 - dMid / midRadius) * mult);
    }
  }

  return level;
}

// Generate static props & solid obstacles (buildings, trees, rocks, lab walls)
function generateMapProps() {
  const obstacles = []; // solid collision objects {x, y, r, type, w, h}
  const decor = [];     // non-blocking ground details

  // Safe Base cabin (bottom-left corner)
  obstacles.push({ x: 350, y: 2095, r: 38, type: 'cabin' });

  // Ruined City buildings (top zone) - leaving clear paths to the core at (1080, 405)
  const cityBuildings = [
    { x: 890, y: 310, w: 96, h: 64 },
    { x: 1265, y: 295, w: 105, h: 68 },
    { x: 870, y: 495, w: 86, h: 60 },
    { x: 1280, y: 505, w: 94, h: 64 },
    { x: 1475, y: 420, w: 88, h: 72 },
  ];
  for (const b of cityBuildings) {
    obstacles.push({ ...b, type: 'ruin' });
  }

  // Rusted cars in Ruined City
  const cars = [
    { x: 1010, y: 550, w: 54, h: 28 },
    { x: 1185, y: 280, w: 54, h: 28 },
    { x: 1385, y: 615, w: 54, h: 28 },
  ];
  for (const c of cars) {
    obstacles.push({ ...c, type: 'car' });
  }

  // Nuclear Lab structures (bottom-right) - leaving spacious entrances from north & west
  const labStructures = [
    { x: 1315, y: 1625, w: 72, h: 52 },
    { x: 1585, y: 1650, w: 78, h: 58 },
    { x: 1575, y: 2010, w: 88, h: 62 },
    { x: 1320, y: 2035, w: 74, h: 54 },
  ];
  for (const s of labStructures) {
    obstacles.push({ ...s, type: 'labWall' });
  }

  // Deterministic pseudo-random for trees, rocks, barrels
  let seed = 20261226;
  function rand() {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  }

  function tooCloseToObstacle(x, y, minDist) {
    if (Math.hypot(x - ZONES.base.x, y - ZONES.base.y) < 190) return true;
    if (Math.hypot(x - ZONES.ruinedCity.corePos.x, y - ZONES.ruinedCity.corePos.y) < 130) return true;
    if (Math.hypot(x - ZONES.nuclearLab.corePos.x, y - ZONES.nuclearLab.corePos.y) < 140) return true;
    for (const b of BRIDGES) {
      if (Math.hypot(x - b.x, y - b.y) < 135) return true;
    }
    for (const o of obstacles) {
      const ox = o.w ? o.x : o.x;
      const oy = o.h ? o.y : o.y;
      const or = o.r || Math.max(o.w, o.h) * 0.65;
      if (Math.hypot(x - ox, y - oy) < or + minDist) return true;
    }
    return false;
  }

  // Trees in green/safe areas, dead trees & barrels in radiation/city/lab areas
  for (let i = 0; i < 150; i++) {
    const x = 280 + rand() * 1440;
    const y = 230 + rand() * 1950;
    if (!isLand(x, y)) continue;
    if (isNearWater(x, y, 36)) continue;
    if (tooCloseToObstacle(x, y, 52)) continue;

    const zone = getZoneAt(x, y);
    if (zone === ZONES.ruinedCity.name || zone === ZONES.nuclearLab.name) {
      if (rand() < 0.45) {
        obstacles.push({ x, y, r: 16, type: 'barrel' });
      }
    } else if (zone === ZONES.radZone.name) {
      obstacles.push({ x, y, r: 20, type: rand() < 0.6 ? 'deadTree' : 'barrel' });
    } else {
      obstacles.push({ x, y, r: 22, type: rand() < 0.78 ? 'tree' : 'rock' });
    }
  }

  // Ground details (grass tufts, cracks, toxic puddles)
  for (let i = 0; i < 180; i++) {
    const x = 280 + rand() * 1440;
    const y = 230 + rand() * 1950;
    if (!isLand(x, y)) continue;
    const zone = getZoneAt(x, y);
    if (zone === ZONES.radZone.name || zone === ZONES.nuclearLab.name || zone === ZONES.ruinedCity.name) {
      decor.push({ x, y, r: 12 + rand() * 18, type: 'puddle' });
    } else {
      decor.push({ x, y, r: 5 + rand() * 6, type: 'grass' });
    }
  }

  return { obstacles, decor };
}
