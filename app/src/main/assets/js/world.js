import * as THREE from 'three';
import { ISLAND_RADIUS, RING_ROAD_RADIUS, PLACES } from './config.js';

/**
 * Deterministic height function for the entire starter island.
 * Keeps the coastal ring road & main town plateau flat and smooth for 60 FPS driving,
 * with a scenic central mountain hill and gentle sandy beaches!
 */
export function getTerrainHeight(x, z) {
  const r = Math.hypot(x, z);
  if (r > ISLAND_RADIUS) {
    return -2.5 - Math.min(8, (r - ISLAND_RADIUS) * 0.06);
  }
  // Smooth coastal plateau at y = 2.0 around the ring road (r between 130 and 315)
  const distToRing = Math.abs(r - RING_ROAD_RADIUS);
  let h = 2.0;

  // Beach slope outside 310m
  if (r > 310) {
    const t = (r - 310) / (ISLAND_RADIUS - 310);
    h = 2.0 * (1 - t * t) - 1.2 * t;
  }

  // Central scenic hill inside r < 140m (keep crossroad corridors smooth)
  const onCrossRoad = Math.abs(x) < 16 || Math.abs(z) < 16;
  if (r < 140 && !onCrossRoad) {
    const hill = Math.cos((r / 140) * (Math.PI / 2));
    const roadBlend = Math.min(1, Math.min(Math.abs(x) - 14, Math.abs(z) - 14) / 22);
    const blend = Math.max(0, Math.min(1, roadBlend));
    h += hill * hill * 16.0 * blend;
  }

  // Subtle natural variation far from roads
  if (distToRing > 22 && !onCrossRoad && r < 310) {
    h += Math.sin(x * 0.03) * Math.cos(z * 0.03) * 0.7;
  }

  return h;
}

