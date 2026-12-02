// Bike Taxi Rush 3D — Golden Hour, 3 Mission Types, Rival Chase SUV, Ramps, Wheelies & HUD Sync
import { sdk } from './sdk.js';
import { SoundEngine } from './audio.js';
import { buildCity, createTrafficMesh, ROAD_CENTERS, WORLD_LIMIT } from './city.js';
import { PlayerBike, BIKE_CATALOG } from './bike.js';

const STORAGE_KEY = 'bike_taxi_rush_3d_save_v1';

const RANKS = [
  { name: 'Rookie Rider', minCash: 0 },
  { name: 'Street Pro', minCash: 250 },
  { name: 'Alley Ace', minCash: 700 },
  { name: 'City Legend', minCash: 1500 },
  { name: 'Rush Master', minCash: 3000 },
];

class BikeTaxiGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.minimapCanvas = document.getElementById('minimap');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this.popupLayer = document.getElementById('popup-layer');

    this.sound = new SoundEngine();
    this.state = 'start';
    this.previousState = 'start';

    this.save = this.loadSave();

    this.shiftCash = 0;
    this.tripsCompleted = 0;
    this.comboMult = 1;
    this.bestStreak = 0;
    this.streakTimer = 0;
    this.wheelieRewardTimer = 0;
    this.slowMoTimer = 0;

    // Mission state: 'pickup' | 'dropoff'
    this.missionPhase = 'pickup';
    this.missionType = 'standard'; // 'standard' | 'stunt' | 'chase'
    this.stuntGoal = { ramps: 1, nearMisses: 2, doneRamps: 0, doneMisses: 0 };
    this.chaseLost = false;

    this.pickupSpot = null;
    this.dropoffSpot = null;
    this.liveFare = 0;
    this.etaMax = 45;
    this.etaLeft = 45;
    this.lastBikePos = { x: 0, z: 0 };

    this.input = {
      up: false,
      down: false,
      left: false,
      right: false,
      handbrake: false,
      boost: false,
      wheelie: false,
    };

    this._initThree();
    this.city = buildCity(this.scene);
    this.bike = new PlayerBike(this.scene);
    this._applyEquippedBike();
    this._buildMissionMarkers();
    this._buildChaseSUV();
    this._bindEvents();
    this._spawnNextPickup();

    sdk.init((muted) => {
      this.sound.setMuted(muted);
      this._updateMuteUI();
    });

    this.lastTime = performance.now();
    this.elapsed = 0;
    requestAnimationFrame((t) => this._loop(t));
  }

  loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          bank: Number(parsed.bank) || 0,
          lifetimeCash: Number(parsed.lifetimeCash) || 0,
          unlocked: Array.isArray(parsed.unlocked) ? parsed.unlocked : ['commuter'],
          equipped: parsed.equipped || 'commuter',
        };
      }
    } catch (_) {}
    return { bank: 0, lifetimeCash: 0, unlocked: ['commuter'], equipped: 'commuter' };
  }

  writeSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.save));
    } catch (_) {}
  }

  _applyEquippedBike() {
    const spec = BIKE_CATALOG.find((b) => b.id === this.save.equipped) || BIKE_CATALOG[0];
    this.bike.setSpec(spec);
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf97316);
    this.scene.fog = new THREE.FogExp2(0xfb923c, 0.0026);

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 480);

    // Golden Hour Sunset Lighting
    const hemi = new THREE.HemisphereLight(0xfde68a, 0x334155, 0.85);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffedd5, 1.2);
    sun.position.set(-115, 68, -75);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.bias = -0.0005;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 390;
    const d = 185;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);
  }

  _buildMissionMarkers() {
    this.pickupRing = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 4.2, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    this.pickupRing.rotation.x = -Math.PI / 2;
    this.pickupRing.position.y = 0.08;
    this.scene.add(this.pickupRing);

    this.dropoffRing = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 4.5, 32),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    this.dropoffRing.rotation.x = -Math.PI / 2;
    this.dropoffRing.position.y = 0.08;
    this.dropoffRing.visible = false;
    this.scene.add(this.dropoffRing);

    this.passengerGroup = new THREE.Group();
    const pBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.85, 0.35),
      new THREE.MeshLambertMaterial({ color: 0xec4899 })
    );
    pBody.position.y = 0.95;
    this.passengerGroup.add(pBody);

    const pHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshLambertMaterial({ color: 0xfde68a })
    );
    pHead.position.y = 1.62;
    this.passengerGroup.add(pHead);

    this.wavingArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.58, 0.16),
      new THREE.MeshLambertMaterial({ color: 0xec4899 })
    );
    this.wavingArm.position.set(0.38, 1.45, 0);
    this.passengerGroup.add(this.wavingArm);

    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 160;
    badgeCanvas.height = 64;
    const bctx = badgeCanvas.getContext('2d');
    bctx.fillStyle = '#facc15';
    bctx.beginPath();
    bctx.roundRect(6, 6, 148, 52, 14);
    bctx.fill();
    bctx.fillStyle = '#0f172a';
    bctx.font = '900 30px sans-serif';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText('TAXI!', 80, 33);

    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    const badgeSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, transparent: true }));
    badgeSprite.scale.set(2.8, 1.1, 1);
    badgeSprite.position.set(0, 2.65, 0);
    this.passengerGroup.add(badgeSprite);
    this.scene.add(this.passengerGroup);

    // Clean emissive 3D overhead chevron
    this.navArrow = new THREE.Group();
    this.navArrowMat = new THREE.MeshPhongMaterial({
      color: 0xfacc15,
      emissive: 0xfacc15,
      emissiveIntensity: 0.7,
      shininess: 90,
    });
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.72), this.navArrowMat);
    wingL.position.set(-0.22, 0, 0);
    wingL.rotation.y = 0.58;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.72), this.navArrowMat);
    wingR.position.set(0.22, 0, 0);
    wingR.rotation.y = -0.58;
    this.navArrow.add(wingL, wingR);
    this.scene.add(this.navArrow);
  }

  _buildChaseSUV() {
    const { group } = createTrafficMesh('suv', this.city.contactShadowTex);
    this.chaseSUV = {
      active: false,
      mesh: group,
      x: 0,
      z: 0,
      heading: 0,
      speed: 26,
    };
    group.visible = false;
    this.scene.add(group);
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      this.sound.unlock();
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') this.input.up = true;
      if (k === 's' || e.key === 'ArrowDown') this.input.down = true;
      if (k === 'a' || e.key === 'ArrowLeft') this.input.left = true;
      if (k === 'd' || e.key === 'ArrowRight') this.input.right = true;
      if (e.code === 'Space') this.input.handbrake = true;
      if (e.key === 'Shift') this.input.boost = true;
      if (k === 'e') this.input.wheelie = true;

      if (k === 'h' && this.state === 'playing') this.sound.playHorn();
      if (k === 'c' && this.state === 'playing') this.bike.toggleCamera();
      if (k === 'm') this._toggleMute();
      if (k === 'g' && (this.state === 'playing' || this.state === 'garage')) {
        if (this.state === 'garage') this._closeGarage();
        else this._openGarage();
      }
      if (e.key === 'Escape') {
        if (this.state === 'playing') this._pauseGame();
        else if (this.state === 'paused') this._resumeGame();
        else if (this.state === 'garage') this._closeGarage();
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') this.input.up = false;
      if (k === 's' || e.key === 'ArrowDown') this.input.down = false;
      if (k === 'a' || e.key === 'ArrowLeft') this.input.left = false;
      if (k === 'd' || e.key === 'ArrowRight') this.input.right = false;
      if (e.code === 'Space') this.input.handbrake = false;
      if (e.key === 'Shift') this.input.boost = false;
      if (k === 'e') this.input.wheelie = false;
    });

    const bindTouch = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.sound.unlock();
        this.input[key] = true;
      }, { passive: false });
      el.addEventListener('touchend', (e) => {
        e.preventDefault();
        this.input[key] = false;
      }, { passive: false });
      el.addEventListener('mousedown', () => {
        this.sound.unlock();
        this.input[key] = true;
      });
      el.addEventListener('mouseup', () => {
        this.input[key] = false;
      });
    };
    bindTouch('t-left', 'left');
    bindTouch('t-right', 'right');
    bindTouch('t-gas', 'up');
    bindTouch('t-brake', 'down');
    bindTouch('t-nitro', 'boost');
    bindTouch('btn-wheelie', 'wheelie');

    document.getElementById('btn-start').addEventListener('click', () => {
      this.sound.unlock();
      this._startShift();
    });
    document.getElementById('btn-open-garage-start').addEventListener('click', () => {
      this.sound.unlock();
      this._openGarage();
    });
    document.getElementById('btn-garage').addEventListener('click', () => this._openGarage());
    document.getElementById('btn-close-garage').addEventListener('click', () => this._closeGarage());
    document.getElementById('btn-camera').addEventListener('click', () => this.bike.toggleCamera());
    document.getElementById('btn-horn').addEventListener('click', () => {
      this.sound.unlock();
      this.sound.playHorn();
    });
    document.getElementById('btn-mute').addEventListener('click', () => this._toggleMute());
    document.getElementById('btn-pause').addEventListener('click', () => this._pauseGame());
    document.getElementById('btn-resume').addEventListener('click', () => this._resumeGame());
    document.getElementById('btn-new-shift').addEventListener('click', () => this._endAndRestartShift());
    document.getElementById('howto-close').addEventListener('click', () => {
      document.getElementById('howto-banner').classList.add('hidden');
    });

    document.getElementById('btn-ad-nitro').addEventListener('click', () => {
      sdk.showRewardedAd(
        () => this._pauseForAd(),
        () => {
          this.bike.nitro = 100;
          this._spawnPopup('⚡ NITRO FULL!', '#22d3ee');
        },
        () => this._resumeFromAd()
      );
    });

    document.getElementById('btn-ad-double').addEventListener('click', () => {
      if (this.shiftCash <= 0) return;
      sdk.showRewardedAd(
        () => {},
        () => {
          const bonus = this.shiftCash;
          this.shiftCash += bonus;
          this.save.bank += bonus;
          this.save.lifetimeCash += bonus;
          this.writeSave();
          this._updateHUD();
          document.getElementById('summary-shift').textContent = `$${this.shiftCash}`;
          this._spawnPopup(`2x SHIFT CASH +$${bonus}!`, '#facc15');
        },
        () => {}
      );
    });
  }

  _startShift() {
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    this.state = 'playing';
    this.lastBikePos = { x: this.bike.x, z: this.bike.z };
    sdk.gameplayStart();
  }

  _pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    sdk.gameplayStop();
    document.getElementById('summary-shift').textContent = `$${this.shiftCash}`;
    document.getElementById('summary-trips').textContent = `${this.tripsCompleted}`;
    document.getElementById('summary-streak').textContent = `${this.bestStreak}x`;
    document.getElementById('pause-modal').classList.remove('hidden');
  }

  _resumeGame() {
    document.getElementById('pause-modal').classList.add('hidden');
    this.state = 'playing';
    sdk.gameplayStart();
  }

  _endAndRestartShift() {
    document.getElementById('pause-modal').classList.add('hidden');
    sdk.showMidgameAd(
      () => {},
      () => {
        this.shiftCash = 0;
        this.tripsCompleted = 0;
        this.comboMult = 1;
        this.bike.reset();
        this._spawnNextPickup();
        this.state = 'playing';
        sdk.gameplayStart();
      }
    );
  }

  _pauseForAd() {
    this.previousState = this.state;
    this.state = 'paused';
    sdk.gameplayStop();
    this.sound.updateEngine(0, false, false);
  }

  _resumeFromAd() {
    if (this.previousState === 'playing') {
      this.state = 'playing';
      sdk.gameplayStart();
    }
  }

  _toggleMute() {
    this.sound.unlock();
    this.sound.setMuted(!this.sound.muted);
    this._updateMuteUI();
  }

  _updateMuteUI() {
    const btn = document.getElementById('btn-mute');
    if (this.sound.muted) {
      btn.textContent = 'MUTED';
      btn.classList.add('muted');
    } else {
      btn.textContent = 'SFX';
      btn.classList.remove('muted');
    }
  }

  _openGarage() {
    this.previousState = this.state;
    this.state = 'garage';
    sdk.gameplayStop();
    this._renderGarage();
    document.getElementById('garage-modal').classList.remove('hidden');
  }

  _closeGarage() {
    document.getElementById('garage-modal').classList.add('hidden');
    this.state = this.previousState === 'playing' ? 'playing' : 'start';
    if (this.state === 'playing') sdk.gameplayStart();
  }

  _renderGarage() {
    document.getElementById('garage-bank').textContent = `$${this.save.bank}`;
    const list = document.getElementById('bike-list');
    list.innerHTML = '';

    BIKE_CATALOG.forEach((b) => {
      const unlocked = this.save.unlocked.includes(b.id);
      const equipped = this.save.equipped === b.id;

      const item = document.createElement('div');
      item.className = `bike-item ${equipped ? 'equipped' : ''}`;
      item.innerHTML = `
        <div class="bike-info">
          <h3>${b.name}</h3>
          <p>${b.desc}</p>
          <div class="bike-stats">
            <span>TOP SPEED: ${Math.round(b.topSpeed * 3.1)} KM/H</span>
            <span>HANDLING: ${Math.round(b.handling * 100)}%</span>
            <span>FARE: ${b.fareMult}x</span>
          </div>
        </div>
      `;

      const btn = document.createElement('button');
      btn.className = 'bike-action-btn';
      if (equipped) {
        btn.classList.add('equipped');
        btn.textContent = 'EQUIPPED';
        btn.disabled = true;
      } else if (unlocked) {
        btn.classList.add('equip');
        btn.textContent = 'EQUIP';
        btn.onclick = () => {
          this.save.equipped = b.id;
          this.writeSave();
          this._applyEquippedBike();
          this._renderGarage();
        };
      } else {
        btn.classList.add('buy');
        btn.textContent = `BUY $${b.price}`;
        btn.disabled = this.save.bank < b.price;
        btn.onclick = () => {
          if (this.save.bank >= b.price) {
            this.save.bank -= b.price;
            this.save.unlocked.push(b.id);
            this.save.equipped = b.id;
            this.writeSave();
            this._applyEquippedBike();
            this.sound.playUnlock();
            sdk.happytime();
            this._renderGarage();
          }
        };
      }

      item.appendChild(btn);
      list.appendChild(item);
    });
  }

  _syncBannerText() {
    const ht = document.getElementById('howto-text');
    if (!ht) return;
    if (this.missionPhase === 'pickup') {
      ht.innerHTML = `<strong>FOR HIRE:</strong> Ride to the glowing <span class="hl-yellow">YELLOW PICKUP ZONE</span> at <strong>${this.pickupSpot.label}</strong>!`;
      return;
    }
    if (this.missionType === 'stunt') {
      const r = `${this.stuntGoal.doneRamps}/${this.stuntGoal.ramps}`;
      const m = `${this.stuntGoal.doneMisses}/${this.stuntGoal.nearMisses}`;
      ht.innerHTML = `<strong>STUNT CHALLENGE (3x TIP):</strong> Hit <strong>${r} Ramp Jump</strong> &amp; <strong>${m} Near Misses</strong> before drop-off!`;
    } else if (this.missionType === 'chase') {
      ht.innerHTML = this.chaseLost
        ? `<strong>TAIL LOST!</strong> Clean getaway! Deliver passenger to <span class="hl-cyan">${this.dropoffSpot.label}</span>!`
        : `<strong>RIVAL CHASE!</strong> A black SUV is pursuing you—slip down <span class="hl-cyan">BIKE ALLEYS</span> or hit a ramp to lose it!`;
    } else {
      ht.innerHTML = `<strong>PASSENGER ON BOARD:</strong> Deliver to <span class="hl-cyan">${this.dropoffSpot.label}</span>! Pull <strong>Wheelies [E]</strong> &amp; hit <strong>Ramps</strong> for bonus cash!`;
    }
  }

  _spawnNextPickup() {
    const spots = this.city.taxiSpots;
    this.pickupSpot = spots[Math.floor(Math.random() * spots.length)];
    this.missionPhase = 'pickup';
    this.liveFare = 0;
    this.chaseSUV.active = false;
    this.chaseSUV.mesh.visible = false;

    this.pickupRing.position.set(this.pickupSpot.x, 0.08, this.pickupSpot.z);
    this.pickupRing.visible = true;
    this.dropoffRing.visible = false;

    this.passengerGroup.position.set(this.pickupSpot.sideX, 0, this.pickupSpot.sideZ);
    this.passengerGroup.visible = true;

    this.navArrowMat.color.setHex(0xfacc15);
    this.navArrowMat.emissive.setHex(0xfacc15);
    this._syncBannerText();
  }

  _startDropoff() {
    const spots = this.city.taxiSpots.filter((s) => s.label !== this.pickupSpot.label);
    this.dropoffSpot = spots[Math.floor(Math.random() * spots.length)];
    this.missionPhase = 'dropoff';
    this.liveFare = 18;

    // Cycle through 3 mission types for variety (2nd trip = Stunt, 3rd = Chase, etc.)
    const roll = this.tripsCompleted % 3;
    this.missionType = roll === 1 ? 'stunt' : roll === 2 ? 'chase' : 'standard';
    this.stuntGoal = { ramps: 1, nearMisses: 2, doneRamps: 0, doneMisses: 0 };
    this.chaseLost = false;

    if (this.missionType === 'chase') {
      const sinH = Math.sin(this.bike.heading);
      const cosH = Math.cos(this.bike.heading);
      this.chaseSUV.x = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, this.bike.x - sinH * 24));
      this.chaseSUV.z = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, this.bike.z - cosH * 24));
      this.chaseSUV.heading = this.bike.heading;
      this.chaseSUV.active = true;
      this.chaseSUV.mesh.visible = true;
      this._spawnPopup('⚠ RIVAL CHASE SUV!', '#f43f5e');
    } else if (this.missionType === 'stunt') {
      this._spawnPopup('★ STUNT CHALLENGE: 3x TIP!', '#facc15');
    } else {
      this._spawnPopup(`TO ${this.dropoffSpot.label.toUpperCase()}!`, '#4ade80');
    }

    const dist = Math.hypot(this.dropoffSpot.x - this.bike.x, this.dropoffSpot.z - this.bike.z);
    this.etaMax = Math.max(28, Math.round(dist / 5.0) + 14);
    this.etaLeft = this.etaMax;

    this.pickupRing.visible = false;
    this.passengerGroup.visible = false;
    this.dropoffRing.position.set(this.dropoffSpot.x, 0.08, this.dropoffSpot.z);
    this.dropoffRing.visible = true;
    this.bike.setPassenger(true);

    this.navArrowMat.color.setHex(0x22c55e);
    this.navArrowMat.emissive.setHex(0x22c55e);
    this.sound.playPickup();
    this._syncBannerText();
  }

  _completeDropoff() {
    const prevRank = this._getRank().name;
    const speedBonus = this.etaLeft > 0 ? Math.round(this.etaLeft * 1.4) : 0;
    const inSurge = this._isInSurgeZone();
    const surgeMult = inSurge ? 2 : 1;

    let missionBonus = 1;
    if (
      this.missionType === 'stunt' &&
      this.stuntGoal.doneRamps >= this.stuntGoal.ramps &&
      this.stuntGoal.doneMisses >= this.stuntGoal.nearMisses
    ) {
      missionBonus = 3;
    }

    let total = Math.round((this.liveFare + speedBonus) * this.bike.spec.fareMult * surgeMult * missionBonus);
    if (this.missionType === 'chase' && this.chaseLost) {
      total += 90;
    }

    this.shiftCash += total;
    this.save.bank += total;
    this.save.lifetimeCash += total;
    this.tripsCompleted += 1;
    this.writeSave();

    this.bike.setPassenger(false);
    this.chaseSUV.active = false;
    this.chaseSUV.mesh.visible = false;
    this.sound.playDropoff();
    this._spawnPopup(`+$${total} DELIVERED!`, '#4ade80');

    const newRank = this._getRank().name;
    if (newRank !== prevRank) {
      sdk.happytime();
      this.sound.playUnlock();
      setTimeout(() => this._spawnPopup(`RANK UP: ${newRank}!`, '#facc15'), 450);
    }

    this._spawnNextPickup();
  }

  _isInSurgeZone() {
    return this.city.surgeZones.some(
      (z) => Math.hypot(this.bike.x - z.x, this.bike.z - z.z) < z.radius
    );
  }

  _getRank() {
    let current = RANKS[0];
    for (const r of RANKS) {
      if (this.save.lifetimeCash >= r.minCash) current = r;
    }
    return current;
  }

  _spawnPopup(text, color = '#facc15') {
    const el = document.createElement('div');
    el.className = 'float-popup';
    el.style.color = color;
    el.textContent = text;
    this.popupLayer.appendChild(el);
    setTimeout(() => el.remove(), 1250);
  }

  _bumpCombo(amount = 1) {
    this.comboMult = Math.min(5, this.comboMult + amount);
    this.bestStreak = Math.max(this.bestStreak, this.comboMult);
    this.streakTimer = 4.5;
  }

  _checkNearMisses() {
    const speedKmh = Math.abs(this.bike.speed) * 3.1;
    if (speedKmh < 40) return;

    for (const v of this.city.trafficVehicles) {
      if (v.nearMissCooldown > 0) continue;
      const dist = Math.hypot(this.bike.x - v.x, this.bike.z - v.z);
      const outer = v.radius + 3.1;
      const inner = v.halfW + 0.85;
      if (dist < outer && dist > inner) {
        v.nearMissCooldown = 2.0;
        this._bumpCombo(1);

        const reward = 15 * this.comboMult;
        this.shiftCash += reward;
        this.save.bank += reward;
        this.save.lifetimeCash += reward;
        this.bike.nitro = Math.min(100, this.bike.nitro + 16);
        this.bike.spawnSparks(8, 0x38bdf8);
        this.bike.triggerShake(0.14, 0.14);
        this.sound.playNearMiss(this.comboMult);

        if (this.missionPhase === 'dropoff' && this.missionType === 'stunt') {
          this.stuntGoal.doneMisses = Math.min(this.stuntGoal.nearMisses, this.stuntGoal.doneMisses + 1);
          this._syncBannerText();
        }

        const label = this.comboMult > 1
          ? `NEAR MISS! ${this.comboMult}x +$${reward}`
          : `NEAR MISS! +$${reward}`;
        this._spawnPopup(label, '#38bdf8');
      }
    }
  }

  _checkCollectibles() {
    for (const c of this.city.collectibles) {
      if (!c.active) continue;
      const dist = Math.hypot(this.bike.x - c.x, this.bike.z - c.z);
      const dy = Math.abs(this.bike.y + 1.0 - c.y);
      if (dist < 2.2 && dy < 2.5) {
        c.active = false;
        c.mesh.visible = false;
        c.respawnTimer = 14;
        if (c.type === 'cash') {
          const cash = 25 * this.comboMult;
          this.shiftCash += cash;
          this.save.bank += cash;
          this.save.lifetimeCash += cash;
          this.sound.playPickup();
          this._spawnPopup(`CASH RING +$${cash}!`, '#facc15');
        } else {
          this.bike.nitro = Math.min(100, this.bike.nitro + 35);
          this.sound.playNearMiss(2);
          this._spawnPopup('⚡ +35% NITRO ORB!', '#38bdf8');
        }
      }
    }
  }

  _updateChaseSUV(dt) {
    if (!this.chaseSUV.active || this.chaseLost) return;
    const suv = this.chaseSUV;

    // Check if player is inside a narrow Bike-Only Alley (SUV cannot enter!)
    const inAlley = this.city.alleyRects.some(
      (a) => this.bike.x >= a.x && this.bike.x <= a.x + a.w && this.bike.z >= a.z && this.bike.z <= a.z + a.d
    );

    const dx = this.bike.x - suv.x;
    const dz = this.bike.z - suv.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 75 || (inAlley && dist > 38)) {
      this.chaseLost = true;
      suv.mesh.visible = false;
      this.sound.playUnlock();
      this._spawnPopup('TAIL LOST! +$90 ESCAPE!', '#4ade80');
      this._syncBannerText();
      return;
    }

    const targetAngle = Math.atan2(dx, dz);
    suv.heading = targetAngle;
    const spd = inAlley ? 8 : 25.5;
    suv.x += Math.sin(suv.heading) * spd * dt;
    suv.z += Math.cos(suv.heading) * spd * dt;
    suv.mesh.position.set(suv.x, 0, suv.z);
    suv.mesh.rotation.y = suv.heading;

    if (dist < 2.2 && this.bike.y < 1.5) {
      this.bike.triggerShake(0.38, 0.25);
      this.sound.playCrash();
      this.liveFare = Math.max(10, this.liveFare - 8);
      // Push SUV back slightly on bump
      suv.x -= Math.sin(suv.heading) * 6;
      suv.z -= Math.cos(suv.heading) * 6;
      this._spawnPopup('SUV BUMP! -$8 FARE', '#f43f5e');
    }
  }

  _updateHUD() {
    const speedKmh = Math.round(Math.abs(this.bike.speed) * 3.1);
    document.getElementById('speed-val').textContent = speedKmh;
    document.getElementById('nitro-bar').style.width = `${Math.round(this.bike.nitro)}%`;

    const phaseEl = document.getElementById('mission-phase');
    const targetEl = document.getElementById('mission-target');
    const distEl = document.getElementById('mission-dist');
    const etaEl = document.getElementById('mission-eta');
    const etaBar = document.getElementById('eta-bar');

    const activeTarget = this.missionPhase === 'pickup' ? this.pickupSpot : this.dropoffSpot;
    const dist = Math.round(Math.hypot(activeTarget.x - this.bike.x, activeTarget.z - this.bike.z));

    if (this.missionPhase === 'pickup') {
      phaseEl.textContent = 'NEXT PICKUP';
      phaseEl.classList.remove('dropoff');
      etaEl.textContent = activeTarget.district;
      etaBar.style.width = '100%';
    } else {
      phaseEl.textContent = this.missionType === 'stunt'
        ? 'STUNT RIDE'
        : this.missionType === 'chase'
        ? 'ESCAPE CHASE'
        : 'DROP OFF';
      phaseEl.classList.add('dropoff');
      etaEl.textContent = `ETA ${Math.max(0, Math.ceil(this.etaLeft))}s`;
      etaBar.style.width = `${Math.max(0, Math.min(100, (this.etaLeft / this.etaMax) * 100))}%`;
    }
    targetEl.textContent = activeTarget.label;
    distEl.textContent = `${dist}m`;

    const statusEl = document.getElementById('meter-status');
    if (this.missionPhase === 'dropoff') {
      statusEl.textContent = this.comboMult > 1 ? `ON TRIP (${this.comboMult}x)` : 'ON TRIP';
      statusEl.className = 'meter-status on-trip';
    } else {
      statusEl.textContent = 'FOR HIRE';
      statusEl.className = 'meter-status for-hire';
    }

    document.getElementById('meter-fare').textContent = `$${Math.floor(this.liveFare)}`;
    document.getElementById('shift-cash').textContent = `$${this.shiftCash}`;
    document.getElementById('bank-cash').textContent = `$${this.save.bank}`;
    document.getElementById('driver-rank').textContent = this._getRank().name;

    const surgePill = document.getElementById('surge-pill');
    surgePill.classList.toggle('hidden', !this._isInSurgeZone());
  }

  _drawMinimap() {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 0.52;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.bike.heading - Math.PI);

    const px = this.bike.x;
    const pz = this.bike.z;

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ROAD_CENTERS.forEach((r) => {
      ctx.beginPath();
      ctx.moveTo((r - px) * scale, (-170 - pz) * scale);
      ctx.lineTo((r - px) * scale, (170 - pz) * scale);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo((-170 - px) * scale, (r - pz) * scale);
      ctx.lineTo((170 - px) * scale, (r - pz) * scale);
      ctx.stroke();
    });

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 3]);
    this.city.alleyRects.forEach((a) => {
      const ax = (a.x + a.w / 2 - px) * scale;
      const az = (a.z + a.d / 2 - pz) * scale;
      if (a.w < a.d) {
        ctx.beginPath();
        ctx.moveTo(ax, (a.z - pz) * scale);
        ctx.lineTo(ax, (a.z + a.d - pz) * scale);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo((a.x - px) * scale, az);
        ctx.lineTo((a.x + a.w - px) * scale, az);
        ctx.stroke();
      }
    });
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
    this.city.surgeZones.forEach((z) => {
      ctx.beginPath();
      ctx.arc((z.x - px) * scale, (z.z - pz) * scale, z.radius * scale, 0, Math.PI * 2);
      ctx.fill();
    });

    if (this.chaseSUV.active && !this.chaseLost) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc((this.chaseSUV.x - px) * scale, (this.chaseSUV.z - pz) * scale, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    const target = this.missionPhase === 'pickup' ? this.pickupSpot : this.dropoffSpot;
    ctx.fillStyle = this.missionPhase === 'pickup' ? '#facc15' : '#22c55e';
    ctx.beginPath();
    ctx.arc((target.x - px) * scale, (target.z - pz) * scale, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx - 5, cy + 6);
    ctx.lineTo(cx + 5, cy + 6);
    ctx.closePath();
    ctx.fill();
  }

  _loop(now) {
    const rawDt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
    const dt = this.slowMoTimer > 0 ? rawDt * 0.55 : rawDt;
    this.elapsed += dt;

    if (this.state === 'playing') {
      this.city.update(dt, this.elapsed);

      this.bike.update(dt, this.input, this.city, {
        onCollision: () => this.sound.playCrash(),
        onRampLaunch: () => {
          this.slowMoTimer = 0.42;
          this.sound.playNearMiss(3);
          if (this.missionPhase === 'dropoff' && this.missionType === 'stunt') {
            this.stuntGoal.doneRamps = Math.min(this.stuntGoal.ramps, this.stuntGoal.doneRamps + 1);
            this._syncBannerText();
          }
        },
        onLand: (airtime) => {
          const bonus = Math.round(45 + airtime * 20) * this.comboMult;
          this.shiftCash += bonus;
          this.save.bank += bonus;
          this.save.lifetimeCash += bonus;
          this._bumpCombo(1);
          this.sound.playPickup();
          this._spawnPopup(`AIRTIME STUNT! +$${bonus}`, '#facc15');
        },
      });

      if (this.bike.isBraking) {
        this.sound.playBrakeScreech();
      }

      if (this.bike.isWheelie) {
        this.wheelieRewardTimer += dt;
        if (this.wheelieRewardTimer >= 0.9) {
          this.wheelieRewardTimer = 0;
          this._bumpCombo(1);
          const wBonus = 15 * this.comboMult;
          this.shiftCash += wBonus;
          this.save.bank += wBonus;
          this.save.lifetimeCash += wBonus;
          this.sound.playNearMiss(this.comboMult);
          this._spawnPopup(`WHEELIE ${this.comboMult}x! +$${wBonus}`, '#facc15');
        }
      } else {
        this.wheelieRewardTimer = 0;
      }

      const speedRatio = Math.abs(this.bike.speed) / this.bike.spec.topSpeed;
      this.sound.updateEngine(speedRatio, this.bike.isBoosting, true);

      if (this.streakTimer > 0) {
        this.streakTimer -= dt;
        if (this.streakTimer <= 0) this.comboMult = 1;
      }
      this._checkNearMisses();
      this._checkCollectibles();
      this._updateChaseSUV(dt);

      if (this.missionPhase === 'pickup') {
        this.wavingArm.rotation.z = Math.sin(this.elapsed * 9) * 0.65;
        const pulse = 1 + Math.sin(this.elapsed * 5) * 0.08;
        this.pickupRing.scale.set(pulse, pulse, 1);

        const dist = Math.hypot(this.pickupSpot.x - this.bike.x, this.pickupSpot.z - this.bike.z);
        if (dist < 4.5 && Math.abs(this.bike.speed) < 12) {
          this._startDropoff();
        }
      } else {
        const pulse = 1 + Math.sin(this.elapsed * 5) * 0.08;
        this.dropoffRing.scale.set(pulse, pulse, 1);

        this.etaLeft = Math.max(0, this.etaLeft - dt);
        const moved = Math.hypot(this.bike.x - this.lastBikePos.x, this.bike.z - this.lastBikePos.z);
        this.liveFare += moved * 0.28;

        const dist = Math.hypot(this.dropoffSpot.x - this.bike.x, this.dropoffSpot.z - this.bike.z);
        if (dist < 4.8 && Math.abs(this.bike.speed) < 14) {
          this._completeDropoff();
        }
      }

      this.lastBikePos.x = this.bike.x;
      this.lastBikePos.z = this.bike.z;

      const target = this.missionPhase === 'pickup' ? this.pickupSpot : this.dropoffSpot;
      this.navArrow.position.set(this.bike.x, this.bike.y + 3.0 + Math.sin(this.elapsed * 5) * 0.14, this.bike.z);
      this.navArrow.rotation.y = Math.atan2(target.x - this.bike.x, target.z - this.bike.z);

      this._updateHUD();
      this._drawMinimap();
    } else {
      this.sound.updateEngine(0, false, false);
    }

    this.bike.updateCamera(this.camera, rawDt);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new BikeTaxiGame();
});
