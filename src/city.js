// Procedural 3D City, Bike-Only Shortcut Alleys & AI Traffic

export const ROAD_CENTERS = [-135, -45, 45, 135];
export const BLOCK_CENTERS = [-90, 0, 90];
export const ROAD_WIDTH = 16;
export const WORLD_LIMIT = 158;

function makeCanvasTexture(width, height, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

function createRoadTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#262b34';
    ctx.fillRect(0, 0, w, h);
    // Subtle asphalt grain
    for (let i = 0; i < 650; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 2, 2);
    }
    // White edge lines
    ctx.fillStyle = '#d8dee9';
    ctx.fillRect(8, 0, 4, h);
    ctx.fillRect(w - 12, 0, 4, h);
    // Dashed yellow center line
    ctx.fillStyle = '#f5b82e';
    for (let y = 12; y < h; y += 48) {
      ctx.fillRect(w / 2 - 3, y, 6, 26);
    }
  });
}

function createAlleyTexture() {
  return makeCanvasTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, w, h);
    // Cyan bike lane edges
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(6, 0, 5, h);
    ctx.fillRect(w - 11, 0, 5, h);
    // Glowing chevrons
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
    ctx.lineWidth = 6;
    for (let y = 32; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(w * 0.28, y + 16);
      ctx.lineTo(w * 0.5, y);
      ctx.lineTo(w * 0.72, y + 16);
      ctx.stroke();
    }
  }, 1, 6);
}

function createBuildingTexture(style) {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    const palettes = {
      downtown: { bg: '#1e293b', winOn: '#38bdf8', winWarm: '#fde047', winOff: '#0f172a', trim: '#334155' },
      market: { bg: '#b45309', winOn: '#fef08a', winWarm: '#fed7aa', winOff: '#451a03', trim: '#78350f' },
      tech: { bg: '#e2e8f0', winOn: '#0ea5e9', winWarm: '#67e8f9', winOff: '#475569', trim: '#94a3b8' },
      riverside: { bg: '#475569', winOn: '#fde68a', winWarm: '#bae6fd', winOff: '#1e293b', trim: '#64748b' },
    };
    const p = palettes[style] || palettes.downtown;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, w, h);

    // Horizontal floor bands
    ctx.fillStyle = p.trim;
    for (let y = 0; y < h; y += 32) {
      ctx.fillRect(0, y, w, 4);
    }

    // Crisp procedural windows
    const cols = 6;
    const rows = 8;
    const padX = 10;
    const cellW = (w - padX * 2) / cols;
    const cellH = h / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = padX + c * cellW + 4;
        const wy = r * cellH + 7;
        const ww = cellW - 8;
        const wh = cellH - 12;
        const rnd = Math.random();
        ctx.fillStyle = rnd > 0.65 ? p.winOn : rnd > 0.4 ? p.winWarm : p.winOff;
        ctx.fillRect(wx, wy, ww, wh);
      }
    }
  });
}

function getDistrict(bx, bz) {
  if (bx <= 0 && bz <= 0) return 'downtown';
  if (bx <= 0 && bz > 0) return 'market';
  if (bx > 0 && bz <= 0) return 'tech';
  return 'riverside';
}

function createSkyDome(scene) {
  const tex = makeCanvasTexture(32, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#0284c7');   // Deep zenith blue
    grad.addColorStop(0.45, '#7dd3fc');  // Crisp mid sky
    grad.addColorStop(0.75, '#bae6fd');  // Soft horizon sky
    grad.addColorStop(0.92, '#fde68a');  // Warm sunlit haze
    grad.addColorStop(1.0, '#fed7aa');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;

  const skyGeo = new THREE.SphereGeometry(380, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);

  // Soft low-poly clouds
  const clouds = [];
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false });
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(6 + (p % 2) * 3, 0), cloudMat);
      puff.position.set((p - 1) * 6.5, (p % 2) * 1.8, (p % 3 - 1) * 2.5);
      puff.scale.set(1.3, 0.72, 1.0);
      cg.add(puff);
    }
    const angle = (i / 16) * Math.PI * 2;
    const dist = 120 + (i % 4) * 38;
    cg.position.set(Math.cos(angle) * dist, 74 + (i % 3) * 12, Math.sin(angle) * dist);
    scene.add(cg);
    clouds.push({ group: cg, speed: 1.4 + (i % 4) * 0.4 });
  }
  return clouds;
}

