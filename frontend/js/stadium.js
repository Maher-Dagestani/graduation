import * as THREE from '../vendor/three.module.js';

const GOLD = 0xD9AE4F;
const GOLD_BRIGHT = 0xF2CB72;
const GREEN = 0x0C3B2C;
const GREEN_DARK = 0x082219;
const CREAM = 0xF7ECD4;

const MALE_ORDER = ['CPG', 'CCH', 'CDB', 'KBS', 'CCM', 'CEP'];
const FEMALE_ORDER = ['CCM', 'CCH', 'CDB', 'KBS', 'CEP', 'CPG'];
const ZONE_COLORS = {
  CPG: 0x2C6E52, CCH: 0x33795B, CDB: 0x2A644C,
  KBS: 0x3B8263, CCM: 0x2F7357, CEP: 0x245E48,
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

function roundedShape(w, h, r) {
  const x = -w / 2, y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function roundedPath(w, h, r) {
  const s = roundedShape(w, h, r);
  const path = new THREE.Path();
  // Reverse the winding so it cuts a hole.
  const pts = s.getPoints(24).reverse();
  path.setFromPoints(pts);
  return path;
}

function canvasTexture(draw, w = 512, h = 320) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function pitchTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#2A8A57';
    ctx.fillRect(0, 0, w, h);
    const stripes = 10;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 ? '#237A4C' : '#2F915E';
      ctx.fillRect(0, (i * h) / stripes, w, h / stripes + 1);
    }
    ctx.strokeStyle = 'rgba(240,245,225,.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
    ctx.stroke();
  }, 640, 420);
}

function stageTexture() {
  return canvasTexture((ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0B2C21');
    g.addColorStop(1, '#05130E');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(226,174,62,.4)';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = '#F2CB72';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 150px Arial, sans-serif';
    ctx.fillText('57', w / 2, h / 2 - 14);
    ctx.fillStyle = 'rgba(252,244,228,.6)';
    ctx.font = '500 22px Arial, sans-serif';
    ctx.fillText('KFUPM · CLASS OF 2027', w / 2, h - 58);
  }, 640, 360);
}

function screenTexture() {
  return canvasTexture((ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0A2A20');
    g.addColorStop(0.5, '#17553E');
    g.addColorStop(1, '#0A2A20');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(242,203,114,.9)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 96px Arial, sans-serif';
    ctx.fillText('57', w / 2, h / 2);
    ctx.strokeStyle = 'rgba(242,203,114,.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, w - 24, h - 24);
  }, 360, 240);
}

