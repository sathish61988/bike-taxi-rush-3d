// Arcade Bike Physics, 3D Lean Tilt, Pillion Passenger & Chase Camera
import { WORLD_LIMIT } from './city.js';

export const BIKE_CATALOG = [
  {
    id: 'commuter',
    name: 'City Commuter',
    price: 0,
    color: 0xfacc15,
    accent: 0x1e293b,
    topSpeed: 34,
    accel: 28,
    handling: 1.0,
    fareMult: 1.0,
    desc: 'Agile yellow taxi bike built for tight alleys.',
  },
  {
    id: 'sport',
    name: 'Street Sport 600',
    price: 350,
    color: 0xef4444,
    accent: 0xf8fafc,
    topSpeed: 42,
    accel: 36,
    handling: 1.18,
    fareMult: 1.25,
    desc: 'Twin-cylinder streetfighter with +25% fare tips.',
  },
  {
    id: 'neon',
    name: 'Neon Superbike',
    price: 950,
    color: 0x06b6d4,
    accent: 0x0f172a,
    topSpeed: 52,
    accel: 46,
    handling: 1.35,
    fareMult: 1.6,
    desc: 'Hyper-electric superbike with +60% VIP fares.',
  },
];

export class PlayerBike {
  constructor(scene) {
    this.scene = scene;
    this.spec = BIKE_CATALOG[0];

    this.x = -41;
    this.z = 20;
    this.heading = 0; // 0 = +Z, Math.PI = -Z
    this.speed = 0;
    this.lean = 0;
    this.wheelAngle = 0;

    this.nitro = 100;
    this.isBoosting = false;
    this.isBraking = false;
    this.hasPassenger = false;
    this.passengerHopTimer = 0;

    this.cameraMode = 0; // 0: Dynamic Chase, 1: Wide Action
    this.camPos = new THREE.Vector3(this.x, 6, this.z - 12);
    this.camLook = new THREE.Vector3(this.x, 1.5, this.z);
    this.shakeTime = 0;
    this.shakeIntensity = 0;

    this.root = new THREE.Group();
    this.leanGroup = new THREE.Group();
    this.root.add(this.leanGroup);

    this._buildContactShadow();
    this._buildMesh();
    this._buildParticles();
    this.scene.add(this.root);
  }

