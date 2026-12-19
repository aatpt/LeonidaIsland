import * as THREE from 'three';
import { MISSIONS, PLACES } from './config.js';
import { getTerrainHeight } from './world.js';

export class MissionManager {
  constructor(scene, callbacks) {
    this.scene = scene;
    this.cb = callbacks;
    this.active = null;
    this.stage = 0;
    this.timer = 0;
    this.currentTarget = null;

    // 3D Glowing Yellow Waypoint Pillar
    const beaconGeo = new THREE.CylinderGeometry(2.6, 2.6, 38, 16, 1, true);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.beacon = new THREE.Mesh(beaconGeo, beaconMat);
    this.beacon.visible = false;
    scene.add(this.beacon);

    const ringGeo = new THREE.RingGeometry(2.8, 4.0, 28);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(ringGeo, ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    scene.add(this.ring);
  }

  startMission(missionId) {
    const def = MISSIONS.find(m => m.id === missionId);
    if (!def) return;
    this.active = def;
    this.stage = 0;
    this.timer = def.timeLimit || 0;

    if (def.type === 'goto' || def.type === 'timed_goto') {
      this.setTarget(def.target.x, def.target.z);
    } else if (def.type === 'race') {
      const cp = def.checkpoints[0];
      this.setTarget(cp.x, cp.z);
    } else if (def.type === 'heist') {
      this.setTarget(def.pickup.x, def.pickup.z);
    } else if (def.type === 'repeatable_delivery') {
      const keys = ['harbor', 'industrial', 'lighthouse', 'boutique', 'dealer'];
      const pick = PLACES[keys[Math.floor(Math.random() * keys.length)]];
      this.setTarget(pick.x, pick.z);
      this.timer = 85;
    }

    this.cb.onToast(`بدأت المهمة: ${def.title}`);
  }

  setTarget(x, z) {
    this.currentTarget = { x, z };
    const y = getTerrainHeight(x, z);
    this.beacon.position.set(x, y + 19, z);
    this.beacon.visible = true;
    this.ring.position.set(x, y + 0.25, z);
    this.ring.visible = true;
  }

  clearTarget() {
    this.currentTarget = null;
    this.beacon.visible = false;
    this.ring.visible = false;
  }

  update(dt, elapsed, playerPos) {
    if (!this.active || !this.currentTarget) {
      return {
        tag: 'استكشاف حر • جزيرة ليونيدا',
        text: 'افتح الهاتف 📱 لاختيار مهمة أو اجمع حقائب المال الخضراء',
        meta: 'أوفلاين 100%'
      };
    }

    // Pulse beacon
    this.beacon.rotation.y = elapsed * 1.5;
    const s = 1 + Math.sin(elapsed * 5) * 0.08;
    this.ring.scale.set(s, s, 1);

    // Timer check
    if (this.timer > 0) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.cb.onToast('انتهى الوقت! حاول مرة أخرى من الهاتف 📱');
        this.cb.onSound(false);
        this.active = null;
        this.clearTarget();
        return { tag: 'انتهى الوقت', text: 'اختر مهمة جديدة من الهاتف', meta: '' };
      }
    }

    const dist = Math.hypot(playerPos.x - this.currentTarget.x, playerPos.z - this.currentTarget.z);
    if (dist < 11) {
      this.handleReached();
    }

    if (!this.active) {
      return { tag: 'تم إنجاز المهمة!', text: 'افتح الهاتف 📱 للمهمة التالية', meta: '' };
    }

    let extra = `المسافة: ${Math.round(dist)} م`;
    if (this.timer > 0) extra += ` • الوقت: ${Math.ceil(this.timer)} ث`;
    if (this.active.type === 'race') {
      extra = `نقطة ${this.stage + 1}/${this.active.checkpoints.length} • ` + extra;
    }

    let text = this.active.desc;
    if (this.active.type === 'heist' && this.stage === 1) {
      text = 'الشرطة تلاحقك! ارجع بسرعة لبيت لوسيا لتسليم الحقيبة!';
    }

    return {
      tag: this.active.title,
      text,
      meta: extra
    };
  }

  handleReached() {
    const m = this.active;
    if (!m) return;

    if (m.type === 'race') {
      this.stage++;
      if (this.stage < m.checkpoints.length) {
        const cp = m.checkpoints[this.stage];
        this.setTarget(cp.x, cp.z);
        this.cb.onSound(true);
        return;
      }
    } else if (m.type === 'heist' && this.stage === 0) {
      this.stage = 1;
      this.setTarget(m.dropoff.x, m.dropoff.z);
      this.cb.onWanted(2);
      this.cb.onSound(true);
      this.cb.onToast('تم سحب الحقيبة! اهرب للبيت الآن! 🚓');
      return;
    }

    // Complete Mission!
    const finished = m;
    this.active = null;
    this.clearTarget();
    this.cb.onWanted(0);
    this.cb.onComplete(finished);
  }
}