export function buildIslandWorld(scene) {
  const colliders = []; // { x, z, hw, hd } AABB building colliders
  const streetLights = [];
  const roadWaypoints = [];
  const cashStashes = [];

  // 1. TERRAIN MESH
  const terrainSize = 960;
  const segs = 110;
  const geo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const vy = getTerrainHeight(vx, vz);
    pos.setY(i, vy);

    const r = Math.hypot(vx, vz);
    if (vy < 0.2) {
      colors.push(0.08, 0.25, 0.36); // Seabed
    } else if (r > 305 || vy < 1.35) {
      colors.push(0.92, 0.84, 0.64); // Warm tropical beach sand
    } else if (vy > 11.5) {
      colors.push(0.45, 0.48, 0.44); // Rocky hilltop
    } else {
      const v = 0.44 + Math.sin(vx * 0.05) * 0.05;
      colors.push(0.2, v, 0.2); // Lush tropical grass
    }
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrain = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. TROPICAL OCEAN PLANE
  const oceanGeo = new THREE.PlaneGeometry(2400, 2400);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0e7490,
    roughness: 0.16,
    metalness: 0.65,
    transparent: true,
    opacity: 0.88
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = 0.45;
  scene.add(ocean);

  // 3. COASTAL RING HIGHWAY + CROSS ISLAND AVENUES
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.72, metalness: 0.08 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });

  const ringCount = 96;
  for (let i = 0; i < ringCount; i++) {
    const a1 = (i / ringCount) * Math.PI * 2;
    const a2 = ((i + 1) / ringCount) * Math.PI * 2;
    const p1 = new THREE.Vector3(Math.sin(a1) * RING_ROAD_RADIUS, 2.08, Math.cos(a1) * RING_ROAD_RADIUS);
    const p2 = new THREE.Vector3(Math.sin(a2) * RING_ROAD_RADIUS, 2.08, Math.cos(a2) * RING_ROAD_RADIUS);
    roadWaypoints.push(p1.clone());

    const segLen = p1.distanceTo(p2) + 0.8;
    const mid = p1.clone().add(p2).multiplyScalar(0.5);

    const roadSeg = new THREE.Mesh(new THREE.BoxGeometry(14, 0.16, segLen), roadMat);
    roadSeg.position.copy(mid);
    roadSeg.lookAt(p2);
    roadSeg.receiveShadow = true;
    scene.add(roadSeg);

    if (i % 2 === 0) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, segLen * 0.55), lineMat);
      dash.position.copy(mid);
      dash.lookAt(p2);
      scene.add(dash);
    }

    // Streetlight every 6 segments
    if (i % 6 === 0) {
      const lx = Math.sin(a1) * (RING_ROAD_RADIUS - 8.5);
      const lz = Math.cos(a1) * (RING_ROAD_RADIUS - 8.5);
      streetLights.push(addStreetLamp(scene, lx, lz, 2.0));
    }
  }

  // East-West & North-South Town Avenues
  const aveNS = new THREE.Mesh(new THREE.BoxGeometry(12, 0.16, RING_ROAD_RADIUS * 2), roadMat);
  aveNS.position.set(0, 2.09, 0);
  aveNS.receiveShadow = true;
  scene.add(aveNS);

  const aveEW = new THREE.Mesh(new THREE.BoxGeometry(RING_ROAD_RADIUS * 2, 0.16, 12), roadMat);
  aveEW.position.set(0, 2.09, 0);
  aveEW.receiveShadow = true;
  scene.add(aveEW);

  // Sidewalk plazas around Town & Shops
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(46, 0.12, 46), sidewalkMat);
  plaza.position.set(0, 2.04, 0);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // 4. SIGNATURE LANDMARKS (Lucia's House, Boutique, Verona Car Dealership, Harbor, Lighthouse)
  function addBuilding(x, z, w, h, d, bodyColor, accentColor, labelNeon = null) {
    const gy = getTerrainHeight(x, z);
    const bGroup = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.65 })
    );
    body.position.y = h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.8, 0.6, d + 0.8),
      new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.7 })
    );
    roof.position.y = h + 0.3;
    bGroup.add(roof);

    // Glowing windows strip
    const winMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      roughness: 0.2
    });
    const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.76, h * 0.32, d + 0.14), winMat);
    win.position.y = h * 0.55;
    bGroup.add(win);

    if (labelNeon) {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.7, 1.2, 0.3),
        new THREE.MeshBasicMaterial({ color: labelNeon })
      );
      sign.position.set(0, h - 0.8, d * 0.5 + 0.2);
      bGroup.add(sign);
    }

    bGroup.position.set(x, gy, z);
    scene.add(bGroup);
    colliders.push({ x, z, hw: w * 0.5 + 0.7, hd: d * 0.5 + 0.7 });
  }

  // Lucia's Villa / Safehouse (Home)
  addBuilding(PLACES.home.x, PLACES.home.z - 12, 16, 7.5, 12, 0xf8fafc, 0xec4899, 0x00e5ff);
  addMarkerRing(scene, PLACES.home.x, PLACES.home.z, 0x10b981);

  // Lucia's Clothing Boutique
  addBuilding(PLACES.boutique.x + 12, PLACES.boutique.z, 15, 7, 14, 0xfdf2f8, 0xdb2777, 0xff56a5);
  addMarkerRing(scene, PLACES.boutique.x, PLACES.boutique.z, 0xec4899);

  // Verona Car Dealership Showroom
  addBuilding(PLACES.dealer.x - 14, PLACES.dealer.z, 22, 8.5, 16, 0x1e293b, 0x38bdf8, 0x38bdf8);
  addMarkerRing(scene, PLACES.dealer.x, PLACES.dealer.z, 0x38bdf8);

  // Harbor Pier & Warehouse
  addBuilding(PLACES.harbor.x + 18, PLACES.harbor.z, 18, 8, 12, 0x475569, 0xf59e0b, 0xfbbf24);
  const pier = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.8, 12),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
  );
  pier.position.set(PLACES.harbor.x + 42, 1.4, PLACES.harbor.z);
  scene.add(pier);

  // Industrial Warehouse (Heist target)
  addBuilding(PLACES.industrial.x - 15, PLACES.industrial.z, 20, 9, 14, 0x334155, 0xef4444, 0xf97316);

  // Iconic Island Lighthouse
  const lhX = PLACES.lighthouse.x;
  const lhZ = PLACES.lighthouse.z + 22;
  const lhTower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 4.2, 24, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
  );
  lhTower.position.set(lhX, 13.5, lhZ);
  lhTower.castShadow = true;
  scene.add(lhTower);
  const lhBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(2.3, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  lhBeacon.position.set(lhX, 26.5, lhZ);
  scene.add(lhBeacon);
  colliders.push({ x: lhX, z: lhZ, hw: 4.5, hd: 4.5 });

  // Town Buildings (Vice-pastel colorful city blocks)
  const viceColors = [0xfef3c7, 0xe0f2fe, 0xfce7f3, 0xd1fae5, 0xe2e8f0, 0xede9fe];
  const roofColors = [0x0ea5e9, 0xec4899, 0xf59e0b, 0x10b981, 0x6366f1];
  const townCoords = [
    [135, -180], [160, -165], [115, -145], [165, -85], [195, -55],
    [140, 65], [175, 95], [135, 135], [-120, -185], [-135, -110],
    [-190, -75], [-155, 65], [-185, 95], [-130, 155], [75, 170],
    [-70, 175], [55, -145], [-65, -155]
  ];
  townCoords.forEach(([bx, bz], i) => {
    const w = 12 + (i % 3) * 4;
    const d = 11 + ((i + 1) % 3) * 4;
    const h = 8 + (i % 5) * 4.5;
    addBuilding(bx, bz, w, h, d, viceColors[i % viceColors.length], roofColors[i % roofColors.length]);
  });

  // 5. TROPICAL PALM TREES (Instanced-friendly simple groups)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5335, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 7.5, 6);
  const frondGeo = new THREE.ConeGeometry(2.6, 1.4, 5);

  for (let i = 0; i < 110; i++) {
    const a = (i / 110) * Math.PI * 2 + (i % 3) * 0.04;
    const dist = i % 2 === 0 ? (RING_ROAD_RADIUS + 18 + (i % 5) * 9) : (RING_ROAD_RADIUS - 24 - (i % 4) * 14);
    const tx = Math.sin(a) * dist;
    const tz = Math.cos(a) * dist;
    if (Math.abs(tx) < 15 || Math.abs(tz) < 15) continue;
    const ty = getTerrainHeight(tx, tz);
    if (ty < 0.9) continue;

    const palm = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 3.7;
    trunk.rotation.z = 0.08 * ((i % 2 === 0) ? 1 : -1);
    palm.add(trunk);

    const crown = new THREE.Mesh(frondGeo, leafMat);
    crown.position.set(0.3 * ((i % 2 === 0) ? 1 : -1), 7.6, 0);
    crown.rotation.x = Math.PI;
    palm.add(crown);

    const crownTop = new THREE.Mesh(frondGeo, leafMat);
    crownTop.scale.set(0.75, 0.9, 0.75);
    crownTop.position.set(0.3 * ((i % 2 === 0) ? 1 : -1), 8.2, 0);
    palm.add(crownTop);

    palm.position.set(tx, ty, tz);
    scene.add(palm);
  }

  // 6. HIDDEN CASH STASHES AROUND THE ISLAND (+$500 each!)
  const stashPoints = [
    [295, -45], [-290, 45], [0, 290], [120, 120],
    [-110, -110], [220, -195], [-210, 195], [10, 18]
  ];
  const stashGeo = new THREE.OctahedronGeometry(0.85, 0);
  const stashMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 0.9
  });
  stashPoints.forEach(([sx, sz], idx) => {
    const m = new THREE.Mesh(stashGeo, stashMat);
    m.position.set(sx, getTerrainHeight(sx, sz) + 1.4, sz);
    scene.add(m);
    cashStashes.push({ id: `cash_${idx}`, x: sx, z: sz, mesh: m, collected: false });
  });

  return { ocean, colliders, streetLights, roadWaypoints, cashStashes, lhBeacon };
}

function addStreetLamp(scene, x, z, y) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.14, 6.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 })
  );
  pole.position.y = 3.1;
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), bulbMat);
  bulb.position.y = 6.3;
  g.add(pole, bulb);
  g.position.set(x, y, z);
  scene.add(g);
  return bulb;
}

function addMarkerRing(scene, x, z, hexColor) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.4, 28),
    new THREE.MeshBasicMaterial({ color: hexColor, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, getTerrainHeight(x, z) + 0.16, z);
  scene.add(ring);
}