function createContactShadowTexture() {
  return makeCanvasTexture(64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.58)');
    grad.addColorStop(0.65, 'rgba(15, 23, 42, 0.25)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

export function buildCity(scene) {
  const buildingColliders = [];
  const alleyRects = [];
  const taxiSpots = [];
  const surgeZones = [];
  const animatedProps = [];
  const clouds = createSkyDome(scene);
  const contactShadowTex = createContactShadowTexture();

  // Ground base
  const groundGeo = new THREE.PlaneGeometry(520, 520);
  const groundMat = new THREE.MeshLambertMaterial({ color: 0x3b4252 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  scene.add(ground);

  // Scenic River along East edge
  const riverGeo = new THREE.PlaneGeometry(90, 520);
  const riverMat = new THREE.MeshPhongMaterial({
    color: 0x0284c7,
    emissive: 0x0369a1,
    emissiveIntensity: 0.25,
    shininess: 90,
  });
  const river = new THREE.Mesh(riverGeo, riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(215, -0.02, 0);
  scene.add(river);

  // Riverside seawall
  const wallGeo = new THREE.BoxGeometry(3, 1.4, 360);
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const seawall = new THREE.Mesh(wallGeo, wallMat);
  seawall.position.set(168, 0.5, 0);
  scene.add(seawall);

  // Roads
  const roadTexV = createRoadTexture();
  roadTexV.repeat.set(1, 20);
  const roadTexH = createRoadTexture();
  roadTexH.repeat.set(1, 20);

  const roadMatV = new THREE.MeshLambertMaterial({ map: roadTexV });
  const roadMatH = new THREE.MeshLambertMaterial({ map: roadTexH });

  ROAD_CENTERS.forEach((coord) => {
    // North-South road
    const rNS = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 340), roadMatV);
    rNS.rotation.x = -Math.PI / 2;
    rNS.position.set(coord, 0.01, 0);
    rNS.receiveShadow = true;
    scene.add(rNS);

    // East-West road
    const rEW = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 340), roadMatH);
    rEW.rotation.x = -Math.PI / 2;
    rEW.rotation.z = Math.PI / 2;
    rEW.position.set(0, 0.015, coord);
    rEW.receiveShadow = true;
    scene.add(rEW);
  });

  // Intersections & Zebra Crossings
  const interMat = new THREE.MeshLambertMaterial({ color: 0x262b34 });
  const stripeMat = new THREE.MeshLambertMaterial({ color: 0xe5e7eb });
  ROAD_CENTERS.forEach((rx) => {
    ROAD_CENTERS.forEach((rz) => {
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH + 0.5, ROAD_WIDTH + 0.5), interMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(rx, 0.02, rz);
      scene.add(patch);

      // Zebra stripes on 4 sides
      for (let s = -5; s <= 5; s += 2.5) {
        const zN = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.2), stripeMat);
        zN.rotation.x = -Math.PI / 2;
        zN.position.set(rx + s, 0.025, rz - 9.5);
        scene.add(zN);

        const zS = zN.clone();
        zS.position.set(rx + s, 0.025, rz + 9.5);
        scene.add(zS);

        const zE = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.2), stripeMat);
        zE.rotation.x = -Math.PI / 2;
        zE.position.set(rx + 9.5, 0.025, rz + s);
        scene.add(zE);

        const zW = zE.clone();
        zW.position.set(rx - 9.5, 0.025, rz + s);
        scene.add(zW);
      }
    });
  });

  // Shared building materials
  const facadeMats = {
    downtown: new THREE.MeshLambertMaterial({ map: createBuildingTexture('downtown') }),
    market: new THREE.MeshLambertMaterial({ map: createBuildingTexture('market') }),
    tech: new THREE.MeshLambertMaterial({ map: createBuildingTexture('tech') }),
    riverside: new THREE.MeshLambertMaterial({ map: createBuildingTexture('riverside') }),
  };

  const roofMats = {
    downtown: new THREE.MeshLambertMaterial({ color: 0x0f172a }),
    market: new THREE.MeshLambertMaterial({ color: 0x92400e }),
    tech: new THREE.MeshLambertMaterial({ color: 0x0284c7 }),
    riverside: new THREE.MeshLambertMaterial({ color: 0x334155 }),
  };

  const sidewalkMat = new THREE.MeshLambertMaterial({ color: 0xa8b3c2 });
  const curbMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
  const parkMat = new THREE.MeshLambertMaterial({ color: 0x4d7c4f });
  const plazaMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  const alleyMat = new THREE.MeshLambertMaterial({ map: createAlleyTexture() });
  const bollardMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  const bollardStripeMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
  const benchWoodMat = new THREE.MeshLambertMaterial({ color: 0x92400e });
  const planterMat = new THREE.MeshLambertMaterial({ color: 0x78716c });

  // Blocks with Bike-Only Shortcut Alleys
  // Alleys run through selected blocks (e.g. (-90, 0), (0, -90), (0, 90), (90, 0))
  const alleyBlocks = new Map([
    ['-90,0', 'NS'],
    ['0,-90', 'EW'],
    ['0,90', 'EW'],
    ['90,0', 'NS'],
    ['0,0', 'NS'],
  ]);

  const addBuilding = (x, z, w, d, h, district) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const sideMat = facadeMats[district];
    const topMat = roofMats[district];
    const mesh = new THREE.Mesh(geo, [sideMat, sideMat, topMat, topMat, sideMat, sideMat]);
    mesh.position.set(x, h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    buildingColliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  };

  const addBollard = (x, z) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 1.35, 8), bollardMat);
    post.position.set(x, 0.675, z);
    post.castShadow = true;
    scene.add(post);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.28, 8), bollardStripeMat);
    cap.position.set(x, 1.15, z);
    scene.add(cap);

    buildingColliders.push({
      minX: x - 0.45,
      maxX: x + 0.45,
      minZ: z - 0.45,
      maxZ: z + 0.45,
    });
  };

  const addTree = (x, z) => {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.38, 2.2, 6),
      new THREE.MeshLambertMaterial({ color: 0x78350f })
    );
    trunk.position.set(x, 1.1, z);
    scene.add(trunk);

    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.9, 0),
      new THREE.MeshLambertMaterial({ color: 0x16a34a })
    );
    crown.position.set(x, 3.2, z);
    crown.castShadow = true;
    scene.add(crown);
  };

  const addStreetLight = (x, z, rotY = 0) => {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 6.2, 6),
      new THREE.MeshLambertMaterial({ color: 0x334155 })
    );
    pole.position.y = 3.1;
    group.add(pole);

    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.14, 0.14),
      new THREE.MeshLambertMaterial({ color: 0x334155 })
    );
    arm.position.set(0.8, 6.1, 0);
    group.add(arm);

    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.18, 0.32),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    bulb.position.set(1.5, 5.98, 0);
    group.add(bulb);

    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    scene.add(group);
  };

  const addBench = (x, z, rotY = 0) => {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.65), benchWoodMat);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.12), benchWoodMat);
    back.position.set(0, 0.75, -0.26);
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.55), curbMat);
    leg1.position.set(-0.9, 0.24, 0);
    const leg2 = leg1.clone();
    leg2.position.x = 0.9;
    g.add(seat, back, leg1, leg2);
    g.position.set(x, 0.28, z);
    g.rotation.y = rotY;
    scene.add(g);
  };

  const addPlanter = (x, z) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 1.8), planterMat);
    box.position.set(x, 0.6, z);
    box.castShadow = true;
    scene.add(box);
    const shrub = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.85, 0),
      new THREE.MeshLambertMaterial({ color: 0x3f6212 })
    );
    shrub.position.set(x, 1.15, z);
    scene.add(shrub);
  };

  BLOCK_CENTERS.forEach((bx) => {
    BLOCK_CENTERS.forEach((bz) => {
      const district = getDistrict(bx, bz);
      const alleyDir = alleyBlocks.get(`${bx},${bz}`);

      // Raised sidewalk curb + paved slab (74x74)
      const curb = new THREE.Mesh(new THREE.BoxGeometry(74.6, 0.2, 74.6), curbMat);
      curb.position.set(bx, 0.08, bz);
      curb.receiveShadow = true;
      scene.add(curb);

      const sw = new THREE.Mesh(new THREE.BoxGeometry(73.6, 0.22, 73.6), sidewalkMat);
      sw.position.set(bx, 0.18, bz);
      sw.receiveShadow = true;
      scene.add(sw);

      // Corner streetlamps, trees & planters
      addStreetLight(bx - 35, bz - 35, Math.PI * 0.25);
      addStreetLight(bx + 35, bz + 35, -Math.PI * 0.75);
      addTree(bx - 34, bz + 34);
      addTree(bx + 34, bz - 34);
      addPlanter(bx - 33.5, bz - 28);
      addPlanter(bx + 33.5, bz + 28);

      if (alleyDir === 'NS') {
        // North-South Bike-Only Shortcut Alley at x = bx
        const alleyMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 74.2), alleyMat);
        alleyMesh.rotation.x = -Math.PI / 2;
        alleyMesh.position.set(bx, 0.27, bz);
        scene.add(alleyMesh);

        alleyRects.push({ x: bx - 3.6, z: bz - 37, w: 7.2, d: 74 });

        // Bollards at North & South entrances (gap = 4.2 units for bike, blocks cars)
        addBollard(bx - 2.3, bz - 36.2);
        addBollard(bx + 2.3, bz - 36.2);
        addBollard(bx - 2.3, bz + 36.2);
        addBollard(bx + 2.3, bz + 36.2);

        // Buildings on left & right halves
        const h1 = district === 'downtown' ? 32 : district === 'tech' ? 24 : 15;
        const h2 = district === 'downtown' ? 24 : district === 'tech' ? 18 : 12;
        addBuilding(bx - 20, bz - 16, 26, 28, h1, district);
        addBuilding(bx - 20, bz + 16, 26, 28, h2, district);
        addBuilding(bx + 20, bz - 16, 26, 28, h2 + 4, district);
        addBuilding(bx + 20, bz + 16, 26, 28, h1 - 3, district);
      } else if (alleyDir === 'EW') {
        // East-West Bike-Only Shortcut Alley at z = bz
        const alleyMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 74.2), alleyMat);
        alleyMesh.rotation.x = -Math.PI / 2;
        alleyMesh.rotation.z = Math.PI / 2;
        alleyMesh.position.set(bx, 0.27, bz);
        scene.add(alleyMesh);

        alleyRects.push({ x: bx - 37, z: bz - 3.6, w: 74, d: 7.2 });

        addBollard(bx - 36.2, bz - 2.3);
        addBollard(bx - 36.2, bz + 2.3);
        addBollard(bx + 36.2, bz - 2.3);
        addBollard(bx + 36.2, bz + 2.3);

        const h1 = district === 'downtown' ? 30 : district === 'tech' ? 22 : 14;
        const h2 = district === 'downtown' ? 20 : district === 'tech' ? 16 : 11;
        addBuilding(bx - 16, bz - 20, 28, 26, h1, district);
        addBuilding(bx + 16, bz - 20, 28, 26, h2, district);
        addBuilding(bx - 16, bz + 20, 28, 26, h2 + 5, district);
        addBuilding(bx + 16, bz + 20, 28, 26, h1 - 4, district);
      } else {
        // Regular 4-building block or Riverside park
        if (bx === 90 && bz === 90) {
          // Riverside Park plaza with muted turf, stone plaza & benches
          const park = new THREE.Mesh(new THREE.BoxGeometry(62, 0.34, 62), parkMat);
          park.position.set(bx, 0.14, bz);
          park.receiveShadow = true;
          scene.add(park);

          const plaza = new THREE.Mesh(new THREE.BoxGeometry(28, 0.38, 28), plazaMat);
          plaza.position.set(bx, 0.16, bz);
          plaza.receiveShadow = true;
          scene.add(plaza);

          addTree(bx - 20, bz - 20);
          addTree(bx + 20, bz - 20);
          addTree(bx - 20, bz + 20);
          addTree(bx + 20, bz + 20);
          addBench(bx - 9, bz, Math.PI / 2);
          addBench(bx + 9, bz, -Math.PI / 2);
          addBench(bx, bz - 9, 0);
          addBuilding(bx, bz, 12, 12, 9, 'riverside');
        } else {
          const baseH = district === 'downtown' ? 34 : district === 'tech' ? 25 : district === 'riverside' ? 20 : 14;
          addBuilding(bx - 17, bz - 17, 28, 28, baseH + Math.random() * 14, district);
          addBuilding(bx + 17, bz - 17, 28, 28, baseH * 0.8 + Math.random() * 10, district);
          addBuilding(bx - 17, bz + 17, 28, 28, baseH * 0.75 + Math.random() * 12, district);
          addBuilding(bx + 17, bz + 17, 28, 28, baseH * 0.9 + Math.random() * 10, district);
        }
      }
    });
  });

  // Curated Pickup / Drop-Off Spots across all 4 districts
  const spotDefs = [
    { x: -127, z: -90, sideX: -123.5, sideZ: -90, label: 'Downtown North', district: 'Downtown' },
    { x: -53, z: -90, sideX: -56.5, sideZ: -90, label: 'Metro Tower', district: 'Downtown' },
    { x: -90, z: -37, sideX: -90, sideZ: -33.5, label: 'Central Plaza', district: 'Downtown' },
    { x: -37, z: -45, sideX: -33.5, sideZ: -45, label: 'Financial Gate', district: 'Downtown' },

    { x: -127, z: 90, sideX: -123.5, sideZ: 90, label: 'Spice Bazaar', district: 'Market Square' },
    { x: -53, z: 90, sideX: -56.5, sideZ: 90, label: 'Market Arch', district: 'Market Square' },
    { x: -90, z: 37, sideX: -90, sideZ: 33.5, label: 'Street Food Hub', district: 'Market Square' },
    { x: -37, z: 90, sideX: -33.5, sideZ: 90, label: 'South Station', district: 'Market Square' },

    { x: 53, z: -90, sideX: 56.5, sideZ: -90, label: 'Cyber Campus', district: 'Tech Park' },
    { x: 127, z: -90, sideX: 123.5, sideZ: -90, label: 'Quantum Lab', district: 'Tech Park' },
    { x: 90, z: -37, sideX: 90, sideZ: -33.5, label: 'Innovation Way', district: 'Tech Park' },
    { x: 37, z: -90, sideX: 33.5, sideZ: -90, label: 'Data Center', district: 'Tech Park' },

    { x: 53, z: 90, sideX: 56.5, sideZ: 90, label: 'Riverside Park', district: 'Riverside' },
    { x: 127, z: 90, sideX: 123.5, sideZ: 90, label: 'Harbor Pier', district: 'Riverside' },
    { x: 90, z: 37, sideX: 90, sideZ: 33.5, label: 'Boardwalk Cafe', district: 'Riverside' },
    { x: 37, z: 90, sideX: 33.5, sideZ: 90, label: 'Marina Promenade', district: 'Riverside' },
  ];
  taxiSpots.push(...spotDefs);

  // 2x Surge Hot Zones
  const surgePositions = [
    { x: -90, z: 45, label: 'Market Surge 2x' },
    { x: 45, z: -45, label: 'Tech Surge 2x' },
  ];
  surgePositions.forEach((sp) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(9.5, 11.5, 32),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sp.x, 0.06, sp.z);
    scene.add(ring);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(9.5, 32),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.14 })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(sp.x, 0.05, sp.z);
    scene.add(disc);

    animatedProps.push({ ring, baseScale: 1 });
    surgeZones.push({ x: sp.x, z: sp.z, radius: 13, label: sp.label });
  });

  // AI Traffic Vehicles (12 vehicles across 4 types)
  const trafficVehicles = spawnTraffic(scene, contactShadowTex);

  return {
    buildingColliders,
    alleyRects,
    taxiSpots,
    surgeZones,
    trafficVehicles,
    update(dt, elapsed) {
      animatedProps.forEach((p, i) => {
        const s = 1 + Math.sin(elapsed * 3.5 + i) * 0.07;
        p.ring.scale.set(s, s, 1);
      });
      clouds.forEach((c) => {
        c.group.position.x += c.speed * dt;
        if (c.group.position.x > 240) c.group.position.x = -240;
      });
      updateTraffic(trafficVehicles, dt);
    },
  };
}

