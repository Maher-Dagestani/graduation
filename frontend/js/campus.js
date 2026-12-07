import * as THREE from '../vendor/three.module.js';

const GOLD = 0x85B59D;
const GOLD_2 = 0x49906D;
const CREAM = 0xF2F7F6;
const GREEN = 0x2C5E65;
const GREEN_2 = 0x3E767E;
const ASPHALT = 0x223336;

const MALE = ['CPG', 'CCH', 'CDB', 'KBS', 'CCM', 'CEP'];
const FEMALE = ['CCM', 'CCH', 'CDB', 'KBS', 'CEP', 'CPG'];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function zoneRect(code) {
  const [college, suffix] = String(code || '').split('-');
  const female = suffix?.startsWith('F');
  const degree = suffix?.endsWith('B') ? 'B' : 'G';
  if (female) {
    const i = FEMALE.indexOf(college);
    if (i < 0) return null;
    const w = 1.32, h = .46, gap = .08;
    const cx = -3.52 + i * (w + gap);
    const cz = degree === 'B' ? -3.55 : -3.03;
    return { cx, cz, w, h, x0: cx - w / 2, z0: cz - h / 2 };
  }
  const i = MALE.indexOf(college);
  if (i < 0) return null;
  const w = 8.8, h = .38;
  const cz = -2.52 + i * 1.02 + (degree === 'B' ? -.2 : .2);
  return { cx: 0, cz, w, h, x0: -4.4, z0: cz - h / 2 };
}

function seatPosition(profile) {
  const seat = profile?.seat;
  if (!seat) return { x: 0, z: 0 };
  const rect = zoneRect(seat.zone);
  if (!rect) return { x: 0, z: 0 };
  const rows = Math.max(1, Number(seat.row) || 1);
  const num = Math.max(1, Number(seat.number) || 1);
  const x = rect.x0 + clamp((num - .5) / Math.max(num, 6), .05, .95) * rect.w;
  const z = rect.z0 + clamp((rows - .5) / Math.max(rows, 3), .05, .95) * rect.h;
  return { x, z };
}