  _buildContactShadow() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.65)');
    grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.25)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(c);
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 2.7),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.035;
    this.root.add(shadowPlane);
  }

  _buildMesh() {
    this.bodyMat = new THREE.MeshLambertMaterial({ color: this.spec.color });
    this.accentMat = new THREE.MeshLambertMaterial({ color: this.spec.accent });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
    const chromeMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.22, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.24, 8);
    rimGeo.rotateZ(Math.PI / 2);

    this.frontWheel = new THREE.Group();
    this.frontWheel.add(new THREE.Mesh(wheelGeo, darkMat));
    this.frontWheel.add(new THREE.Mesh(rimGeo, chromeMat));
    this.frontWheel.position.set(0, 0.42, 0.85);
    this.leanGroup.add(this.frontWheel);

    this.rearWheel = this.frontWheel.clone();
    this.rearWheel.position.set(0, 0.42, -0.82);
    this.leanGroup.add(this.rearWheel);

    // Chassis & Tank
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 1.55), this.accentMat);
    frame.position.set(0, 0.68, 0);
    frame.castShadow = true;
    this.leanGroup.add(frame);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.72), this.bodyMat);
    tank.position.set(0, 0.96, 0.24);
    tank.castShadow = true;
    this.leanGroup.add(tank);

    // Taxi Sign on front fairing
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), this.bodyMat);
    fairing.position.set(0, 1.02, 0.72);
    fairing.rotation.x = -0.3;
    this.leanGroup.add(fairing);

    // Handlebars
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 0.08), chromeMat);
    bar.position.set(0, 1.2, 0.62);
    this.leanGroup.add(bar);

    // Headlight & Ground Beam
    const headBulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.16, 0.1),
      new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
    );
    headBulb.position.set(0, 1.04, 0.94);
    this.leanGroup.add(headBulb);

    const beamGeo = new THREE.ConeGeometry(1.8, 7.5, 12, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 0.65, 4.7);
    this.leanGroup.add(beam);

    // Taillight
    this.tailMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), this.tailMat);
    tail.position.set(0, 0.88, -1.04);
    this.leanGroup.add(tail);

    // Exhaust
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.7, 8), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.26, 0.48, -0.78);
    this.leanGroup.add(exhaust);

    // Nitro Flame Cone + Speed Streaks
    const flameGeo = new THREE.ConeGeometry(0.16, 0.95, 8);
    flameGeo.rotateX(-Math.PI / 2);
    this.flameMesh = new THREE.Mesh(
      flameGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 })
    );
    this.flameMesh.position.set(0.26, 0.48, -1.55);
    this.flameMesh.visible = false;
    this.leanGroup.add(this.flameMesh);

    this.speedLines = new THREE.Group();
    const streakMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.45 });
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 2.2), streakMat);
      s.position.set((i % 2 === 0 ? -1 : 1) * (0.9 + (i % 3) * 0.45), 0.7 + (i % 3) * 0.35, -0.5 - (i % 2) * 0.8);
      this.speedLines.add(s);
    }
    this.speedLines.visible = false;
    this.leanGroup.add(this.speedLines);

    // Driver (helmeted)
    const driver = new THREE.Group();
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.56, 0.3),
      new THREE.MeshLambertMaterial({ color: 0x1e293b })
    );
    torso.position.set(0, 1.28, -0.05);
    torso.rotation.x = 0.22;
    driver.add(torso);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 10, 10),
      new THREE.MeshLambertMaterial({ color: 0xfacc15 })
    );
    helmet.position.set(0, 1.68, 0.06);
    driver.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.1, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    visor.position.set(0, 1.68, 0.2);
    driver.add(visor);
    this.leanGroup.add(driver);

    // Pillion Passenger (hidden until pickup)
    this.pillionGroup = new THREE.Group();
    const pTorso = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.54, 0.28),
      new THREE.MeshLambertMaterial({ color: 0x3b82f6 })
    );
    pTorso.position.set(0, 1.32, -0.54);
    pTorso.rotation.x = 0.12;
    this.pillionGroup.add(pTorso);

    const pHelmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 10, 10),
      new THREE.MeshLambertMaterial({ color: 0xf43f5e })
    );
    pHelmet.position.set(0, 1.72, -0.5);
    this.pillionGroup.add(pHelmet);

    this.pillionGroup.visible = false;
    this.leanGroup.add(this.pillionGroup);
  }

  _buildParticles() {
    this.particles = [];
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x38bdf8 : 0xfacc15,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, mat, life: 0, vx: 0, vy: 0, vz: 0 });
    }
    this.particleCursor = 0;
  }

  setSpec(spec) {
    this.spec = spec;
    this.bodyMat.color.setHex(spec.color);
    this.accentMat.color.setHex(spec.accent);
  }

  setPassenger(active) {
    this.hasPassenger = active;
    this.pillionGroup.visible = active;
    if (active) {
      this.passengerHopTimer = 0.35;
    }
  }

  triggerShake(intensity = 0.25, duration = 0.22) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  toggleCamera() {
    this.cameraMode = (this.cameraMode + 1) % 2;
    return this.cameraMode;
  }

  reset(x = -41, z = 20, heading = 0) {
    this.x = x;
    this.z = z;
    this.heading = heading;
    this.speed = 0;
    this.lean = 0;
    this.nitro = 100;
    this.setPassenger(false);
    this.root.position.set(this.x, 0, this.z);
    this.root.rotation.y = this.heading;
  }

  update(dt, input, colliders, traffic, onCollision) {
    const accelInput = (input.up ? 1 : 0) - (input.down ? 1 : 0);
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const handbrake = Boolean(input.handbrake);
    const wantsBoost = Boolean(input.boost) && this.nitro > 4 && accelInput >= 0;

    this.isBoosting = wantsBoost && this.speed > 4;
    if (this.isBoosting) {
      this.nitro = Math.max(0, this.nitro - 28 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 8 * dt);
    }

    const boostMult = this.isBoosting ? 1.38 : 1.0;
    const maxFwd = this.spec.topSpeed * boostMult;
    const maxRev = -12;

    if (handbrake) {
      this.speed *= Math.max(0, 1 - 5.5 * dt);
      this.isBraking = Math.abs(this.speed) > 3;
    } else if (accelInput > 0) {
      this.speed += this.spec.accel * boostMult * dt;
      this.isBraking = false;
    } else if (accelInput < 0) {
      if (this.speed > 2) {
        this.speed -= 48 * dt;
        this.isBraking = true;
      } else {
        this.speed -= 18 * dt;
        this.isBraking = false;
      }
    } else {
      // Natural rolling drag
      this.speed *= Math.max(0, 1 - 1.6 * dt);
      this.isBraking = false;
    }

    this.speed = Math.max(maxRev, Math.min(maxFwd, this.speed));
    this.tailMat.color.setHex(this.isBraking ? 0xff2222 : 0x7f1d1d);

    // Speed-sensitive steering
    const absSpeed = Math.abs(this.speed);
    const steerFactor = Math.min(1, absSpeed / 7) * (handbrake ? 1.35 : 1.0);
    const dirSign = this.speed >= -0.5 ? 1 : -1;
    const turnRate = 2.45 * this.spec.handling;
    this.heading += steerInput * turnRate * steerFactor * dirSign * dt;

    // 3D lean tilt
    const targetLean = -steerInput * Math.min(1, absSpeed / 22) * 0.46;
    this.lean += (targetLean - this.lean) * Math.min(1, dt * 10);
    this.leanGroup.rotation.z = this.lean;

    // Move
    const sinH = Math.sin(this.heading);
    const cosH = Math.cos(this.heading);
    this.x += sinH * this.speed * dt;
    this.z += cosH * this.speed * dt;

    // World bounds
    this.x = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, this.x));
    this.z = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, this.z));

    // Building & Bollard AABB collisions (bike radius = 0.72)
    const bikeR = 0.72;
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      const closestX = Math.max(b.minX, Math.min(this.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(this.z, b.maxZ));
      const dx = this.x - closestX;
      const dz = this.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < bikeR * bikeR) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = bikeR - dist;
        this.x += (dx / dist) * push;
        this.z += (dz / dist) * push;
        if (Math.abs(this.speed) > 10) {
          this.triggerShake(0.2, 0.16);
          if (onCollision) onCollision('wall');
        }
        this.speed *= 0.45;
      }
    }

    // AI Traffic collisions
    for (let i = 0; i < traffic.length; i++) {
      const v = traffic[i];
      const dx = this.x - v.x;
      const dz = this.z - v.z;
      const minDist = v.halfW + 0.75;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.01;
        const push = minDist - dist;
        this.x += (dx / dist) * push;
        this.z += (dz / dist) * push;
        if (Math.abs(this.speed) > 8) {
          this.triggerShake(0.35, 0.25);
          if (onCollision) onCollision('traffic');
        }
        this.speed *= -0.25;
      }
    }

    // Update transforms & wheels
    this.root.position.set(this.x, 0, this.z);
    this.root.rotation.y = this.heading;

    this.wheelAngle += this.speed * dt * 2.4;
    this.frontWheel.rotation.x = this.wheelAngle;
    this.rearWheel.rotation.x = this.wheelAngle;

    if (this.passengerHopTimer > 0) {
      this.passengerHopTimer = Math.max(0, this.passengerHopTimer - dt);
      const hop = Math.sin((this.passengerHopTimer / 0.35) * Math.PI) * 0.45;
      this.pillionGroup.position.y = hop;
    } else {
      this.pillionGroup.position.y = 0;
    }

    this._updateParticles(dt, sinH, cosH);
  }

  _updateParticles(dt, sinH, cosH) {
    this.flameMesh.visible = this.isBoosting;
    this.speedLines.visible = this.isBoosting;
    if (this.isBoosting) {
      const flicker = 0.85 + Math.random() * 0.45;
      this.flameMesh.scale.set(1, 1, flicker);
      this.speedLines.children.forEach((s, idx) => {
        s.position.z = -0.5 - ((performance.now() * 0.015 + idx * 0.6) % 2.4);
      });

      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      p.life = 0.32;
      p.mesh.visible = true;
      p.mesh.position.set(
        this.x - sinH * 1.15 + (Math.random() - 0.5) * 0.2,
        0.52 + Math.random() * 0.15,
        this.z - cosH * 1.15 + (Math.random() - 0.5) * 0.2
      );
      p.vx = -sinH * 6 + (Math.random() - 0.5) * 2;
      p.vy = 1.2 + Math.random() * 1.5;
      p.vz = -cosH * 6 + (Math.random() - 0.5) * 2;
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life > 0) {
        p.life -= dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const ratio = Math.max(0, p.life / 0.32);
        p.mat.opacity = ratio * 0.85;
        p.mesh.scale.setScalar(0.6 + (1 - ratio) * 1.2);
        if (p.life <= 0) {
          p.mesh.visible = false;
        }
      }
    }
  }

  updateCamera(camera, dt) {
    const dist = this.cameraMode === 0 ? 9.5 : 14.5;
    const height = this.cameraMode === 0 ? 4.8 : 7.8;
    const sinH = Math.sin(this.heading);
    const cosH = Math.cos(this.heading);

    const targetPos = new THREE.Vector3(
      this.x - sinH * dist,
      height,
      this.z - cosH * dist
    );
    const targetLook = new THREE.Vector3(
      this.x + sinH * 5.5,
      1.6,
      this.z + cosH * 5.5
    );

    const smooth = Math.min(1, dt * 8.5);
    this.camPos.lerp(targetPos, smooth);
    this.camLook.lerp(targetLook, Math.min(1, dt * 11));

    camera.position.copy(this.camPos);

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
    } else {
      this.shakeIntensity = 0;
    }

    camera.lookAt(this.camLook);
  }
}
