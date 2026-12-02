// Sportbike Physics, Wheelies, Ramp Jumps, Expressive Rider/Passenger & Chase Camera
import { WORLD_LIMIT } from './city.js';

export const BIKE_CATALOG = [
  {
    id: 'commuter',
    name: 'City Commuter',
    price: 0,
    color: 0xfacc15,
    accent: 0x1e293b,
    topSpeed: 35,
    accel: 29,
    handling: 1.0,
    fareMult: 1.0,
    desc: 'Agile yellow taxi sport-commuter built for tight alleys.',
  },
  {
    id: 'sport',
    name: 'Street Sport 600',
    price: 350,
    color: 0xef4444,
    accent: 0xf8fafc,
    topSpeed: 43,
    accel: 37,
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
    topSpeed: 54,
    accel: 48,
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
    this.y = 0;
    this.z = 20;
    this.vy = 0;
    this.heading = 0;
    this.speed = 0;
    this.lean = 0;
    this.pitch = 0;
    this.wheelAngle = 0;

    this.isAirborne = false;
    this.airtime = 0;
    this.isWheelie = false;
    this.wheelieTime = 0;
    this.rampCooldown = 0;

    this.nitro = 100;
    this.isBoosting = false;
    this.isBraking = false;
    this.hasPassenger = false;
    this.passengerHopTimer = 0;

    this.cameraMode = 0;
    this.camPos = new THREE.Vector3(this.x, 6, this.z - 12);
    this.camLook = new THREE.Vector3(this.x, 1.5, this.z);
    this.shakeTime = 0;
    this.shakeIntensity = 0;

    this.root = new THREE.Group();
    this.leanGroup = new THREE.Group();
    this.pitchGroup = new THREE.Group();
    this.leanGroup.add(this.pitchGroup);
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
    grad.addColorStop(0, 'rgba(9, 13, 22, 0.72)');
    grad.addColorStop(0.6, 'rgba(9, 13, 22, 0.28)');
    grad.addColorStop(1, 'rgba(9, 13, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const tex = new THREE.CanvasTexture(c);
    this.shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 2.9),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    this.shadowPlane.rotation.x = -Math.PI / 2;
    this.shadowPlane.position.y = 0.04;
    this.root.add(this.shadowPlane);
  }

  _buildSpokedWheel(darkMat, chromeMat) {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.11, 8, 18),
      darkMat
    );
    tire.rotation.y = Math.PI / 2;
    wg.add(tire);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.22, 8),
      chromeMat
    );
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);

    // 4 spokes for clear spin feedback
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.54, 0.04), chromeMat);
      spoke.rotation.x = (i * Math.PI) / 4;
      wg.add(spoke);
    }
    return wg;
  }

  _buildMesh() {
    this.bodyMat = new THREE.MeshLambertMaterial({ color: this.spec.color });
    this.accentMat = new THREE.MeshLambertMaterial({ color: this.spec.accent });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const chromeMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const glassMat = new THREE.MeshPhongMaterial({ color: 0x0284c7, transparent: true, opacity: 0.72, shininess: 100 });

    // Pivot around rear wheel contact for authentic wheelies
    this.frontWheel = this._buildSpokedWheel(darkMat, chromeMat);
    this.frontWheel.position.set(0, 0.44, 0.92);
    this.pitchGroup.add(this.frontWheel);

    this.rearWheel = this._buildSpokedWheel(darkMat, chromeMat);
    this.rearWheel.position.set(0, 0.44, -0.82);
    this.pitchGroup.add(this.rearWheel);

    // Front Forks
    [-0.14, 0.14].forEach((fx) => {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 6), chromeMat);
      fork.position.set(fx, 0.82, 0.78);
      fork.rotation.x = 0.32;
      this.pitchGroup.add(fork);
    });

    // Sleek Sportbike Chassis & Side Fairings
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 1.55), this.accentMat);
    frame.position.set(0, 0.68, 0.02);
    frame.castShadow = true;
    this.pitchGroup.add(frame);

    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.85), this.bodyMat);
    fairing.position.set(0, 0.84, 0.35);
    fairing.castShadow = true;
    this.pitchGroup.add(fairing);

    // Sculpted Fuel Tank & Nose Cowl
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.62), this.bodyMat);
    tank.position.set(0, 1.04, 0.18);
    this.pitchGroup.add(tank);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.45), this.bodyMat);
    nose.position.set(0, 1.04, 0.74);
    nose.rotation.x = 0.28;
    this.pitchGroup.add(nose);

    const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.06), glassMat);
    windscreen.position.set(0, 1.24, 0.72);
    windscreen.rotation.x = -0.6;
    this.pitchGroup.add(windscreen);

    // Handlebars
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.06), chromeMat);
    bar.position.set(0, 1.18, 0.56);
    this.pitchGroup.add(bar);

    // Headlight & Ground Beam
    const headBulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.14, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
    );
    headBulb.position.set(0, 1.02, 0.96);
    this.pitchGroup.add(headBulb);

    const beamGeo = new THREE.ConeGeometry(1.9, 8.0, 12, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 0.65, 5.0);
    this.pitchGroup.add(beam);

    // Taillight
    this.tailMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.08), this.tailMat);
    tail.position.set(0, 0.92, -1.04);
    this.pitchGroup.add(tail);

    // Twin Exhausts & Twin Nitro Flames
    [-0.24, 0.24].forEach((ex) => {
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.75, 8), chromeMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(ex, 0.5, -0.82);
      this.pitchGroup.add(exhaust);
    });

    const flameGeo = new THREE.ConeGeometry(0.14, 0.95, 8);
    flameGeo.rotateX(-Math.PI / 2);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 });
    this.flameL = new THREE.Mesh(flameGeo, flameMat);
    this.flameL.position.set(-0.24, 0.5, -1.55);
    this.flameR = new THREE.Mesh(flameGeo, flameMat);
    this.flameR.position.set(0.24, 0.5, -1.55);
    this.flameL.visible = false;
    this.flameR.visible = false;
    this.pitchGroup.add(this.flameL, this.flameR);

    // Speed Streaks
    this.speedLines = new THREE.Group();
    const streakMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.48 });
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 2.3), streakMat);
      s.position.set((i % 2 === 0 ? -1 : 1) * (0.95 + (i % 3) * 0.42), 0.72 + (i % 3) * 0.35, -0.5 - (i % 2) * 0.8);
      this.speedLines.add(s);
    }
    this.speedLines.visible = false;
    this.pitchGroup.add(this.speedLines);

    // Expressive Driver
    this.driverGroup = new THREE.Group();
    this.driverGroup.position.set(0, 0.95, -0.1);
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.56, 0.28),
      new THREE.MeshLambertMaterial({ color: 0x1e293b })
    );
    torso.position.set(0, 0.32, 0.04);
    torso.rotation.x = 0.3;
    this.driverGroup.add(torso);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 10, 10),
      new THREE.MeshLambertMaterial({ color: 0xfacc15 })
    );
    helmet.position.set(0, 0.72, 0.16);
    this.driverGroup.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.1, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    visor.position.set(0, 0.72, 0.3);
    this.driverGroup.add(visor);
    this.pitchGroup.add(this.driverGroup);

    // Expressive Pillion Passenger
    this.pillionGroup = new THREE.Group();
    this.pillionGroup.position.set(0, 0.98, -0.56);
    const pTorso = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.54, 0.26),
      new THREE.MeshLambertMaterial({ color: 0x3b82f6 })
    );
    pTorso.position.set(0, 0.32, 0);
    pTorso.rotation.x = 0.15;
    this.pillionGroup.add(pTorso);

    const pHelmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 10, 10),
      new THREE.MeshLambertMaterial({ color: 0xf43f5e })
    );
    pHelmet.position.set(0, 0.72, 0.04);
    this.pillionGroup.add(pHelmet);

    this.pCheerArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.48, 0.14),
      new THREE.MeshLambertMaterial({ color: 0x3b82f6 })
    );
    this.pCheerArm.position.set(0.26, 0.45, 0.05);
    this.pillionGroup.add(this.pCheerArm);

    this.pillionGroup.visible = false;
    this.pitchGroup.add(this.pillionGroup);
  }

  _buildParticles() {
    this.particles = [];
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    for (let i = 0; i < 30; i++) {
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

  spawnSparks(count = 10, colorHex = 0xfacc15) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      p.life = 0.38;
      p.mat.color.setHex(colorHex);
      p.mesh.visible = true;
      p.mesh.position.set(this.x, this.y + 0.35, this.z);
      p.vx = (Math.random() - 0.5) * 9;
      p.vy = 2.5 + Math.random() * 4.5;
      p.vz = (Math.random() - 0.5) * 9;
    }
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
    this.y = 0;
    this.z = z;
    this.vy = 0;
    this.heading = heading;
    this.speed = 0;
    this.lean = 0;
    this.pitch = 0;
    this.isAirborne = false;
    this.airtime = 0;
    this.nitro = 100;
    this.setPassenger(false);
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.y = this.heading;
  }

  update(dt, input, city, callbacks = {}) {
    const accelInput = (input.up ? 1 : 0) - (input.down ? 1 : 0);
    const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const handbrake = Boolean(input.handbrake);
    const wantsBoost = Boolean(input.boost) && this.nitro > 4 && accelInput >= 0;

    if (this.rampCooldown > 0) this.rampCooldown = Math.max(0, this.rampCooldown - dt);

    this.isBoosting = wantsBoost && this.speed > 4;
    if (this.isBoosting) {
      this.nitro = Math.max(0, this.nitro - 26 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 8.5 * dt);
    }

    const boostMult = this.isBoosting ? 1.38 : 1.0;
    const maxFwd = this.spec.topSpeed * boostMult;
    const maxRev = -12;

    if (!this.isAirborne) {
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
        this.speed *= Math.max(0, 1 - 1.6 * dt);
        this.isBraking = false;
      }
    }

    this.speed = Math.max(maxRev, Math.min(maxFwd, this.speed));
    this.tailMat.color.setHex(this.isBraking ? 0xff2222 : 0x7f1d1d);

    // Speed-sensitive steering & 3D lean tilt
    const absSpeed = Math.abs(this.speed);
    const steerFactor = Math.min(1, absSpeed / 7) * (handbrake ? 1.35 : 1.0) * (this.isAirborne ? 0.35 : 1.0);
    const dirSign = this.speed >= -0.5 ? 1 : -1;
    const turnRate = 2.45 * this.spec.handling;
    this.heading += steerInput * turnRate * steerFactor * dirSign * dt;

    const targetLean = -steerInput * Math.min(1, absSpeed / 22) * 0.48;
    this.lean += (targetLean - this.lean) * Math.min(1, dt * 10);
    this.leanGroup.rotation.z = this.lean;

    // Wheelie ('E' key or Wheelie button) when grounded & moving forward
    this.isWheelie = Boolean(input.wheelie) && !this.isAirborne && this.speed > 10;
    if (this.isWheelie) {
      this.wheelieTime += dt;
    } else {
      this.wheelieTime = 0;
    }

    // Rider crouch & pillion animations
    const speedRatio = Math.min(1, absSpeed / this.spec.topSpeed);
    this.driverGroup.rotation.x = speedRatio * 0.28;
    if (this.hasPassenger) {
      if (this.isAirborne) {
        this.pCheerArm.rotation.z = -2.4; // Raise arm in excitement!
      } else {
        this.pCheerArm.rotation.z = Math.abs(steerInput) > 0.2 ? 0.45 : 0.1;
      }
    }

    // Horizontal Move
    const sinH = Math.sin(this.heading);
    const cosH = Math.cos(this.heading);
    this.x += sinH * this.speed * dt;
    this.z += cosH * this.speed * dt;

    this.x = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, this.x));
    this.z = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, this.z));

    // Ramp Launch Check
    if (!this.isAirborne && this.rampCooldown <= 0 && this.speed > 14) {
      for (const r of city.ramps) {
        const dx = Math.abs(this.x - r.x);
        const dz = Math.abs(this.z - r.z);
        if (dx < r.halfW + 0.8 && dz < r.halfL) {
          this.vy = 11.5 + this.speed * 0.22;
          this.isAirborne = true;
          this.airtime = 0;
          this.rampCooldown = 1.2;
          this.spawnSparks(10, 0xfacc15);
          if (callbacks.onRampLaunch) callbacks.onRampLaunch();
          break;
        }
      }
    }

    // Vertical & Overpass Ground Height
    const groundY = city.getGroundHeight(this.x, this.z);
    if (this.isAirborne || this.y > groundY + 0.05) {
      this.vy -= 26 * dt;
      this.y += this.vy * dt;
      this.airtime += dt;
      if (this.y <= groundY) {
        this.y = groundY;
        if (this.airtime > 0.35) {
          this.spawnSparks(14, 0xfacc15);
          this.triggerShake(0.25, 0.2);
          if (callbacks.onLand) callbacks.onLand(this.airtime);
        }
        this.vy = 0;
        this.isAirborne = false;
        this.airtime = 0;
      }
    } else {
      this.y = groundY;
      this.vy = 0;
    }

    // Pitch (Wheelie vs Airborne Arc)
    let targetPitch = 0;
    if (this.isAirborne) {
      targetPitch = Math.max(-0.45, Math.min(0.45, -this.vy * 0.032));
    } else if (this.isWheelie) {
      targetPitch = -0.38;
    }
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 10);
    this.pitchGroup.rotation.x = this.pitch;

    // Contact shadow stays on ground below bike
    this.shadowPlane.position.y = Math.max(0.04, groundY - this.y + 0.04);
    const shadowScale = Math.max(0.4, 1 - (this.y - groundY) * 0.08);
    this.shadowPlane.scale.set(shadowScale, shadowScale, 1);

    // Building & Bollard AABB collisions (skipped if high in air)
    if (this.y < 3.2) {
      const bikeR = 0.72;
      for (let i = 0; i < city.buildingColliders.length; i++) {
        const b = city.buildingColliders[i];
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
            if (callbacks.onCollision) callbacks.onCollision('wall');
          }
          this.speed *= 0.45;
        }
      }
    }

    // AI Traffic collisions (skipped if jumping over traffic!)
    if (this.y < 2.2) {
      for (let i = 0; i < city.trafficVehicles.length; i++) {
        const v = city.trafficVehicles[i];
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
            if (callbacks.onCollision) callbacks.onCollision('traffic');
          }
          this.speed *= -0.25;
        }
      }
    }

    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.y = this.heading;

    this.wheelAngle += this.speed * dt * 2.5;
    this.frontWheel.rotation.x = this.wheelAngle;
    this.rearWheel.rotation.x = this.wheelAngle;

    if (this.passengerHopTimer > 0) {
      this.passengerHopTimer = Math.max(0, this.passengerHopTimer - dt);
      this.pillionGroup.position.y = 0.98 + Math.sin((this.passengerHopTimer / 0.35) * Math.PI) * 0.45;
    } else {
      this.pillionGroup.position.y = 0.98;
    }

    this._updateParticles(dt, sinH, cosH);
  }

  _updateParticles(dt, sinH, cosH) {
    this.flameL.visible = this.isBoosting;
    this.flameR.visible = this.isBoosting;
    this.speedLines.visible = this.isBoosting;
    if (this.isBoosting) {
      const flicker = 0.85 + Math.random() * 0.45;
      this.flameL.scale.set(1, 1, flicker);
      this.flameR.scale.set(1, 1, flicker);
      this.speedLines.children.forEach((s, idx) => {
        s.position.z = -0.5 - ((performance.now() * 0.015 + idx * 0.6) % 2.4);
      });

      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      p.life = 0.32;
      p.mat.color.setHex(0x38bdf8);
      p.mesh.visible = true;
      p.mesh.position.set(
        this.x - sinH * 1.15 + (Math.random() - 0.5) * 0.35,
        this.y + 0.52 + Math.random() * 0.15,
        this.z - cosH * 1.15 + (Math.random() - 0.5) * 0.35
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
        const ratio = Math.max(0, p.life / 0.38);
        p.mat.opacity = ratio * 0.88;
        p.mesh.scale.setScalar(0.6 + (1 - ratio) * 1.2);
        if (p.life <= 0) p.mesh.visible = false;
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
      this.y + height,
      this.z - cosH * dist
    );
    const targetLook = new THREE.Vector3(
      this.x + sinH * 5.5,
      this.y + 1.6,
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