function createTrafficMesh(type, contactShadowTex) {
  const group = new THREE.Group();
  const colors = {
    sedan: [0x3b82f6, 0xef4444, 0x10b981, 0xf59e0b, 0x8b5cf6],
    bus: [0xfacc15, 0x0284c7],
    van: [0xf8fafc, 0x64748b],
    tuktuk: [0x22c55e, 0xf97316],
  };
  const palette = colors[type] || colors.sedan;
  const bodyColor = palette[Math.floor(Math.random() * palette.length)];
  const bodyMat = new THREE.MeshLambertMaterial({ color: bodyColor });
  const glassMat = new THREE.MeshPhongMaterial({ color: 0x0f172a, shininess: 90, specular: 0x38bdf8 });
  const bumperMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const hubMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  let w = 2.1;
  let l = 4.4;

  if (type === 'bus') {
    w = 2.5;
    l = 7.6;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 2.5, l), bodyMat);
    body.position.y = 1.65;
    body.castShadow = true;
    group.add(body);

    // Front & side tinted windows
    const frontWin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.95, 0.1), glassMat);
    frontWin.position.set(0, 2.15, l / 2 + 0.02);
    group.add(frontWin);

    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.85, l * 0.84), glassMat);
    sideWin.position.set(0, 2.15, -0.1);
    group.add(sideWin);
  } else if (type === 'van') {
    w = 2.2;
    l = 5.0;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 1.9, l), bodyMat);
    body.position.y = 1.35;
    body.castShadow = true;
    group.add(body);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(w - 0.25, 0.72, 0.12), glassMat);
    windshield.position.set(0, 1.75, l / 2 + 0.02);
    group.add(windshield);

    const sideCab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.65, 1.2), glassMat);
    sideCab.position.set(0, 1.75, l * 0.25);
    group.add(sideCab);
  } else if (type === 'tuktuk') {
    w = 1.5;
    l = 2.8;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, l), bodyMat);
    body.position.y = 0.88;
    body.castShadow = true;
    group.add(body);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.25, l * 0.86), bumperMat);
    canopy.position.set(0, 1.9, -0.1);
    group.add(canopy);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(w - 0.24, 0.58, 0.08), glassMat);
    windshield.position.set(0, 1.5, l / 2 - 0.15);
    group.add(windshield);
  } else {
    // Sedan
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, 0.78, l), bodyMat);
    chassis.position.y = 0.74;
    chassis.castShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.34, 0.68, l * 0.52), bodyMat);
    cabin.position.set(0, 1.42, -0.15);
    cabin.castShadow = true;
    group.add(cabin);

    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(w - 0.28, 0.5, l * 0.46), glassMat);
    glassBand.position.set(0, 1.42, -0.15);
    group.add(glassBand);
  }

  // Front & rear bumpers
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.24, 0.18), bumperMat);
  fBump.position.set(0, 0.46, l / 2 + 0.04);
  const rBump = fBump.clone();
  rBump.position.z = -l / 2 - 0.04;
  group.add(fBump, rBump);

  // Headlights & Taillights
  const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, 0.1), headMat);
  hl1.position.set(-w * 0.32, 0.72, l / 2 + 0.04);
  const hl2 = hl1.clone();
  hl2.position.x = w * 0.32;
  group.add(hl1, hl2);

  const tl1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.1), tailMat);
  tl1.position.set(-w * 0.32, 0.75, -l / 2 - 0.04);
  const tl2 = tl1.clone();
  tl2.position.x = w * 0.32;
  group.add(tl1, tl2);

  // Wheels + wheel wells
  const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.32, 8);
  hubGeo.rotateZ(Math.PI / 2);
  const wz = l * 0.32;
  const wx = w * 0.48;
  [
    [-wx, 0.4, wz],
    [wx, 0.4, wz],
    [-wx, 0.4, -wz],
    [wx, 0.4, -wz],
  ].forEach(([x, y, z]) => {
    const wh = new THREE.Mesh(wheelGeo, wheelMat);
    wh.position.set(x, y, z);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.set(x, y, z);
    group.add(wh, hub);
  });

  // Ground contact shadow plane
  if (contactShadowTex) {
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.85, l + 1.0),
      new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.035;
    group.add(shadowPlane);
  }

  return { group, halfW: w / 2, halfL: l / 2 };
}