export function createStadium(container, options = {}) {
  const opts = {
    mode: 'hero',
    auto: true,
    journey: null,
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    ...options,
  };
  const parent = container.closest('.stage-card, .map-card') || container;
  let disposed = false;
  let renderer, scene, camera, group, routeGroup, pin, routeCurve, routeDot, glowRing;
  let width = 1, height = 1, radius = 30, radiusTarget = 30;
  let az = -0.92, el = 0.53, dragAz = 0, dragEl = 0;
  let intro = 0, last = performance.now(), raf = 0, visible = true;
  let labels = [];
  let labelLayer;
  let mode = opts.mode;
  let userSeat = null;

  function fail(err) {
    console.warn('3D scene unavailable', err);
    parent.classList.remove('has3d');
    parent.classList.add('no3d');
    if (labelLayer) labelLayer.remove();
    const fallback = document.createElement('div');
    fallback.className = 'stage-fallback';
    fallback.innerHTML = fallbackSvg();
    parent.appendChild(fallback);
  }

  try {
    init();
  } catch (err) {
    fail(err);
    return { setMode() {}, reset() {}, dispose() {}, resize() {} };
  }

  function init() {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.2 : 1.8));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.32;
    renderer.shadowMap.enabled = innerWidth >= 700;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(renderer.domElement);

    labelLayer = document.createElement('div');
    labelLayer.className = 'map-labels';
    labelLayer.style.cssText = 'position:absolute;inset:0;z-index:4;pointer-events:none';
    container.appendChild(labelLayer);

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x06120d, 0.017);
    camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
    group = new THREE.Group();
    scene.add(group);

    buildEnvironment();
    buildGround();
    buildStands();
    buildPitch();
    buildStage();
    buildGates();
    buildLights();
    buildZones();
    buildFloodlights();
    userSeat = seatPosition(opts.journey);
    buildPin();
    setMode(mode, true);
    bindPointer();
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        entries.forEach(entry => { visible = entry.isIntersecting; });
      }, { threshold: 0.02 }).observe(container);
    }
    if (opts.reduced) {
      radius = radiusTarget;
      updateCamera(0);
      updateLabels();
      renderer.render(scene, camera);
      parent.classList.add('has3d');
    } else {
      radius = radiusTarget * 1.35;
      updateCamera(performance.now());
      renderer.render(scene, camera);
      parent.classList.add('has3d');
      raf = requestAnimationFrame(loop);
    }
  }

  function buildEnvironment() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x07150f);
    env.add(new THREE.Mesh(
      new THREE.SphereGeometry(30, 16, 8),
      new THREE.MeshBasicMaterial({ color: 0x0A1C14, side: THREE.BackSide })
    ));
    const panel = (color, x, y, z, w, h) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    panel(0xFFE2AE, 8, 14, 8, 12, 6);
    panel(0xD9AE4F, -10, 5, -8, 8, 4);
    panel(0xBFD9C9, 6, 4, -10, 8, 3);
    scene.environment = pmrem.fromScene(env, 0.03).texture;
  }

  function buildGround() {
    const geo = new THREE.ExtrudeGeometry(roundedShape(25.5, 16.4, 3.2), {
      depth: 0.28, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 24,
    });
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0x06160F, roughness: 0.86, metalness: 0.1 });
    const plinth = new THREE.Mesh(geo, mat);
    plinth.position.y = -0.55;
    plinth.receiveShadow = true;
    group.add(plinth);
  }

  function buildStands() {
    const tiers = [
      { w: 18.2, h: 11.6, iw: 13.2, ih: 8.2, y: 0.12, color: 0x1A4C38 },
      { w: 20.1, h: 12.8, iw: 13.9, ih: 8.7, y: 0.57, color: 0x174431 },
      { w: 22.0, h: 14.0, iw: 14.6, ih: 9.2, y: 1.02, color: 0x123A29 },
    ];
    for (const tier of tiers) {
      const shape = roundedShape(tier.w, tier.h, 2.8);
      shape.holes.push(roundedPath(tier.iw, tier.ih, 2.2));
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.42, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 20,
      });
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: tier.color, roughness: 0.72, metalness: 0.28, envMapIntensity: 0.7,
      }));
      mesh.position.y = tier.y;
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      group.add(mesh);
      // gold tier rim
      const pts = roundedShape(tier.iw, tier.ih, 2.2).getPoints(80).map(p => new THREE.Vector3(p.x, tier.y + 0.44, -p.y));
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.38 })
      );
      group.add(line);
      // stepped row hints
      for (const inset of [0.45, 0.9]) {
        const innerW = tier.iw + inset * 2;
        const innerH = tier.ih + inset * 1.4;
        if (innerW < tier.w - 0.4 && innerH < tier.h - 0.4) {
          const rowPts = roundedShape(innerW, innerH, 2.2).getPoints(70).map(p => new THREE.Vector3(p.x, tier.y + 0.44, -p.y));
          group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(rowPts), new THREE.LineBasicMaterial({ color: 0xE8D8B0, transparent: true, opacity: 0.10 })));
        }
      }
    }
    // outer parapet — a ring, never a solid slab over the pitch
    const parapetShape = roundedShape(23.6, 15.2, 3);
    parapetShape.holes.push(roundedPath(21.8, 13.4, 2.6));
    const wallGeo = new THREE.ExtrudeGeometry(parapetShape, {
      depth: 0.5, bevelEnabled: false, curveSegments: 16,
    });
    wallGeo.rotateX(-Math.PI / 2);
    const wall = new THREE.Mesh(wallGeo, new THREE.MeshStandardMaterial({ color: 0x0A241A, roughness: 0.75, metalness: 0.2 }));
    wall.position.y = 1.44;
    group.add(wall);
      // concrete ring beneath the stands — keep it below the pitch so it never hides the field
      const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 13.8, .16, 8, 1), new THREE.MeshStandardMaterial({ color: 0x143B2C, roughness: .8 }));
      baseRing.position.y = -0.22;
      baseRing.scale.set(1.28, 1, .85);
      baseRing.receiveShadow = true;
      group.add(baseRing);
  }

  function buildPitch() {
    const geo = new THREE.ShapeGeometry(roundedShape(13.0, 8.0, 1.2), 24);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: pitchTexture(), color: 0xffffff, toneMapped: false, side: THREE.DoubleSide,
    });
    const pitch = new THREE.Mesh(geo, mat);
    pitch.position.y = 0.03;
    pitch.receiveShadow = true;
    group.add(pitch);

    // white touchlines
    const shape = roundedShape(13.0, 8.0, 1.2);
    const pts = shape.getPoints(80).map(p => new THREE.Vector3(p.x, 0.045, -p.y));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xF3EFDF, transparent: true, opacity: 0.42 })));
    // halfway line + centre circle
    const mid = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 7.7), new THREE.MeshBasicMaterial({ color: 0xF3EFDF, transparent: true, opacity: 0.25 }));
    mid.rotation.x = -Math.PI / 2;
    mid.position.set(0, 0.05, 0);
    group.add(mid);
    const circle = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.08, 48), new THREE.MeshBasicMaterial({ color: 0xF3EFDF, transparent: true, opacity: 0.25 }));
    circle.rotation.x = -Math.PI / 2;
    circle.position.set(0, 0.05, 0);
    group.add(circle);
  }

  function buildStage() {
    const stageMat = new THREE.MeshStandardMaterial({ color: 0x0A2018, roughness: 0.55, metalness: 0.35, envMapIntensity: 0.9 });
    const platform = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.4, 4.5), stageMat);
    platform.position.set(-5.72, 0.22, 0);
    platform.castShadow = true; platform.receiveShadow = true;
    group.add(platform);

    const back = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.25, 4.6), stageMat);
    back.position.set(-6.38, 1.32, 0);
    back.castShadow = true;
    group.add(back);

    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(4.15, 1.92),
      new THREE.MeshBasicMaterial({ map: stageTexture(), toneMapped: false })
    );
    face.rotation.y = Math.PI / 2;
    face.position.set(-6.26, 1.38, 0);
    group.add(face);

    for (const y of [0.31, 2.4]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 4.7), new THREE.MeshStandardMaterial({ color: GOLD, metalness: .8, roughness: .25 }));
      bar.position.set(-6.25, y + 0.15, 0);
      group.add(bar);
    }

    // stage steps + carpet
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.0), new THREE.MeshStandardMaterial({ color: 0x0B5B42, roughness: 0.9 }));
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(-4.75, 0.055, 0);
    group.add(carpet);
    for (let i = 0; i < 3; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12 * (i + 1), 2.2), stageMat);
      step.position.set(-5.02 - i * 0.18, 0.06 + 0.06 * i, 0);
      group.add(step);
    }

    // two ceremony screens
    for (const side of [-1, 1]) {
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(2.0, 1.2),
        new THREE.MeshBasicMaterial({ map: screenTexture(), toneMapped: false })
      );
      screen.position.set(-2.8, 1.42, side * 4.22);
      screen.rotation.y = side > 0 ? Math.PI : 0;
      group.add(screen);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.38, 0.06), new THREE.MeshStandardMaterial({ color: 0x071810, metalness: .5, roughness: .4 }));
      frame.position.set(-2.8, 1.42, side * 4.19);
      group.add(frame);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.025, 0.07), new THREE.MeshStandardMaterial({ color: GOLD, metalness: .8, roughness: .3 }));
      rim.position.set(-2.8, 2.12, side * 4.2);
      group.add(rim);
    }
  }

  function buildGates() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x123D2D, roughness: .55, metalness: .45 });
    const gates = [
      { id: '3', name: 'البوابة الشرقية', x: 6.85, z: 0, ry: Math.PI / 2 },
      { id: '1', name: 'البوابة الغربية', x: -6.85, z: 0, ry: Math.PI / 2 },
      { id: '2', name: 'البوابة الشمالية', x: 0, z: -4.65, ry: 0 },
      { id: '4', name: 'البوابة الجنوبية', x: 0, z: 4.65, ry: 0 },
    ];
    for (const gate of gates) {
      const g = new THREE.Group();
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(.12, .9, .12), mat);
        post.position.set(s * .5, .45, 0);
        g.add(post);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.15, .12, .18), mat);
      top.position.y = .93;
      g.add(top);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(1.12, .025, .12), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .65 }));
      glow.position.y = .99;
      g.add(glow);
      g.position.set(gate.x, 0, gate.z);
      g.rotation.y = gate.ry;
      group.add(g);
    }
  }

  function buildLights() {
    const key = new THREE.DirectionalLight(0xFFE6C2, 4.2);
    key.position.set(9, 14, 8);
    key.castShadow = innerWidth >= 700;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -12; key.shadow.camera.right = 12;
    key.shadow.camera.top = 10; key.shadow.camera.bottom = -10;
    key.shadow.camera.near = 1; key.shadow.camera.far = 40;
    key.shadow.bias = -0.0005;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xD9AE4F, 2.6);
    rim.position.set(-10, 4, -9);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0x9ECFC1, 1.2);
    fill.position.set(-3, 5, 10);
    scene.add(fill);
    scene.add(new THREE.HemisphereLight(0x5B9C7C, 0x07140E, 2.0));
    scene.add(new THREE.AmbientLight(0xB9D3C1, 0.55));
    const stageLight = new THREE.PointLight(0xFFDFA3, 14, 7, 2);
    stageLight.position.set(-4.8, 2.3, 0);
    scene.add(stageLight);
  }

  function buildZones() {
    const info = opts.journey?.profile?.seat;
    const codes = new Set([
      ...MALE_ORDER.map(c => `${c}-MB`), ...MALE_ORDER.map(c => `${c}-MG`),
      ...FEMALE_ORDER.map(c => `${c}-FB`), ...FEMALE_ORDER.map(c => `${c}-FG`),
    ]);
    for (const code of codes) {
      const rect = zoneRect(code);
      if (!rect) continue;
      const college = code.slice(0, 3);
      const isFemale = code.includes('F');
      const color = isFemale ? 0x4A8A6C : (ZONE_COLORS[college] || 0x2C6E52);
      const mat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: isFemale ? .5 : .44,
        toneMapped: false, depthWrite: false, side: THREE.DoubleSide,
      });
      const geo = new THREE.PlaneGeometry(rect.w - .08, rect.h - .08);
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(rect.cx, .06, rect.cz);
      group.add(mesh);

      const outline = [];
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]) {
        outline.push(new THREE.Vector3(rect.cx + x * (rect.w / 2), .07, rect.cz + z * (rect.h / 2)));
      }
      const isMine = info && info.zone === code;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(outline), new THREE.LineBasicMaterial({
        color: isMine ? GOLD_BRIGHT : 0xE8D8B0,
        transparent: true, opacity: isMine ? 1 : .34,
      }));
      group.add(line);
      if (isMine) {
        const highlightMat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .18, side: THREE.DoubleSide });
        const hl = new THREE.Mesh(new THREE.PlaneGeometry(rect.w, rect.h), highlightMat);
        hl.rotation.x = -Math.PI / 2;
        hl.position.set(rect.cx, .075, rect.cz);
        group.add(hl);
        glowRing = hl;
      }
    }
  }

  function addZoneLabels() {
    MALE_ORDER.forEach((code, i) => {
      addLabel(code, new THREE.Vector3(4.9, .75, -2.68 + i * 1.06), 'is-zone');
    });
    addLabel('الخريجات', new THREE.Vector3(0, .8, -4.2), 'is-zone');
  }

  function buildPin() {
    if (!userSeat) return;
    pin = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: GOLD_BRIGHT, metalness: .75, roughness: .22, emissive: 0x4A3208, emissiveIntensity: .5 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.11, .13, .05, 20), mat);
    base.position.y = .1;
    pin.add(base);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(.014, .014, 1.25, 8),
      new THREE.MeshBasicMaterial({ color: GOLD_BRIGHT, transparent: true, opacity: .55 })
    );
    beam.position.y = .68;
    pin.add(beam);
    const top = new THREE.Mesh(new THREE.OctahedronGeometry(.085), mat);
    top.position.y = 1.32;
    pin.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.21, .012, 6, 28), new THREE.MeshBasicMaterial({ color: GOLD_BRIGHT }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = .08;
    pin.add(ring);
    pin.position.set(userSeat.x, 0, userSeat.z);
    group.add(pin);
    addLabel('مقعدك', new THREE.Vector3(userSeat.x, 1.55, userSeat.z), 'is-pin');
  }

  function buildFloodlights() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x10251D, metalness: .4, roughness: .5 });
    const bulb = new THREE.MeshBasicMaterial({ color: 0xFFE0A8 });
    for (const [x, z] of [[-8.8, -5.2], [8.8, -5.2], [-8.8, 5.2], [8.8, 5.2]]) {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.045, .06, 3.1, 8), mat);
      pole.position.y = 1.55;
      g.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(.65, .2, .16), mat);
      head.position.y = 3.1;
      g.add(head);
      for (let i = -1; i <= 1; i++) {
        const lamp = new THREE.Mesh(new THREE.CircleGeometry(.055, 8), bulb);
        lamp.position.set(i * .18, 3.1, .085);
        g.add(lamp);
      }
      g.position.set(x, 0, z);
      group.add(g);
    }
  }

  function zoneRect(code) {
    const [college, suffix] = code.split('-');
    const female = suffix?.startsWith('F');
    const degree = suffix?.endsWith('B') ? 'B' : 'G';
    if (female) {
      const index = FEMALE_ORDER.indexOf(college);
      if (index < 0) return null;
      const w = 1.36, h = .5;
      const gap = .1;
      const cx = -3.65 + index * (w + gap);
      const cz = degree === 'B' ? -3.72 : -3.15;
      return { cx, cz, w, h, x0: cx - w / 2, z0: cz - h / 2 };
    }
    const index = MALE_ORDER.indexOf(college);
    if (index < 0) return null;
    const w = 9.2, h = .40;
    const cz = -2.68 + index * 1.06 + (degree === 'B' ? -.22 : .22);
    return { cx: 0, cz, w, h, x0: -4.6, z0: cz - h / 2 };
  }

  function seatPosition(journey) {
    if (!journey?.profile?.seat) return null;
    const { zone, row, number } = journey.profile.seat;
    const rect = zoneRect(zone);
    if (!rect) return null;
    const stats = journey.seat_map?.[zone] || { rows: 1, seats: 1 };
    const seats = Math.max(1, Number(stats.seats) || 1);
    const rows = Math.max(1, Number(stats.rows) || 1);
    const fx = (Number(number) - .5) / seats;
    const fz = (Number(row) - .5) / rows;
    return { x: rect.x0 + clamp(fx, .03, .97) * rect.w, z: rect.z0 + clamp(fz, .03, .97) * rect.h };
  }

  function addLabel(text, position, className = '') {
    const el = document.createElement('span');
    el.className = `map-label ${className}`;
    el.textContent = text;
    labelLayer.appendChild(el);
    labels.push({ el, position: position.clone() });
    return el;
  }

  function clearRoute() {
    if (routeGroup) {
      group.remove(routeGroup);
      routeGroup.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
    routeGroup = null;
  }

  function makeRoute(points, options = {}) {
    clearRoute();
    if (!points || points.length < 2) return;
    routeGroup = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, options.y || .13, z)), false, 'catmullrom', .15);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 140, options.width || .028, 8, false),
      new THREE.MeshBasicMaterial({ color: options.color || GOLD_BRIGHT, transparent: true, opacity: options.opacity ?? .9 })
    );
    routeGroup.add(tube);
    routeCurve = curve;
    routeDot = new THREE.Mesh(
      new THREE.SphereGeometry(.075, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xFFF1C7 })
    );
    routeGroup.add(routeDot);
    // direction cones
    for (let i = 1; i < 10; i++) {
      const t = i / 10;
      const p = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(.05, .17, 6), new THREE.MeshBasicMaterial({ color: options.color || GOLD_BRIGHT, transparent: true, opacity: .8 }));
      cone.position.copy(p);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent.clone().normalize());
      routeGroup.add(cone);
    }
    group.add(routeGroup);
  }

  function setMode(next, silent = false) {
    mode = next;
    clearLabels();
    if (mode === 'seat' || mode === 'stage') {
      buildPin2();
    } else if (pin) {
      // keep the pin for stage mode, remove it in march
      if (mode === 'march' && pin.parent) group.remove(pin);
    }
    if (mode === 'hero') {
      // The landing hero stays label-free; the geometry speaks for itself.
    } else if (mode === 'seat') {
      const seat = seatPosition(opts.journey);
      if (seat) makeRoute([[6.5, 0], [5.7, seat.z * .5], [seat.x, seat.z + 0.7], [seat.x, seat.z]], { width: .022 });
      addLabel('المنصة', new THREE.Vector3(-5.8, .7, 0), 'is-stage');
      addLabel('البوابة الشرقية ٣', new THREE.Vector3(6.7, 1.15, 0), 'is-gate');
    } else if (mode === 'stage') {
      const seat = seatPosition(opts.journey);
      if (seat) makeRoute([[seat.x, seat.z], [5.25, seat.z], [5.25, 3.45], [-4.0, 3.45], [-4.55, 0], [-5.25, 0]], { width: .022 });
      addLabel('المنصة', new THREE.Vector3(-5.8, .7, 0), 'is-stage');
      if (seat) addLabel('من مقعدك إلى المنصة', new THREE.Vector3(seat.x, 1.5, seat.z), 'is-pin');
    } else if (mode === 'march') {
      makeRoute([[6.55, 3.5], [6.55, -3.5], [-6.55, -3.5], [-6.55, 3.5], [5.6, 3.5]], { width: .03, opacity: .85 });
      addLabel('بداية المسيرة', new THREE.Vector3(6.2, 1.2, 3.5), 'is-gate');
      addLabel('المنصة', new THREE.Vector3(-5.8, .7, 0), 'is-stage');
      addLabel('بوابة الخروج', new THREE.Vector3(6.2, 1.2, 4.1), 'is-gate');
    } else {
      makeRoute([[6.4, 3.4], [6.4, -3.4], [-6.4, -3.4], [-6.4, 3.4], [6.4, 3.4]], { width: .02, opacity: .22 });
    }
    if (!silent) resize();
  }

  function buildPin2() {
    if (!pin) return;
    group.add(pin);
    addLabel('مقعدك', new THREE.Vector3(userSeat?.x || 0, 1.55, userSeat?.z || 0), 'is-pin');
  }

  function clearLabels() {
    for (const l of labels) l.el.remove();
    labels = [];
  }

  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < 600 ? 44 : 36;
    camera.updateProjectionMatrix();
    const targetSpan = width < 600 ? 26 : (mode === 'hero' ? 26 : 30);
    radiusTarget = targetSpan / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    if (opts.reduced) {
      radius = radiusTarget;
      updateCamera(performance.now());
      updateLabels();
      renderer.render(scene, camera);
    }
  }

  function updateCamera(now) {
    const az2 = az + dragAz + (opts.auto && mode === 'hero' ? Math.sin(now * 0.00008) * .08 : 0);
    const el2 = clamp(el + dragEl, .16, 1.05);
    const cos = Math.cos(el2);
    camera.position.set(
      radius * Math.cos(az2) * cos,
      .35 + radius * Math.sin(el2),
      radius * Math.sin(az2) * cos
    );
    camera.lookAt(0, .45, 0);
  }

  function updateLabels() {
    const rect = container.getBoundingClientRect();
    for (const { el, position } of labels) {
      const p = position.clone().project(camera);
      const on = p.z < 1 && p.x > -1.1 && p.x < 1.1 && p.y > -1.1 && p.y < 1.1;
      el.classList.toggle('is-hidden', !on);
      if (!on) continue;
      el.style.left = `${(p.x * .5 + .5) * rect.width}px`;
      el.style.top = `${(-p.y * .5 + .5) * rect.height}px`;
    }
  }

  function loop(now) {
    if (disposed) return;
    raf = requestAnimationFrame(loop);
    if (!visible) return;
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    intro = Math.min(1, intro + dt / 1.2);
    radius += (radiusTarget - radius) * Math.min(1, dt * 2.2);
    updateCamera(now);
    if (pin) {
      const t = now * 0.0016;
      pin.children.forEach((child, i) => {
        if (i === 1) child.material.opacity = .32 + Math.sin(t * 2) * .15;
      });
      pin.scale.setScalar(1 + Math.sin(t * 2) * .035);
    }
    if (glowRing) glowRing.material.opacity = .12 + Math.sin(now * .002) * .04;
    if (routeCurve && routeDot) {
      const t = (now * .00007) % 1;
      routeDot.position.copy(routeCurve.getPointAt(t));
      const pulse = 1 + Math.sin(now * .004) * .2;
      routeDot.scale.setScalar(pulse);
    }
    updateLabels();
    renderer.render(scene, camera);
  }

  function bindPointer() {
    let down = false, x0 = 0, y0 = 0, moved = 0;
    container.addEventListener('pointerdown', e => {
      down = true; moved = 0; x0 = e.clientX; y0 = e.clientY;
      container.setPointerCapture?.(e.pointerId);
    });
    container.addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      moved += Math.abs(dx) + Math.abs(dy);
      x0 = e.clientX; y0 = e.clientY;
      dragAz -= dx * .0045;
      dragEl = clamp(dragEl + dy * .003, -.25, .45);
      if (opts.reduced) { updateCamera(performance.now()); updateLabels(); renderer.render(scene, camera); }
    });
    const end = () => { down = false; };
    container.addEventListener('pointerup', end);
    container.addEventListener('pointercancel', end);
  }

  function reset() {
    dragAz = 0; dragEl = 0;
    if (opts.reduced) { updateCamera(performance.now()); updateLabels(); renderer.render(scene, camera); }
  }

  function dispose() {
    disposed = true;
    cancelAnimationFrame(raf);
    labels.forEach(l => l.el.remove());
    if (renderer) {
      renderer.dispose();
      renderer.domElement.remove();
    }
    if (parent) parent.classList.remove('has3d', 'no3d');
    scene?.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
        else obj.material.dispose();
      }
    });
    if (labelLayer) labelLayer.remove();
  }

  return { setMode, reset, dispose, resize };
}