export function createCampus(container, options = {}) {
  const profile = options.profile;
  const station = options.station || {};
  let lang = options.lang || 'ar';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let labels = [];
  let labelLayer;
  let renderer, scene, camera, group, routeGroup, routeCurve, dot, pin;
  let raf = 0, disposed = false, visible = true;
  let width = 1, height = 1, radius = 32, targetRadius = 32;
  let az = .88, el = .62, dragAz = 0, dragEl = 0;
  let userPos = seatPosition(profile);
  let current = station.id || 'certificate';
  const order = Number(station.order || 10);
  const inside = order >= 8;
  let onZoom = options.onZoom || (() => {});
  let last = performance.now();

  const parent = container.closest('.map-card') || container;

  try {
    init();
  } catch (err) {
    console.warn('campus unavailable', err);
    parent.classList.add('map-failed');
    return { setLang() {}, zoomIn() {}, zoomOut() {}, dispose() {}, resize() {} };
  }

  function init() {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.2 : 1.8));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = innerWidth >= 700;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(renderer.domElement);

    labelLayer = document.createElement('div');
    labelLayer.className = 'map-labels';
    labelLayer.style.cssText = 'position:absolute;inset:0;z-index:4;pointer-events:none';
    container.appendChild(labelLayer);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(36, 1, .1, 240);
    group = new THREE.Group();
    scene.add(group);

    buildLights();
    buildGround();
    buildStadium();
    buildBuildings();
    buildRoads();
    buildRoute();
    addLabels();
    bindPointer();
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => entries.forEach(e => { visible = e.isIntersecting; }), { threshold: .02 }).observe(container);
    }
    if (reduced) {
      radius = targetRadius;
      updateCamera(0);
      updateLabels();
      renderer.render(scene, camera);
      onZoom(false);
    } else {
      radius = 82;
      targetRadius = 72;
      raf = requestAnimationFrame(loop);
      onZoom(false);
    }
  }

  function buildLights() {
    scene.add(new THREE.HemisphereLight(0xFFEFD0, 0x0A1A12, 1.8));
    scene.add(new THREE.AmbientLight(0xB6C9B5, .5));
    const key = new THREE.DirectionalLight(0xFFE7C2, 3.1);
    key.position.set(28, 42, 25);
    key.castShadow = innerWidth >= 700;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -60; key.shadow.camera.right = 60;
    key.shadow.camera.top = 45; key.shadow.camera.bottom = -45;
    key.shadow.camera.near = 1; key.shadow.camera.far = 120;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x8ED8BC, .7);
    fill.position.set(-30, 18, -22);
    scene.add(fill);
  }

  function buildGround() {
    const mat = new THREE.MeshStandardMaterial({ color: 0xF2F7F6, roughness: .95, metalness: 0 });
    const ground = new THREE.Mesh(new THREE.BoxGeometry(104, 1.2, 72), mat);
    ground.position.y = -.6;
    ground.receiveShadow = true;
    group.add(ground);
    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(104.2, .1, 72.2)),
      new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: .35 })
    );
    border.position.y = .03;
    group.add(border);
    // grass field patches
    const grass = new THREE.MeshStandardMaterial({ color: 0x2E6E4F, roughness: .9 });
    for (const [x, z, w, d] of [[-34, -16, 15, 7], [24, 20, 13, 8], [-22, 18, 11, 7], [36, -22, 8, 7]]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), grass);
      p.rotation.x = -Math.PI / 2;
      p.position.set(x, .02, z);
      group.add(p);
    }
  }

  function buildStadium() {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(17.5, 18, 1.2, 64), new THREE.MeshStandardMaterial({ color: 0x0F3A3F, roughness: .75, metalness: .2 }));
    base.scale.z = .74;
    base.position.y = .6;
    base.receiveShadow = true;
    group.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(16.5, .18, 8, 64), new THREE.MeshStandardMaterial({ color: GOLD, metalness: .7, roughness: .3 }));
    rim.rotation.x = Math.PI / 2;
    rim.scale.z = .74;
    rim.position.y = 1.28;
    group.add(rim);
    const stands = new THREE.Mesh(new THREE.RingGeometry(9.5, 16, 64), new THREE.MeshStandardMaterial({ color: GREEN, roughness: .8, side: THREE.DoubleSide }));
    stands.rotation.x = -Math.PI / 2;
    stands.scale.set(1.06, .78, 1);
    stands.position.y = 1.31;
    group.add(stands);
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(13, 8), new THREE.MeshStandardMaterial({ color: 0x2E7D7D, roughness: .95, side: THREE.DoubleSide }));
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 1.34;
    group.add(pitch);
    const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-6.5, 1.36, -4), new THREE.Vector3(6.5, 1.36, -4),
      new THREE.Vector3(6.5, 1.36, 4), new THREE.Vector3(-6.5, 1.36, 4),
    ]), new THREE.LineBasicMaterial({ color: CREAM, transparent: true, opacity: .4 }));
    group.add(line);
    const stage = new THREE.Mesh(new THREE.BoxGeometry(1.8, .5, 4.4), new THREE.MeshStandardMaterial({ color: 0x061619, roughness: .5, metalness: .3 }));
    stage.position.set(-7, 1.55, 0);
    group.add(stage);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ color: GOLD }));
    screen.position.set(-7.95, 2.45, 0);
    screen.rotation.y = Math.PI / 2;
    group.add(screen);
    // gates
    for (const [x, z, ry] of [[20.5, 0, Math.PI / 2], [-20.5, 0, Math.PI / 2], [0, -14, 0], [0, 14, 0]]) {
      const g = new THREE.Group();
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(.16, 1.2, .16), new THREE.MeshStandardMaterial({ color: 0x1B4B50 }));
        post.position.set(s * .55, .6, 0);
        g.add(post);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.2, .1, .2), new THREE.MeshStandardMaterial({ color: GOLD, metalness: .7 }));
      top.position.y = 1.22;
      g.add(top);
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      group.add(g);
    }
    pin = new THREE.Mesh(new THREE.SphereGeometry(.32, 16, 12), new THREE.MeshBasicMaterial({ color: GOLD }));
    pin.position.set(userPos.x, 1.65, userPos.z);
    group.add(pin);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1.7, 8), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .55 }));
    beam.position.set(userPos.x, 2.5, userPos.z);
    group.add(beam);
  }

  function building(x, z, w, d, h, color = 0x1F4F54) {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: .82, metalness: .05 }));
    body.position.y = h / 2 + .06;
    body.castShadow = true; body.receiveShadow = true;
    b.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + .5, .18, d + .5), new THREE.MeshStandardMaterial({ color: 0xD8C7A3, roughness: .8 }));
    roof.position.y = h + .12;
    b.add(roof);
    for (let i = -1; i <= 1; i++) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(w * .7, h * .16), new THREE.MeshBasicMaterial({ color: i === 0 ? GOLD : 0xBCE3D2, transparent: true, opacity: i === 0 ? .35 : .22 }));
      win.position.set(0, h * .55 + i * h * .18, d / 2 + .01);
      b.add(win);
    }
    b.position.set(x, 0, z);
    group.add(b);
    return b;
  }

  function buildBuildings() {
    building(34, 10, 12, 8, 5.2);
    building(34, -10, 10, 7, 4.2, 0x245A5F);
    building(-30, -22, 16, 9, .12, 0x243033); // parking 59
    building(38, 24, 12, 8, .12, 0x243033);
    building(12, 28, 16, 9, .12, 0x243033);
    building(-30, 12, 11, 9, 7, 0x1A464B);
    building(-22, -8, 8, 7, 5, 0x20545A);
    building(-12, -26, 10, 6, 4.5, 0x1A464B);
    building(6, -28, 9, 6, 5.5, 0x20545A);
    building(22, -24, 11, 7, 4, 0x1A464B);
    building(-38, 2, 7, 10, 6, 0x20545A);
    building(-10, 22, 9, 8, 3.5, 0x1A464B);
    building(24, 20, 8, 6, 3, 0x20545A);
    building(0, -18, 5, 4, 2.2, 0x1A464B); // small gate building
    // tree dots
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x3E8B74, roughness: .9 });
    for (const [x, z] of [[-26, 4], [-18, 4], [16, -18], [28, -2], [-40, -14], [44, 4], [4, 22], [-6, -8]]) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(.7, 1.6, 6), treeMat);
      t.position.set(x, .8, z);
      group.add(t);
    }
  }

  function road(x, z, w, d) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, .08, d), new THREE.MeshStandardMaterial({ color: ASPHALT, roughness: .9 }));
    m.position.set(x, .02, z);
    group.add(m);
    const line = new THREE.Mesh(new THREE.BoxGeometry(w, .012, .06), new THREE.MeshBasicMaterial({ color: CREAM, transparent: true, opacity: .28 }));
    line.position.set(x, .075, z);
    group.add(line);
  }

  function buildRoads() {
    const ring = new THREE.Mesh(new THREE.RingGeometry(21, 25, 64), new THREE.MeshStandardMaterial({ color: ASPHALT, roughness: .9 }));
    ring.rotation.x = -Math.PI / 2;
    ring.scale.set(1.08, .8, 1);
    ring.position.y = .035;
    group.add(ring);
    road(0, 0, 9, 30); // keep out of stadium? only central visual under stadium hidden
    road(29, 0, 20, 5);
    road(-30, 0, 18, 5);
    road(0, 28, 5, 24);
    road(0, -27, 5, 22);
    road(34, 0, 5, 18);
    road(-34, 0, 5, 18);
    const path = new THREE.Mesh(new THREE.BoxGeometry(10, .06, 3), new THREE.MeshStandardMaterial({ color: 0xB8A47A, roughness: .95 }));
    path.position.set(24, .04, 0); group.add(path);
  }

  function routePoints() {
    if (order >= 9) {
      const s = userPos;
      if (order === 9) return [[20.5, 0], [15.5, 0], [9.5, 0], [s.x, s.z]];
      if (order === 10) return [[s.x, s.z], [s.x, s.z > 0 ? 4.3 : -4.3], [-6.5, s.z > 0 ? 4.3 : -4.3], [-6.5, 0], [-7.2, 0]];
      return [[-7.2, 0], [-6.5, 0], [-6.5, 4.3], [9, 4.3], [15, 0], [20.5, 0]];
    }
    if (order === 8) {
      const z = profile.gender === 'أنثى' ? -10 : 10;
      return [[28, z], [26, z * .7], [24, z * .25], [20.5, 0]];
    }
    if (order === 7 || order === 6) {
      return [[-30, -22], [-28, -17], [-25, -12], [-22, -8], [-12, 0], [20.5, 0]];
    }
    const z = profile.gender === 'أنثى' ? -10 : 10;
    return [[28, z], [26, z * .7], [24, z * .25], [20.5, 0]];
  }

  function buildRoute() {
    if (routeGroup) group.remove(routeGroup);
    routeGroup = new THREE.Group();
    const pts = routePoints().map(([x, z]) => new THREE.Vector3(x, order >= 9 ? 3.2 : .35, z));
    routeCurve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .2);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(routeCurve, 140, .18, 8, false), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: .95 }));
    routeGroup.add(tube);
    for (let i = 1; i < 8; i++) {
      const p = routeCurve.getPointAt(i / 8);
      const tan = routeCurve.getTangentAt(i / 8);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(.12, .35, 6), new THREE.MeshBasicMaterial({ color: GOLD_2 }));
      cone.position.copy(p);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan.normalize());
      routeGroup.add(cone);
    }
    dot = new THREE.Mesh(new THREE.SphereGeometry(.26, 10, 8), new THREE.MeshBasicMaterial({ color: CREAM }));
    routeGroup.add(dot);
    group.add(routeGroup);
  }

  function addLabels() {
    labels.forEach(l => l.el.remove());
    labels = [];
    const you = order >= 9 ? userPos : { x: 34, z: profile.gender === 'أنثى' ? -10 : 10 };
    addLabel(lang === 'ar' ? 'أنت هنا' : 'You are here', new THREE.Vector3(you.x, order >= 9 ? 2.8 : 7, you.z), 'you');
    addLabel(lang === 'ar' ? 'المنصة' : 'Stage', new THREE.Vector3(-7.2, 2.3, 0), 'stage');
    addLabel(lang === 'ar' ? 'البوابة الشرقية ٣' : 'East Gate 3', new THREE.Vector3(20.5, 1.8, 0), '');
    addLabel(lang === 'ar' ? 'مبنى ٥٤' : 'Building 54', new THREE.Vector3(34, 6.5, 10), '');
    addLabel(lang === 'ar' ? 'مبنى ٦٠' : 'Building 60', new THREE.Vector3(34, 5.5, -10), '');
  }

  function addLabel(text, pos, cls = '') {
    const el = document.createElement('span');
    el.className = 'map-label ' + cls;
    el.textContent = text;
    labelLayer.appendChild(el);
    labels.push({ el, pos: pos.clone() });
  }

  function resize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < 600 ? 42 : 36;
    camera.updateProjectionMatrix();
    const aspect = Math.max(.75, camera.aspect);
    targetRadius = 72 * (width < 600 ? 1.2 : Math.max(1, 1.15 / aspect));
    if (reduced) {
      radius = targetRadius; updateCamera(performance.now()); updateLabels(); renderer.render(scene, camera);
    }
  }

  function updateCamera(now) {
    const a = az + dragAz + Math.sin(now * .00006) * .04;
    const e = clamp(el + dragEl, .22, 1.1);
    const r = radius;
    camera.position.set(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r + .6, Math.sin(a) * Math.cos(e) * r);
    camera.lookAt(0, 1, 0);
  }

  function updateLabels() {
    const rect = container.getBoundingClientRect();
    for (const { el, pos } of labels) {
      const p = pos.clone().project(camera);
      const on = p.z < 1 && p.x > -1.15 && p.x < 1.15 && p.y > -1.15 && p.y < 1.15;
      el.classList.toggle('off', !on);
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
    radius += (targetRadius - radius) * Math.min(1, dt * 2.2);
    if (pin) pin.scale.setScalar(1 + Math.sin(now * .003) * .08);
    if (routeCurve && dot) dot.position.copy(routeCurve.getPointAt((now * .00006) % 1));
    updateCamera(now);
    updateLabels();
    renderer.render(scene, camera);
  }

  function setZoom(delta) {
    targetRadius = clamp(targetRadius + delta, 17, 95);
    if (reduced) {
      radius = targetRadius;
      updateCamera(performance.now()); updateLabels(); renderer.render(scene, camera);
    }
    onZoom(targetRadius < 44);
  }

  function bindPointer() {
    let down = false, x0 = 0, y0 = 0;
    container.addEventListener('pointerdown', e => { down = true; x0 = e.clientX; y0 = e.clientY; container.setPointerCapture?.(e.pointerId); });
    container.addEventListener('pointermove', e => {
      if (!down) return;
      dragAz -= (e.clientX - x0) * .005;
      dragEl = clamp(dragEl + (e.clientY - y0) * .004, -.3, .45);
      x0 = e.clientX; y0 = e.clientY;
      if (reduced) { updateCamera(performance.now()); updateLabels(); renderer.render(scene, camera); }
    });
    const end = () => { down = false; };
    container.addEventListener('pointerup', end);
    container.addEventListener('pointercancel', end);
    container.addEventListener('wheel', e => {
      e.preventDefault();
      setZoom(e.deltaY * .04);
    }, { passive: false });
  }

  function setLang(next) {
    lang = next;
    addLabels();
    if (reduced) { updateLabels(); renderer.render(scene, camera); }
  }

  function dispose() {
    disposed = true;
    cancelAnimationFrame(raf);
    labels.forEach(l => l.el.remove());
    labelLayer?.remove();
    renderer?.dispose();
    renderer?.domElement.remove();
    scene?.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
    parent.classList.remove('map-failed');
  }

  return {
    setLang,
    zoomIn: () => setZoom(-12),
    zoomOut: () => setZoom(10),
    reset: () => { dragAz = 0; dragEl = 0; targetRadius = 72; },
    dispose,
    resize,
  };
}