function spawnTraffic(scene, contactShadowTex) {
  const types = ['sedan', 'van', 'bus', 'tuktuk', 'sedan', 'sedan', 'van', 'tuktuk', 'sedan', 'bus', 'sedan', 'van'];
  const vehicles = [];

  types.forEach((type, idx) => {
    const { group, halfW, halfL } = createTrafficMesh(type, contactShadowTex);
    const axis = idx % 2 === 0 ? 'NS' : 'EW';
    const roadCoord = ROAD_CENTERS[idx % ROAD_CENTERS.length];
    const dir = idx % 4 < 2 ? 1 : -1;
    const laneOffset = 4.0;
    const startPos = -110 + ((idx * 37) % 220);

    let x, z, dirX, dirZ;
    if (axis === 'NS') {
      x = roadCoord + (dir > 0 ? -laneOffset : laneOffset);
      z = startPos;
      dirX = 0;
      dirZ = dir;
    } else {
      x = startPos;
      z = roadCoord + (dir > 0 ? laneOffset : -laneOffset);
      dirX = dir;
      dirZ = 0;
    }

    group.position.set(x, 0, z);
    group.rotation.y = Math.atan2(dirX, dirZ);
    scene.add(group);

    const baseSpeed = type === 'bus' ? 11 : type === 'tuktuk' ? 14 : 16 + (idx % 3) * 2;
    vehicles.push({
      mesh: group,
      type,
      x,
      z,
      dirX,
      dirZ,
      baseSpeed,
      speed: baseSpeed,
      halfW,
      halfL,
      radius: Math.max(halfW, halfL),
      nearMissCooldown: 0,
    });
  });

  return vehicles;
}

