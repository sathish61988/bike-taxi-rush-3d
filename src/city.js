// Procedural Golden Hour 3D City, Elevated Overpass, Jump Ramps, Neon Storefronts & AI Traffic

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
    ctx.fillStyle = '#232730';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(8, 0, 4, h);
    ctx.fillRect(w - 12, 0, 4, h);
    ctx.fillStyle = '#f59e0b';
    for (let y = 10; y < h; y += 44) {
      ctx.fillRect(w / 2 - 5, y, 3, 24);
      ctx.fillRect(w / 2 + 2, y, 3, 24);
    }
  });
}

function createAlleyTexture() {
  return makeCanvasTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#18202c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(6, 0, 5, h);
    ctx.fillRect(w - 11, 0, 5, h);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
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
      downtown: { bg: '#1e293b', winOn: '#fde047', winWarm: '#fb923c', winOff: '#0f172a', trim: '#334155' },
      market: { bg: '#9a3412', winOn: '#fef08a', winWarm: '#fdba74', winOff: '#431407', trim: '#7c2d12' },
      tech: { bg: '#cbd5e1', winOn: '#38bdf8', winWarm: '#fef08a', winOff: '#334155', trim: '#64748b' },
      riverside: { bg: '#475569', winOn: '#fde68a', winWarm: '#fda4af', winOff: '#1e293b', trim: '#334155' },
    };
    const p = palettes[style] || palettes.downtown;
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = p.trim;
    for (let y = 0; y < h; y += 32) {
      ctx.fillRect(0, y, w, 4);
    }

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
        ctx.fillStyle = rnd > 0.55 ? p.winOn : rnd > 0.32 ? p.winWarm : p.winOff;
        ctx.fillRect(wx, wy, ww, wh);
      }
    }
  });
}

function createNeonSignTexture(text, bg, fg) {
  return makeCanvasTexture(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = fg;
    ctx.font = '900 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = bg;
    ctx.shadowBlur = 12;
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
}

function createContactShadowTexture() {
  return makeCanvasTexture(64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(9, 13, 22, 0.7)');
    grad.addColorStop(0.65, 'rgba(9, 13, 22, 0.28)');
    grad.addColorStop(1, 'rgba(9, 13, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

function createSunsetSkyDome(scene) {
  const tex = makeCanvasTexture(32, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#1e1b4b');
    grad.addColorStop(0.28, '#6d28d9');
    grad.addColorStop(0.54, '#db2777');
    grad.addColorStop(0.76, '#f97316');
    grad.addColorStop(0.92, '#fde047');
    grad.addColorStop(1.0, '#fef08a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;

  const skyGeo = new THREE.SphereGeometry(390, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(28, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false })
  );
  sunDisc.position.set(-280, 58, -140);
  sunDisc.lookAt(0, 0, 0);
  scene.add(sunDisc);

  const clouds = [];
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffedd5, transparent: true, opacity: 0.85, fog: false });
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(6 + (p % 2) * 3, 0), cloudMat);
      puff.position.set((p - 1) * 6.5, (p % 2) * 1.6, (p % 3 - 1) * 2.5);
      puff.scale.set(1.4, 0.65, 1.0);
      cg.add(puff);
    }
    const angle = (i / 16) * Math.PI * 2;
    const dist = 125 + (i % 4) * 38;
    cg.position.set(Math.cos(angle) * dist, 74 + (i % 3) * 12, Math.sin(angle) * dist);
    scene.add(cg);
    clouds.push({ group: cg, speed: 1.5 + (i % 4) * 0.4 });
  }
  return clouds;
}

function getDistrict(bx, bz) {
  if (bx <= 0 && bz <= 0) return 'downtown';
  if (bx <= 0 && bz > 0) return 'market';
  if (bx > 0 && bz <= 0) return 'tech';
  return 'riverside';
}

