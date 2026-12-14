// Scène 3D : pochette, cartes-fichiers, interactions (attraper, retourner, secouer).
const Scene = (() => {
  const on = { download: () => {}, count: () => {} };
  const FLOOR = -3, GRAVITY = -22, W = 3, H = 3.6, D = 0.8, OPEN = Math.PI * 0.8;
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const FACE = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25, 0, 0));

  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2a2118, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 0.9);
  sun.position.set(3, 6, 6);
  scene.add(sun);

  // ---- papier kraft (texture générée) ----
  function kraftTexture() {
    const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
    const x = c.getContext('2d');
    x.fillStyle = '#c9a06a'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      x.fillStyle = `rgba(${Math.random() < 0.5 ? '60,35,10' : '255,230,180'},${Math.random() * 0.08})`;
      x.fillRect(Math.random() * 256, Math.random() * 256, Math.random() * 14 + 1, 1);
    }
    return new THREE.CanvasTexture(c);
  }
  const paper = new THREE.MeshStandardMaterial({ map: kraftTexture(), roughness: 0.95 });

  // ---- pochette : corps bombé + rabat articulé ----
  const bodyGeo = new THREE.BoxGeometry(W, H, D, 14, 16, 1);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / (W / 2), ny = pos.getY(i) / (H / 2), z = pos.getZ(i);
    pos.setZ(i, z + Math.sign(z) * 0.28 * (1 - nx * nx) * (1 - ny * ny));
  }
  bodyGeo.computeVertexNormals();
  const bag = new THREE.Group();
  const flapPivot = new THREE.Group();
  flapPivot.position.y = H / 2;
  const flap = new THREE.Mesh(new THREE.BoxGeometry(W, 1.1, 0.06), paper);
  flap.position.set(0, -0.55, D / 2 + 0.2);
  flapPivot.add(flap);
  bag.add(new THREE.Mesh(bodyGeo, paper), flapPivot);
  scene.add(bag);

  // ---- cartes-fichiers ----
  const cards = [];
  let inBag = [];

  function labelTexture(f) {
    const c = Object.assign(document.createElement('canvas'), { width: 256, height: 320 });
    const x = c.getContext('2d');
    x.fillStyle = '#f4eee2'; x.fillRect(0, 0, 256, 320);
    x.fillStyle = '#dfcfb5'; x.fillRect(16, 16, 224, 210);
    x.textAlign = 'center';
    x.fillStyle = '#8d6540'; x.font = '700 44px system-ui,sans-serif';
    x.fillText((f.name.split('.').pop() || 'FILE').slice(0, 4).toUpperCase(), 128, 135);
    x.fillStyle = '#30291f'; x.font = '700 22px system-ui,sans-serif';
    x.fillText(f.name.length > 18 ? f.name.slice(0, 16) + '…' : f.name, 128, 262);
    x.fillStyle = '#927e65'; x.font = '500 18px system-ui,sans-serif';
    x.fillText(f.size ? api.fmt(f.size) : '', 128, 292);
    return new THREE.CanvasTexture(c);
  }

  function addCard(file, at) {
    const edge = new THREE.MeshStandardMaterial({ color: 0xe9dcc4 });
    const face = new THREE.MeshStandardMaterial({ map: labelTexture(file) });
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.62, 0.05), [edge, edge, edge, edge, face, edge]);
    m.position.copy(at);
    m.userData = { file, v: V3(), w: V3(), mode: 'fall' };
    scene.add(m); cards.push(m);
    return m;
  }
  function removeCard(c) {
    scene.remove(c); cards.splice(cards.indexOf(c), 1);
    c.material[4].map.dispose();
  }

  // ---- actions ----
  let flapTarget = 0, flipT = 1, flipFrom = 0, shakeT = 0;
  const bagV = V3();

  function spill(n = 2, dir = 0) {
    if (!inBag.length) return;
    flapTarget = OPEN;
    const up = V3(0, 1, 0).applyQuaternion(bag.quaternion);
    for (let i = 0; i < n && inBag.length; i++) {
      const c = addCard(inBag.shift(), bag.localToWorld(V3(0, H / 2, 0.2)));
      c.userData.v.copy(up).multiplyScalar(5 + Math.random() * 3).add(V3(dir * 3 + (Math.random() - 0.5) * 4, 2, 1.5 + Math.random() * 2));
      c.userData.w.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    }
    on.count(inBag.length);
  }
  const shake = () => { shakeT = 0.6; spill(2); };
  const flip = () => { if (flipT >= 1) { flipFrom = bag.rotation.x; flipT = 0; } };
  const setFlap = open => { flapTarget = open ? OPEN : 0; };
  const setFiles = files => { inBag = files.slice(); on.count(inBag.length); };
  function dropIn(file) {
    const c = addCard(file, bag.position.clone().add(V3((Math.random() - 0.5) * 0.8, 4.5, 0.6)));
    Object.assign(c.userData, { sink: true });
    c.userData.w.set(0, 0, (Math.random() - 0.5) * 2);
  }

  // ---- pointeur ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(V3(0, 0, 1), 0);
  let drag = null, motionAsked = false;

  function aim(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
  }
  function onPlane(z) { plane.constant = -z; return ray.ray.intersectPlane(plane, V3()); }

  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    if (!motionAsked && typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) {
      motionAsked = true; DeviceMotionEvent.requestPermission().catch(() => {});
    }
    aim(e);
    const hit = ray.intersectObjects([...cards.filter(c => !c.userData.sink), bag], true)[0];
    let obj = hit && hit.object;
    while (obj && obj.parent !== scene) obj = obj.parent;
    drag = { obj, x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, dir: 0, flips: [], z: obj === bag ? 0 : 0.5 };
    if (obj) {
      drag.off = obj.position.clone().sub(onPlane(drag.z));
      if (obj !== bag) obj.userData.mode = 'held';
    }
  });

  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    aim(e);
    const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly;
    drag.lx = e.clientX; drag.ly = e.clientY;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) drag.moved = true;
    if (!drag.obj) {                       // fond : faire tourner la pochette
      if (drag.moved) { bag.rotation.y += dx * 0.012; bag.rotation.x += dy * 0.008; }
      return;
    }
    drag.target = onPlane(drag.z).add(drag.off);
    if (drag.obj === bag && Math.abs(dx) > 14) {       // détection de secousse : 5 demi-tours rapides
      const s = Math.sign(dx), now = performance.now();
      if (s !== drag.dir) {
        drag.dir = s;
        drag.flips = drag.flips.filter(t => now - t < 900).concat(now);
        if (drag.flips.length >= 5) { drag.flips = []; shakeT = 0.5; spill(2, s); }
      }
    }
  });

  function release() {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.obj || d.obj === bag) return;
    const u = d.obj.userData;
    u.mode = 'fall';
    if (!d.moved) on.download(u.file);                 // simple clic = télécharger
    else if (d.vel) u.v.copy(d.vel).clampLength(0, 14); // sinon : on lance la carte
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  let lastShake = 0;
  addEventListener('devicemotion', e => {              // secouer le téléphone
    const a = e.accelerationIncludingGravity;
    if (a && Math.hypot(a.x, a.y, a.z) > 28 && performance.now() - lastShake > 700) { lastShake = performance.now(); shake(); }
  });

  // ---- boucle (basée sur dt : même vitesse sur tous les écrans) ----
  const clock = new THREE.Clock();
  function update(dt) {
    const k = rate => 1 - Math.exp(-dt * rate);
    if (drag && drag.obj && drag.target) {
      const o = drag.obj, prev = o.position.clone();
      o.position.lerp(drag.target, k(22));
      drag.vel = o.position.clone().sub(prev).divideScalar(dt || 1 / 60);
      if (o === bag) bagV.copy(drag.vel); else o.quaternion.slerp(FACE, k(10));
    }
    if (!(drag && drag.obj === bag)) {
      bag.position.addScaledVector(bagV, dt);
      bagV.multiplyScalar(Math.exp(-dt * 4));
    }
    bag.position.x = THREE.MathUtils.clamp(bag.position.x, -4.5, 4.5);
    bag.position.y = THREE.MathUtils.clamp(bag.position.y, -1, 2);
    if (flipT < 1) { flipT = Math.min(1, flipT + dt / 0.8); bag.rotation.x = flipFrom + Math.PI * flipT * flipT * (3 - 2 * flipT); }
    shakeT = Math.max(0, shakeT - dt);
    bag.rotation.z += ((-bagV.x * 0.05 + (shakeT ? Math.sin(shakeT * 55) * 0.3 : 0)) - bag.rotation.z) * k(14);
    flapPivot.rotation.x += (flapTarget - flapPivot.rotation.x) * k(8);

    for (const c of [...cards]) {
      const u = c.userData;
      if (u.mode === 'fall') {
        u.v.y += GRAVITY * dt;
        c.position.addScaledVector(u.v, dt);
        c.rotation.x += u.w.x * dt; c.rotation.y += u.w.y * dt; c.rotation.z += u.w.z * dt;
        c.position.z = THREE.MathUtils.clamp(c.position.z, -0.5, 2.5);
        if (u.sink && c.position.y < bag.position.y + H / 2) { removeCard(c); continue; }
        if (!u.sink && c.position.y < FLOOR + 0.8) {
          c.position.y = FLOOR + 0.8;
          if (Math.abs(u.v.y) > 3) { u.v.y *= -0.35; u.v.x *= 0.7; u.v.z *= 0.7; u.w.multiplyScalar(0.5); }
          else u.mode = 'rest';
        }
      } else if (u.mode === 'rest') {
        c.quaternion.slerp(FACE, k(6));
        for (const o of cards) {                      // écarte les cartes posées l'une sur l'autre
          const dx = c.position.x - o.position.x;
          if (o !== c && o.userData.mode === 'rest' && Math.abs(dx) < 1.4 && Math.abs(c.position.z - o.position.z) < 0.5)
            c.position.x += Math.sign(dx || Math.random() - 0.5) * dt * 3;
        }
      }
    }
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.position.set(0, 0.6, w / h < 0.8 ? 16 : 11);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();
  (function loop() {
    update(Math.min(clock.getDelta(), 0.05));
    renderer.render(scene, cam);
    requestAnimationFrame(loop);
  })();

  return { on, setFiles, setFlap, spill, shake, flip, dropIn };
})();
