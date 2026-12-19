import * as THREE from 'three';
import { createCarMesh, createCharacterMesh, animateCharacter } from './models.js';
import { getTerrainHeight } from './world.js';
import { CARS_CATALOG, RING_ROAD_RADIUS } from './config.js';

export class WorldPopulation {
  constructor(scene, roadWaypoints) {
    this.scene = scene;
    this.roadWaypoints = roadWaypoints;
    this.traffic = [];
    this.pedestrians = [];
    this.policeCar = null;
  }

  rebuild(densityLevel) {
    // Clear existing
    this.traffic.forEach(t => this.scene.remove(t.mesh));
    this.pedestrians.forEach(p => this.scene.remove(p.mesh));
    this.traffic = [];
    this.pedestrians = [];

    const carCount = densityLevel === 'low' ? 6 : (densityLevel === 'high' ? 18 : 11);
    const pedCount = densityLevel === 'low' ? 10 : (densityLevel === 'high' ? 32 : 20);

    const npcColors = ['#e11d48', '#2563eb', '#f59e0b', '#10b981', '#8b5cf6', '#f8fafc', '#475569'];

    // Spawn AI Traffic on Ring Road (outer & inner lanes)
    for (let i = 0; i < carCount; i++) {
      const spec = CARS_CATALOG[i % CARS_CATALOG.length];
      const mesh = createCarMesh(spec, npcColors[i % npcColors.length], false);
      const wpIdx = Math.floor((i / carCount) * this.roadWaypoints.length);
      const laneSign = i % 2 === 0 ? 1 : -1;
      const laneOffset = laneSign * 3.4;

      const wp = this.roadWaypoints[wpIdx];
      const dirRadial = new THREE.Vector3(wp.x, 0, wp.z).normalize();
      mesh.position.set(wp.x + dirRadial.x * laneOffset, wp.y, wp.z + dirRadial.z * laneOffset);
      this.scene.add(mesh);

      this.traffic.push({
        mesh,
        wpIdx,
        dir: laneSign,
        laneOffset,
        speed: 13 + (i % 4) * 2.5
      });
    }

    // Spawn AI Pedestrians walking around town sidewalks & coastal promenade
    const pedTops = [0x38bdf8, 0xf472b6, 0xfbbf24, 0x34d399, 0xa78bfa, 0xfb7185, 0xf8fafc];
    const pedPants = [0x1e293b, 0x1d4ed8, 0x3f3f46, 0x713f12];
    const hairColors = [0x1c1917, 0x451a03, 0x92400e, 0x111827];

    for (let i = 0; i < pedCount; i++) {
      const outfit = {
        topColor: pedTops[i % pedTops.length],
        bottomColor: pedPants[i % pedPants.length],
        shoeColor: 0xe2e8f0,
        hairColor: hairColors[i % hairColors.length]
      };
      const mesh = createCharacterMesh(outfit);
      const angle = (i / pedCount) * Math.PI * 2;
      const walkRadius = i % 2 === 0 ? (RING_ROAD_RADIUS - 10.5) : (RING_ROAD_RADIUS + 10.5);
      const px = Math.sin(angle) * walkRadius;
      const pz = Math.cos(angle) * walkRadius;
      mesh.position.set(px, getTerrainHeight(px, pz), pz);
      this.scene.add(mesh);

      this.pedestrians.push({
        mesh,
        angle,
        radius: walkRadius,
        dir: i % 2 === 0 ? 1 : -1,
        speed: 1.9 + (i % 3) * 0.45,
        phase: i * 1.3
      });
    }
  }

  ensurePolice(active, playerPos) {
    if (active && !this.policeCar) {
      const mesh = createCarMesh(CARS_CATALOG[3], '#ffffff', true);
      const angle = Math.atan2(playerPos.x, playerPos.z) + 0.35;
      const sx = Math.sin(angle) * RING_ROAD_RADIUS;
      const sz = Math.cos(angle) * RING_ROAD_RADIUS;
      mesh.position.set(sx, getTerrainHeight(sx, sz) + 0.08, sz);
      this.scene.add(mesh);
      this.policeCar = { mesh, speed: 24 };
    } else if (!active && this.policeCar) {
      this.scene.remove(this.policeCar.mesh);
      this.policeCar = null;
    }
  }

  update(dt, elapsed, playerPos, wantedLevel, isNight) {
    const n = this.roadWaypoints.length;

    // Update AI Traffic
    for (const car of this.traffic) {
      const targetIdx = (car.wpIdx + car.dir + n) % n;
      const wp = this.roadWaypoints[targetIdx];
      const rad = new THREE.Vector3(wp.x, 0, wp.z).normalize();
      const tx = wp.x + rad.x * car.laneOffset;
      const tz = wp.z + rad.z * car.laneOffset;

      const dx = tx - car.mesh.position.x;
      const dz = tz - car.mesh.position.z;
      const dist = Math.hypot(dx, dz);

      // Slow down if very close to player
      const pDist = Math.hypot(playerPos.x - car.mesh.position.x, playerPos.z - car.mesh.position.z);
      const curSpeed = pDist < 10 ? 0 : (pDist < 18 ? car.speed * 0.4 : car.speed);

      if (dist < 4.5) {
        car.wpIdx = targetIdx;
      } else if (curSpeed > 0.1) {
        car.mesh.position.x += (dx / dist) * curSpeed * dt;
        car.mesh.position.z += (dz / dist) * curSpeed * dt;
        car.mesh.position.y = getTerrainHeight(car.mesh.position.x, car.mesh.position.z) + 0.06;
        car.mesh.rotation.y = Math.atan2(dx, dz);
        car.mesh.userData.wheels.forEach(w => { w.rotation.x += curSpeed * dt * 0.9; });
      }
      if (car.mesh.userData.beamMat) {
        car.mesh.userData.beamMat.opacity = isNight ? 0.16 : 0;
      }
    }

    // Update Pedestrians
    for (const ped of this.pedestrians) {
      const angStep = (ped.speed / ped.radius) * dt * ped.dir;
      ped.angle += angStep;
      const nx = Math.sin(ped.angle) * ped.radius;
      const nz = Math.cos(ped.angle) * ped.radius;
      const dx = nx - ped.mesh.position.x;
      const dz = nz - ped.mesh.position.z;
      ped.mesh.position.set(nx, getTerrainHeight(nx, nz), nz);
      ped.mesh.rotation.y = Math.atan2(dx, dz);
      animateCharacter(ped.mesh, elapsed + ped.phase, 0.75);
    }

    // Update Police Car Pursuit
    this.ensurePolice(wantedLevel > 0, playerPos);
    if (this.policeCar) {
      const pm = this.policeCar.mesh;
      const dx = playerPos.x - pm.position.x;
      const dz = playerPos.z - pm.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 8) {
        const chaseSpd = Math.min(34, 22 + wantedLevel * 3);
        pm.position.x += (dx / dist) * chaseSpd * dt;
        pm.position.z += (dz / dist) * chaseSpd * dt;
        pm.position.y = getTerrainHeight(pm.position.x, pm.position.z) + 0.06;
        pm.rotation.y = Math.atan2(dx, dz);
        pm.userData.wheels.forEach(w => { w.rotation.x += chaseSpd * dt; });
      }
      // Flash siren lights
      const flash = Math.floor(elapsed * 8) % 2 === 0;
      if (pm.userData.redLight) pm.userData.redLight.visible = flash;
      if (pm.userData.blueLight) pm.userData.blueLight.visible = !flash;
    }
  }
}