export function buildCity(scene) {
  const buildingColliders = [];
  const alleyRects = [];
  const taxiSpots = [];
  const surgeZones = [];
  const ramps = [];
  const collectibles = [];
  const animatedProps = [];
  const signalHeads = [];

  const clouds = createSunsetSkyDome(scene);
  const contactShadowTex = createContactShadowTexture();

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(540, 540),
    new THREE.MeshLambertMaterial({ color: 0x334155 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  scene.add(ground);

  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 540),
    new THREE.MeshPhongMaterial({
      color: 0x0369a1,
      emissive: 0xf97316,
      emissiveIntensity: 0.14,
      shininess: 100,
    })
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(215, -0.02, 0);
  scene.add(river);

  const seawall = new THREE.Mesh(
    new THREE.BoxGeometry(3, 1.4, 360),
    new THREE.MeshLambertMaterial({ color: 0x64748b })
  );
  seawall.position.set(168, 0.5, 0);
  scene.add(seawall);

  const roadTexV = createRoadTexture();
  roadTexV.repeat.set(1, 20);
  const roadTexH = createRoadTexture();
  roadTexH.repeat.set(1, 20);

  const roadMatV = new THREE.MeshLambertMaterial({ map: roadTexV });
  const roadMatH = new THREE.MeshLambertMaterial({ map: roadTexH });

  ROAD_CENTERS.forEach((coord) => {
    const rNS = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 340), roadMatV);
    rNS.rotation.x = -Math.PI / 2;
    rNS.position.set(coord, 0.01, 0);
    rNS.receiveShadow = true;
    scene.add(rNS);

    const rEW = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 340), roadMatH);
    rEW.rotation.x = -Math.PI / 2;
    rEW.rotation.z = Math.PI / 2;
    rEW.position.set(0, 0.015, coord);
    rEW.receiveShadow = true;
    scene.add(rEW);
  });

  const interMat = new THREE.MeshLambertMaterial({ color: 0x232730 });
  const stripeMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });

  ROAD_CENTERS.forEach((rx, ix) => {
    ROAD_CENTERS.forEach((rz, iz) => {
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH + 0.5, ROAD_WIDTH + 0.5), interMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(rx, 0.02, rz);
      scene.add(patch);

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

      if ((ix === 1 || ix === 2) && (iz === 1 || iz === 2)) {
        const sg = new THREE.Group();
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 5.4, 6), poleMat);
        post.position.y = 2.7;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.14), poleMat);
        arm.position.set(-1.3, 5.2, 0);
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.1, 0.36), poleMat);
        box.position.set(-2.2, 4.9, 0);
        const lightMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lightMat);
        bulb.position.set(-2.2, 4.7, 0.18);
        sg.add(post, arm, box, bulb);
        sg.position.set(rx + 8.6, 0, rz + 8.6);
        scene.add(sg);
        signalHeads.push(lightMat);
      }
    });
  });

  // Elevated Highway Overpass along Z = 45
  const overpass = {
    minX: -62,
    maxX: 62,
    minZ: 40.5,
    maxZ: 49.5,
    deckY: 4.6,
    rampLen: 26,
  };
  buildOverpass(scene, overpass);

  const facadeMats = {
    downtown: new THREE.MeshLambertMaterial({ map: createBuildingTexture('downtown') }),
    market: new THREE.MeshLambertMaterial({ map: createBuildingTexture('market') }),
    tech: new THREE.MeshLambertMaterial({ map: createBuildingTexture('tech') }),
    riverside: new THREE.MeshLambertMaterial({ map: createBuildingTexture('riverside') }),
  };

  const roofMats = {
    downtown: new THREE.MeshLambertMaterial({ color: 0x0f172a }),
    market: new THREE.MeshLambertMaterial({ color: 0x7c2d12 }),
    tech: new THREE.MeshLambertMaterial({ color: 0x0284c7 }),
    riverside: new THREE.MeshLambertMaterial({ color: 0x334155 }),
  };

  const neonSigns = {
    downtown: new THREE.MeshBasicMaterial({ map: createNeonSignTexture('METRO', '#38bdf8', '#7dd3fc') }),
    market: new THREE.MeshBasicMaterial({ map: createNeonSignTexture('CAFE', '#f59e0b', '#fde047') }),
    tech: new THREE.MeshBasicMaterial({ map: createNeonSignTexture('TECH', '#06b6d4', '#22d3ee') }),
    riverside: new THREE.MeshBasicMaterial({ map: createNeonSignTexture('MARKET', '#ec4899', '#f9a8d4') }),
  };

  const awningColors = [0xef4444, 0xf59e0b, 0x0ea5e9, 0x10b981];
  const sidewalkMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const curbMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const parkMat = new THREE.MeshLambertMaterial({ color: 0x4d7c4f });
  const plazaMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  const alleyMat = new THREE.MeshLambertMaterial({ map: createAlleyTexture() });
  const bollardMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  const bollardStripeMat = new THREE.MeshLambertMaterial({ color: 0x111827 });
  const benchWoodMat = new THREE.MeshLambertMaterial({ color: 0x92400e });
  const planterMat = new THREE.MeshLambertMaterial({ color: 0x78716c });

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

    const storeBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.25, 3.2, d + 0.25),
      new THREE.MeshLambertMaterial({ color: 0x0f172a })
    );
    storeBand.position.set(x, 1.6, z);
    scene.add(storeBand);

    const awningColor = awningColors[Math.abs(Math.round(x + z)) % awningColors.length];
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.72, 0.35, 1.4),
      new THREE.MeshLambertMaterial({ color: awningColor })
    );
    awning.position.set(x, 3.35, z + d / 2 + 0.55);
    awning.rotation.x = 0.22;
    scene.add(awning);

    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.4), neonSigns[district]);
    sign.position.set(x, 4.45, z + d / 2 + 0.22);
    scene.add(sign);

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
      new THREE.CylinderGeometry(0.24, 0.4, 2.5, 7),
      new THREE.MeshLambertMaterial({ color: 0x78350f })
    );
    trunk.position.set(x, 1.25, z);
    trunk.castShadow = true;
    scene.add(trunk);

    const foliageColors = [0x3f6212, 0x4d7c0f, 0x65a30d];
    [
      { r: 2.1, h: 2.2, y: 2.8, c: foliageColors[0] },
      { r: 1.65, h: 2.0, y: 4.0, c: foliageColors[1] },
      { r: 1.1, h: 1.7, y: 5.1, c: foliageColors[2] },
    ].forEach((tier) => {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(tier.r, tier.h, 7),
        new THREE.MeshLambertMaterial({ color: tier.c })
      );
      cone.position.set(x, tier.y, z);
      cone.castShadow = true;
      scene.add(cone);
    });
  };

  const addStreetLight = (x, z, rotY = 0) => {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.4, 6), poleMat);
    pole.position.y = 3.2;
    group.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.14), poleMat);
    arm.position.set(0.85, 6.3, 0);
    group.add(arm);

    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.2, 0.34),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    bulb.position.set(1.55, 6.18, 0);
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

  const addBusShelter = (x, z, rotY = 0) => {
    const g = new THREE.Group();
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.15, 1.8),
      new THREE.MeshLambertMaterial({ color: 0x0ea5e9 })
    );
    roof.position.y = 2.6;
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 2.4, 0.12),
      new THREE.MeshPhongMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45 })
    );
    back.position.set(0, 1.35, -0.75);
    const adBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 2.3, 1.5),
      neonSigns.tech
    );
    adBox.position.set(1.9, 1.35, 0);
    g.add(roof, back, adBox);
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
      new THREE.ConeGeometry(0.95, 1.1, 6),
      new THREE.MeshLambertMaterial({ color: 0x4d7c0f })
    );
    shrub.position.set(x, 1.35, z);
    scene.add(shrub);
  };

  BLOCK_CENTERS.forEach((bx) => {
    BLOCK_CENTERS.forEach((bz) => {
      const district = getDistrict(bx, bz);
      const alleyDir = alleyBlocks.get(`${bx},${bz}`);

      const curb = new THREE.Mesh(new THREE.BoxGeometry(74.6, 0.2, 74.6), curbMat);
      curb.position.set(bx, 0.08, bz);
      curb.receiveShadow = true;
      scene.add(curb);

      const sw = new THREE.Mesh(new THREE.BoxGeometry(73.6, 0.22, 73.6), sidewalkMat);
      sw.position.set(bx, 0.18, bz);
      sw.receiveShadow = true;
      scene.add(sw);

      addStreetLight(bx - 35, bz - 35, Math.PI * 0.25);
      addStreetLight(bx + 35, bz + 35, -Math.PI * 0.75);
      addTree(bx - 34, bz + 34);
      addTree(bx + 34, bz - 34);
      addPlanter(bx - 33.5, bz - 28);
      if ((bx + bz) % 180 === 0) addBusShelter(bx, bz + 34.8, 0);

      if (alleyDir === 'NS') {
        const alleyMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 74.2), alleyMat);
        alleyMesh.rotation.x = -Math.PI / 2;
        alleyMesh.position.set(bx, 0.27, bz);
        scene.add(alleyMesh);
        alleyRects.push({ x: bx - 3.6, z: bz - 37, w: 7.2, d: 74 });

        addBollard(bx - 2.3, bz - 36.2);
        addBollard(bx + 2.3, bz - 36.2);
        addBollard(bx - 2.3, bz + 36.2);
        addBollard(bx + 2.3, bz + 36.2);

        const h1 = district === 'downtown' ? 32 : district === 'tech' ? 24 : 15;
        const h2 = district === 'downtown' ? 24 : district === 'tech' ? 18 : 12;
        addBuilding(bx - 20, bz - 16, 26, 28, h1, district);
        addBuilding(bx - 20, bz + 16, 26, 28, h2, district);
        addBuilding(bx + 20, bz - 16, 26, 28, h2 + 4, district);
        addBuilding(bx + 20, bz + 16, 26, 28, h1 - 3, district);
      } else if (alleyDir === 'EW') {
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
      } else if (bx === 90 && bz === 90) {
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
        addBuilding(bx, bz, 12, 12, 9, 'riverside');
      } else {
        const baseH = district === 'downtown' ? 34 : district === 'tech' ? 25 : district === 'riverside' ? 20 : 14;
        addBuilding(bx - 17, bz - 17, 28, 28, baseH + Math.random() * 14, district);
        addBuilding(bx + 17, bz - 17, 28, 28, baseH * 0.8 + Math.random() * 10, district);
        addBuilding(bx - 17, bz + 17, 28, 28, baseH * 0.75 + Math.random() * 12, district);
        addBuilding(bx + 17, bz + 17, 28, 28, baseH * 0.9 + Math.random() * 10, district);
      }
    });
  });

  // Jump Ramps
  const rampSpecs = [
    { x: -45, z: -90, dirX: 0, dirZ: 1, type: 'construction' },
    { x: 45, z: -90, dirX: 0, dirZ: -1, type: 'truck' },
    { x: -90, z: -45, dirX: 1, dirZ: 0, type: 'construction' },
    { x: 90, z: -45, dirX: -1, dirZ: 0, type: 'truck' },
    { x: -45, z: 90, dirX: 0, dirZ: -1, type: 'truck' },
    { x: 45, z: 90, dirX: 0, dirZ: 1, type: 'construction' },
  ];
  rampSpecs.forEach((rs) => {
    buildJumpRamp(scene, rs);
    ramps.push({ ...rs, halfW: 2.3, halfL: 3.4, height: 2.2 });
  });

  // Collectible Golden Cash Rings & Blue Nitro Orbs
  const ringDefs = [
    { x: -45, z: -83, y: 3.6, type: 'cash' },
    { x: 45, z: -97, y: 3.6, type: 'nitro' },
    { x: -83, z: -45, y: 3.6, type: 'cash' },
    { x: 83, z: -45, y: 3.6, type: 'nitro' },
    { x: -45, z: 83, y: 3.6, type: 'cash' },
    { x: 45, z: 97, y: 3.6, type: 'nitro' },
    { x: 0, z: 45, y: 5.8, type: 'cash' },
    { x: -90, z: 0, y: 1.4, type: 'nitro' },
    { x: 90, z: 0, y: 1.4, type: 'cash' },
    { x: 0, z: -90, y: 1.4, type: 'cash' },
  ];
  ringDefs.forEach((rd) => {
    const isCash = rd.type === 'cash';
    const mesh = isCash
      ? new THREE.Mesh(
          new THREE.TorusGeometry(0.95, 0.18, 8, 18),
          new THREE.MeshBasicMaterial({ color: 0xfacc15 })
        )
      : new THREE.Mesh(
          new THREE.OctahedronGeometry(0.75, 0),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
    mesh.position.set(rd.x, rd.y, rd.z);
    scene.add(mesh);
    collectibles.push({
      mesh,
      x: rd.x,
      y: rd.y,
      z: rd.z,
      type: rd.type,
      active: true,
      respawnTimer: 0,
    });
  });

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

  const surgePositions = [
    { x: -90, z: 45, label: 'Market Surge 2x' },
    { x: 45, z: -45, label: 'Tech Surge 2x' },
  ];
  surgePositions.forEach((sp) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(9.5, 11.5, 32),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(sp.x, 0.06, sp.z);
    scene.add(ring);
    animatedProps.push({ ring });
    surgeZones.push({ x: sp.x, z: sp.z, radius: 13, label: sp.label });
  });

  const trafficVehicles = spawnTraffic(scene, contactShadowTex);

  return {
    buildingColliders,
    alleyRects,
    taxiSpots,
    surgeZones,
    ramps,
    overpass,
    collectibles,
    trafficVehicles,
    contactShadowTex,
    getGroundHeight(x, z) {
      if (z >= overpass.minZ && z <= overpass.maxZ) {
        if (x >= overpass.minX && x <= overpass.maxX) {
          return overpass.deckY;
        }
        if (x >= overpass.minX - overpass.rampLen && x < overpass.minX) {
          return ((x - (overpass.minX - overpass.rampLen)) / overpass.rampLen) * overpass.deckY;
        }
        if (x > overpass.maxX && x <= overpass.maxX + overpass.rampLen) {
          return ((overpass.maxX + overpass.rampLen - x) / overpass.rampLen) * overpass.deckY;
        }
      }
      return 0;
    },
    update(dt, elapsed) {
      animatedProps.forEach((p, i) => {
        const s = 1 + Math.sin(elapsed * 3.5 + i) * 0.07;
        p.ring.scale.set(s, s, 1);
      });
      clouds.forEach((c) => {
        c.group.position.x += c.speed * dt;
        if (c.group.position.x > 250) c.group.position.x = -250;
      });
      const sigGreen = Math.floor(elapsed / 5) % 2 === 0;
      signalHeads.forEach((m, i) => {
        const on = i % 2 === 0 ? sigGreen : !sigGreen;
        m.color.setHex(on ? 0x22c55e : 0xef4444);
      });
      collectibles.forEach((c) => {
        if (c.active) {
          c.mesh.rotation.y += dt * 2.6;
          c.mesh.position.y = c.y + Math.sin(elapsed * 3.5 + c.x) * 0.22;
        } else {
          c.respawnTimer -= dt;
          if (c.respawnTimer <= 0) {
            c.active = true;
            c.mesh.visible = true;
          }
        }
      });
      updateTraffic(trafficVehicles, dt);
    },
  };
}