function fallbackSvg() {
  return `<svg viewBox="0 0 600 380" role="img" aria-label="مخطط توضيحي للاستاد">
    <defs><linearGradient id="fbg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0B2A1F"/><stop offset="1" stop-color="#05120C"/></linearGradient></defs>
    <rect x="30" y="24" width="540" height="330" rx="40" fill="url(#fbg)" stroke="#BE8C15" stroke-opacity=".35"/>
    <rect x="118" y="92" width="364" height="204" rx="26" fill="#18633F" stroke="#E2AE3E" stroke-opacity=".25"/>
    <rect x="150" y="112" width="26" height="164" rx="8" fill="#0E3A28"/>
    <rect x="186" y="112" width="264" height="164" rx="10" fill="#1E6E47"/>
    <g fill="#3A8362" opacity=".8">
      <rect x="192" y="120" width="252" height="26" rx="4"/><rect x="192" y="150" width="252" height="26" rx="4"/>
      <rect x="192" y="180" width="252" height="26" rx="4"/><rect x="192" y="210" width="252" height="26" rx="4"/>
      <rect x="192" y="240" width="252" height="26" rx="4"/>
    </g>
    <rect x="426" y="112" width="24" height="164" rx="7" fill="#0E3A28"/>
    <circle cx="380" cy="194" r="8" fill="#F2CB72"/>
    <text x="380" y="180" fill="#F2CB72" font-family="Tajawal,Arial" font-size="13" text-anchor="middle">مقعدك</text>
    <text x="300" y="62" fill="#FCF4E4" font-family="Tajawal,Arial" font-size="14" text-anchor="middle">الاستاد الرياضي · المبنى ٣٦</text>
    <text x="300" y="348" fill="#8C8777" font-family="Tajawal,Arial" font-size="11" text-anchor="middle">مخطط تقريبي — افتح الصفحة بمتصفح يدعم الرسوم ثلاثية الأبعاد</text>
  </svg>`;
}