function updateTraffic(vehicles, dt) {
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (v.nearMissCooldown > 0) {
      v.nearMissCooldown = Math.max(0, v.nearMissCooldown - dt);
    }

    // Simple forward spacing check
    let targetSpeed = v.baseSpeed;
    for (let j = 0; j < vehicles.length; j++) {
      if (i === j) continue;
      const o = vehicles[j];
      const dx = o.x - v.x;
      const dz = o.z - v.z;
      const forward = dx * v.dirX + dz * v.dirZ;
      const lateral = Math.abs(dx * -v.dirZ + dz * v.dirX);
      if (forward > 0 && forward < 14 && lateral < 2.6) {
        targetSpeed = Math.min(targetSpeed, o.speed * 0.75);
      }
    }

    v.speed += (targetSpeed - v.speed) * Math.min(1, dt * 5);
    v.x += v.dirX * v.speed * dt;
    v.z += v.dirZ * v.speed * dt;

    // Wrap around city perimeter smoothly
    if (v.x > WORLD_LIMIT) v.x = -WORLD_LIMIT;
    if (v.x < -WORLD_LIMIT) v.x = WORLD_LIMIT;
    if (v.z > WORLD_LIMIT) v.z = -WORLD_LIMIT;
    if (v.z < -WORLD_LIMIT) v.z = WORLD_LIMIT;

    v.mesh.position.set(v.x, 0, v.z);
  }
}