function buildOverpass(scene, ov) {
  const deckMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const railMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
  const pillarMat = new THREE.MeshLambertMaterial({ color: 0x475569 });

  const spanW = ov.maxX - ov.minX;
  const spanD = ov.maxZ - ov.minZ;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.7, spanD), deckMat);
  deck.position.set((ov.minX + ov.maxX) / 2, ov.deckY - 0.35, (ov.minZ + ov.maxZ) / 2);
  deck.castShadow = true;
  deck.receiveShadow = true;
  scene.add(deck);

  [-spanD / 2 + 0.2, spanD / 2 - 0.2].forEach((dz) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.75, 0.35), railMat);
    rail.position.set(0, ov.deckY + 0.38, (ov.minZ + ov.maxZ) / 2 + dz);
    scene.add(rail);
  });

  [-48, -18, 18, 48].forEach((px) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.2, ov.deckY, 2.2), pillarMat);
    p.position.set(px, ov.deckY / 2, (ov.minZ + ov.maxZ) / 2);
    p.castShadow = true;
    scene.add(p);
  });

  const rampSlope = Math.atan2(ov.deckY, ov.rampLen);
  const rampHyp = Math.hypot(ov.rampLen, ov.deckY);

  const westRamp = new THREE.Mesh(new THREE.BoxGeometry(rampHyp, 0.5, spanD), deckMat);
  westRamp.position.set(ov.minX - ov.rampLen / 2, ov.deckY / 2 - 0.22, (ov.minZ + ov.maxZ) / 2);
  westRamp.rotation.z = rampSlope;
  westRamp.receiveShadow = true;
  scene.add(westRamp);

  const eastRamp = new THREE.Mesh(new THREE.BoxGeometry(rampHyp, 0.5, spanD), deckMat);
  eastRamp.position.set(ov.maxX + ov.rampLen / 2, ov.deckY / 2 - 0.22, (ov.minZ + ov.maxZ) / 2);
  eastRamp.rotation.z = -rampSlope;
  eastRamp.receiveShadow = true;
  scene.add(eastRamp);
}

function buildJumpRamp(scene, rs) {
  const g = new THREE.Group();
  if (rs.type === 'truck') {
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.4, 2.4),
      new THREE.MeshLambertMaterial({ color: 0xe11d48 })
    );
    cab.position.set(0, 1.3, 3.2);
    cab.castShadow = true;
    g.add(cab);
  }
  const slope = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.32, 6.8),
    new THREE.MeshLambertMaterial({ color: 0xf59e0b })
  );
  slope.position.set(0, 1.05, 0);
  slope.rotation.x = -0.31;
  slope.castShadow = true;
  g.add(slope);

  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.36, 6.6),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  strip.position.set(0, 1.08, 0);
  strip.rotation.x = -0.31;
  g.add(strip);

  g.position.set(rs.x, 0, rs.z);
  g.rotation.y = Math.atan2(rs.dirX, rs.dirZ);
  scene.add(g);
}

export function createTrafficMesh(type, contactShadowTex) {
  const group = new THREE.Group();
  const colors = {
    sedan: [0x3b82f6, 0xef4444, 0x10b981, 0x8b5cf6],
    taxi: [0xfacc15],
    sport: [0xf43f5e, 0x06b6d4, 0xf97316],
    bus: [0x0284c7, 0xf59e0b],
    van: [0xf8fafc, 0x64748b],
    tuktuk: [0x22c55e, 0xf97316],
    suv: [0x090d16],
  };
  const palette = colors[type] || colors.sedan;
  const bodyColor = palette[Math.floor(Math.random() * palette.length)];
  const bodyMat = new THREE.MeshLambertMaterial({ color: bodyColor });
  const glassMat = new THREE.MeshPhongMaterial({ color: 0x0f172a, shininess: 100, specular: 0xfde047 });
  const bumperMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
  const hubMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  let w = 2.1;
  let l = 4.4;

  if (type === 'bus') {
    w = 2.5;
    l = 7.8;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 2.5, l), bodyMat);
    body.position.y = 1.65;
    body.castShadow = true;
    group.add(body);
    const frontWin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.95, 0.1), glassMat);
    frontWin.position.set(0, 2.15, l / 2 + 0.02);
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.85, l * 0.84), glassMat);
    sideWin.position.set(0, 2.15, -0.1);
    group.add(frontWin, sideWin);
  } else if (type === 'van' || type === 'suv') {
    w = 2.25;
    l = 5.0;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 1.9, l), bodyMat);
    body.position.y = 1.35;
    body.castShadow = true;
    group.add(body);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(w - 0.25, 0.72, 0.12), glassMat);
    windshield.position.set(0, 1.75, l / 2 + 0.02);
    const sideCab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.65, 1.4), glassMat);
    sideCab.position.set(0, 1.75, l * 0.2);
    group.add(windshield, sideCab);
    if (type === 'suv') {
      const siren = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.35), tailMat);
      siren.position.set(0, 2.4, 0.2);
      group.add(siren);
    }
  } else if (type === 'tuktuk') {
    w = 1.5;
    l = 2.8;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, l), bodyMat);
    body.position.y = 0.88;
    body.castShadow = true;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.25, l * 0.86), bumperMat);
    canopy.position.set(0, 1.9, -0.1);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(w - 0.24, 0.58, 0.08), glassMat);
    windshield.position.set(0, 1.5, l / 2 - 0.15);
    group.add(body, canopy, windshield);
  } else {
    const isSport = type === 'sport';
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, isSport ? 0.66 : 0.78, l), bodyMat);
    chassis.position.y = isSport ? 0.68 : 0.74;
    chassis.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.34, isSport ? 0.54 : 0.68, l * 0.52), bodyMat);
    cabin.position.set(0, isSport ? 1.24 : 1.42, -0.15);
    cabin.castShadow = true;
    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(w - 0.28, 0.46, l * 0.46), glassMat);
    glassBand.position.set(0, isSport ? 1.24 : 1.42, -0.15);
    group.add(chassis, cabin, glassBand);

    if (type === 'taxi') {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.35), headMat);
      sign.position.set(0, 1.85, -0.1);
      group.add(sign);
    }
  }

  const fBump = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.24, 0.18), bumperMat);
  fBump.position.set(0, 0.46, l / 2 + 0.04);
  const rBump = fBump.clone();
  rBump.position.z = -l / 2 - 0.04;
  group.add(fBump, rBump);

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

  const wheelMeshes = [];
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
    const wg = new THREE.Group();
    wg.add(new THREE.Mesh(wheelGeo, wheelMat));
    wg.add(new THREE.Mesh(hubGeo, hubMat));
    wg.position.set(x, y, z);
    group.add(wg);
    wheelMeshes.push(wg);
  });

  if (contactShadowTex) {
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.9, l + 1.0),
      new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.035;
    group.add(shadowPlane);
  }

  return { group, halfW: w / 2, halfL: l / 2, wheelMeshes };
}

function spawnTraffic(scene, contactShadowTex) {
  const types = [
    'taxi', 'van', 'bus', 'tuktuk', 'sport', 'sedan', 'van',
    'tuktuk', 'taxi', 'bus', 'sport', 'van', 'sedan', 'taxi',
  ];
  const vehicles = [];

  types.forEach((type, idx) => {
    const { group, halfW, halfL, wheelMeshes } = createTrafficMesh(type, contactShadowTex);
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

    const baseSpeed = type === 'bus' ? 11 : type === 'tuktuk' ? 14 : type === 'sport' ? 21 : 16 + (idx % 3) * 2;
    vehicles.push({
      mesh: group,
      wheelMeshes,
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

    if (v.x > WORLD_LIMIT) v.x = -WORLD_LIMIT;
    if (v.x < -WORLD_LIMIT) v.x = WORLD_LIMIT;
    if (v.z > WORLD_LIMIT) v.z = -WORLD_LIMIT;
    if (v.z < -WORLD_LIMIT) v.z = WORLD_LIMIT;

    v.mesh.position.set(v.x, 0, v.z);
    for (let w = 0; w < v.wheelMeshes.length; w++) {
      v.wheelMeshes[w].rotation.x += v.speed * dt * 2.4;
    }
  }
}
