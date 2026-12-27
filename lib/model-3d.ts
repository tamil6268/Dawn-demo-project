// An illustrative propulsion unit, built from simple shapes. Loaded only on the parts page.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
type V = [number, number, number];
const AWAY: Record<string, V> = { thruster: [0, -1.05, 0], oxidiser: [-1, 0.35, 0], fuel: [1, 0.35, 0], valve: [0, 0.1, 1.25], seal: [0, 0.1, 2.05], heater: [0, 1.55, 0], controller: [1.15, 0.1, -2.1] };
const SPOT: Record<string, V> = { thruster: [0, -1.5, 0], oxidiser: [-1.15, 1.75, 0], fuel: [1.15, 1.75, 0], valve: [0.3, 0.42, 0.62], seal: [0.62, 0.28, 0.82], heater: [0, 1.5, 0], controller: [0.3, 0.86, -0.95] };
/** Hands the page back between heavy steps, so taps and scrolling never wait for the model. */
const rest = () => new Promise<void>(r => setTimeout(r, 0));
export async function build(box: HTMLElement, labels: HTMLElement, unit: { family: string; bad: string[]; has: string[]; seals: number }, onPick: (id: string) => void) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; box.appendChild(r.domElement);
  await rest();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60), pm = new THREE.PMREMGenerator(r), env = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = env; scene.environmentIntensity = 0.62; await rest();
  const key = new THREE.DirectionalLight('#fff1dc', 2.6); key.position.set(4, 6, 5); const rim = new THREE.DirectionalLight('#6fa8ff', 1.1); rim.position.set(-5, 2, -5); scene.add(key, rim);
  const mat = (color: string, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const M = { ti: mat('#b9bfc6', 1, 0.3), steel: mat('#dfe3e6', 1, 0.2), dark: mat('#3a424b', 0.85, 0.45), foil: mat('#d79a3a', 1, 0.34), cop: mat('#c8794a', 1, 0.34), box: mat('#1d2832', 0.55, 0.5), rub: mat('#20262c', 0, 0.7), bell: mat('#6d6258', 1, 0.36) };
  const group: Record<string, THREE.Group> = {}, frame = new THREE.Group(); scene.add(frame);
  for (const id of Object.keys(AWAY)) { group[id] = new THREE.Group(); group[id].userData.id = id; group[id].visible = unit.has.includes(id); scene.add(group[id]); }
  const put = (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, p: V = [0, 0, 0], rot: V = [0, 0, 0]) => { const x = new THREE.Mesh(geo, m.clone()); x.position.set(...p); x.rotation.set(...rot); g.add(x); return x; };
  const cyl = (a: number, b: number, h: number, n = 48) => new THREE.CylinderGeometry(a, b, h, n), H = Math.PI / 2;
  // Frame
  put(frame, cyl(1.72, 1.72, 0.09, 6), M.dark, [0, 0, 0], [0, H / 3, 0]); put(frame, new THREE.TorusGeometry(1.42, 0.035, 12, 72), M.steel, [0, 0.07, 0], [H, 0, 0]);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(frame, cyl(0.045, 0.045, 0.07, 6), M.steel, [Math.cos(a) * 1.42, 0.12, Math.sin(a) * 1.42]); }
  // Tanks, with their domes, straps and ports
  const size = unit.family === 'Tūī' ? 0.86 : unit.family === 'Kea 15' ? 1.12 : 1;
  for (const [id, x] of [['oxidiser', -0.66], ['fuel', 0.66]] as const) { const g = group[id], R = 0.54, L = 0.82 * size; put(g, new THREE.CapsuleGeometry(R, L, 20, 56), M.ti, [x, 0.72 + L / 2, 0]); put(g, new THREE.TorusGeometry(R + 0.005, 0.016, 10, 64), M.steel, [x, 0.72 + L, 0], [H, 0, 0]); put(g, new THREE.TorusGeometry(R + 0.005, 0.016, 10, 64), M.steel, [x, 0.72, 0], [H, 0, 0]); put(g, cyl(0.07, 0.09, 0.16), M.steel, [x, 0.72 + L + R + 0.05, 0]); put(g, cyl(0.1, 0.1, 0.05, 6), id === 'fuel' ? M.cop : M.foil, [x, 0.72 + L + R + 0.14, 0]); put(g, cyl(0.3, 0.38, 0.1), M.dark, [x, 0.1, 0]); }
  // Heaters wrap each tank
  for (const x of [-0.66, 0.66]) for (const k of [0.2, 0.5, 0.8]) put(group.heater, new THREE.CylinderGeometry(0.562, 0.562, 0.1, 64, 1, true), M.cop, [x, 0.72 + 0.82 * size * k, 0]).material.side = THREE.DoubleSide;
  put(group.heater, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.1, 0.9, 0.05], [0, 1.15, 0.2], [0.1, 0.9, 0.05]].map(p => new THREE.Vector3(...(p as V)))), 24, 0.018, 8), M.cop);
  await rest();
  // Feed valve and its lines
  const v = group.valve; put(v, new THREE.BoxGeometry(0.62, 0.3, 0.36), M.steel, [0, 0.28, 0.62]); put(v, cyl(0.13, 0.13, 0.34), M.dark, [-0.16, 0.56, 0.62]); put(v, cyl(0.13, 0.13, 0.34), M.dark, [0.16, 0.56, 0.62]); for (const x of [-0.38, 0.38]) put(v, cyl(0.075, 0.075, 0.16, 6), M.foil, [x, 0.28, 0.62], [0, 0, H]);
  for (const s of [-1, 1]) put(v, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[s * 0.42, 0.28, 0.62], [s * 0.66, 0.28, 0.6], [s * 0.72, 0.2, 0.42], [s * 0.68, 0.16, 0.3]].map(p => new THREE.Vector3(...(p as V)))), 32, 0.032, 12), M.steel);
  for (let i = 0; i < unit.seals; i++) put(group.seal, new THREE.TorusGeometry(0.085, 0.026, 14, 40), M.rub, [(i - (unit.seals - 1) / 2) * 0.23, 0.28, 0.84]);
  // Controller
  const c = group.controller; put(c, new THREE.BoxGeometry(1.15, 0.6, 0.26), M.box, [0, 0.52, -0.82]); for (let i = 0; i < 9; i++) put(c, new THREE.BoxGeometry(0.035, 0.52, 0.07), M.dark, [-0.48 + i * 0.12, 0.52, -0.98]); for (const x of [-0.3, 0, 0.3]) put(c, cyl(0.07, 0.07, 0.1, 24), M.foil, [x, 0.86, -0.82]);
  // Thruster
  const th = group.thruster, prof: THREE.Vector2[] = []; for (let i = 0; i <= 30; i++) { const k = i / 30; prof.push(new THREE.Vector2(0.1 + 0.4 * Math.pow(k, 0.62), -k * 0.95)); } for (let i = 30; i >= 0; i--) { const k = i / 30; prof.push(new THREE.Vector2(0.075 + 0.4 * Math.pow(k, 0.62), -k * 0.95)); }
  put(th, new THREE.LatheGeometry(prof, 72), M.bell, [0, -0.62, 0]).material.side = THREE.DoubleSide; put(th, cyl(0.21, 0.21, 0.34), M.ti, [0, -0.34, 0]); put(th, cyl(0.21, 0.1, 0.13), M.ti, [0, -0.565, 0]); put(th, cyl(0.36, 0.36, 0.06), M.steel, [0, -0.13, 0]); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; put(th, cyl(0.03, 0.03, 0.06, 6), M.dark, [Math.cos(a) * 0.29, -0.19, Math.sin(a) * 0.29]); } put(th, new THREE.TorusGeometry(0.225, 0.02, 10, 48), M.foil, [0, -0.42, 0], [H, 0, 0]);

  await rest();
  const solids: { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; e: THREE.LineSegments; rim: THREE.Mesh; id: string | null; plain: THREE.MeshBasicMaterial; base: THREE.Color }[] = [];
  scene.traverse(o => { if (o instanceof THREE.Mesh) solids.push({ m: o as any, e: null as any, rim: null as any, id: o.parent?.userData.id ?? null, plain: new THREE.MeshBasicMaterial({ color: '#132434', toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), base: (o as any).material.color.clone() }); });
  let sel = '', ink = false, apart = 0, goal = 0, yaw = still ? 0.62 : -0.5, pitch = 0.27, toYaw = 0.62, raf = 0, w = 1, h = 1;
  const paint = () => { for (const s of solids) { const on = s.id === sel, bad = !!s.id && unit.bad.includes(s.id), std = s.m.userData.std ??= s.m.material;
      if (ink && !s.e) { s.e = new THREE.LineSegments(new THREE.EdgesGeometry(s.m.geometry, 24), new THREE.LineBasicMaterial({ toneMapped: false })); const out = new THREE.MeshBasicMaterial({ side: THREE.BackSide, toneMapped: false }); out.onBeforeCompile = p => { p.vertexShader = p.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.011;'); }; s.rim = new THREE.Mesh(s.m.geometry, out); s.rim.raycast = () => {}; s.m.add(s.e, s.rim); }
      if (s.e) for (const x of [s.e, s.rim]) { x.visible = ink; (x.material as THREE.LineBasicMaterial).color.set(on ? (bad ? '#ffb84d' : '#ffffff') : bad ? '#b9863c' : '#5f97c9'); }
      s.m.material = (ink ? s.plain : std) as any; std.color.copy(s.base); std.emissive.set(on ? (bad ? '#ff9a1f' : '#2f7fe0') : '#000'); std.emissiveIntensity = on ? (bad ? 0.75 : 0.42) : 0; if (bad && !on) std.color.lerp(new THREE.Color('#ffb84d'), 0.6); } };
  // Shaders compile in the background where the browser allows it.
  paint(); const first = Math.sin(yaw); cam.position.set(first * 10, 3, 10); cam.lookAt(0, 0, 0); await r.compileAsync(scene, cam).catch(() => {}); await rest();
  const tags = [...labels.querySelectorAll<HTMLElement>('[data-p]')], q = new THREE.Vector3();
  const draw = () => { raf = 0; const da = goal - apart, dy = toYaw - yaw; apart = still || Math.abs(da) < 0.002 ? goal : apart + da * 0.11; yaw = still || Math.abs(dy) < 0.002 ? toYaw : yaw + dy * 0.11;
    for (const id of Object.keys(AWAY)) group[id].position.set(...(AWAY[id].map(n => n * apart) as V));
    const wide = w / h, dist = (9.6 + apart * 5.4) * Math.max(1, 0.92 / wide); cam.aspect = wide; cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, 0.12 - apart * 0.1 + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(apart * 0.25, 0.12 - apart * 0.1, 0); cam.updateProjectionMatrix(); r.render(scene, cam);
    for (const t of tags) { const id = t.dataset.p!, s = SPOT[id]; q.set(s[0] + AWAY[id][0] * apart, s[1] + AWAY[id][1] * apart, s[2] + AWAY[id][2] * apart).project(cam); t.style.transform = `translate(${((q.x + 1) / 2) * w}px,${((1 - q.y) / 2) * h}px)`; t.style.opacity = apart > 0.35 || id === sel ? '1' : '0'; }
    if (apart !== goal || yaw !== toYaw) ask(); };
  const ask = () => { raf ||= requestAnimationFrame(draw); };
  const ro = new ResizeObserver(() => { w = box.clientWidth || 1; h = box.clientHeight || 1; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(w, h); ask(); }); ro.observe(box);
  let d: { x: number; y: number; yaw: number; pitch: number; moved: boolean } | null = null; const ray = new THREE.Raycaster();
  const down = (e: PointerEvent) => { d = { x: e.clientX, y: e.clientY, yaw: toYaw, pitch, moved: false }; };
  const move = (e: PointerEvent) => { if (!d) return; const x = e.clientX - d.x, y = e.clientY - d.y; if (!d.moved && Math.hypot(x, y) < 6) return; if (!d.moved) { d.moved = true; box.setPointerCapture(e.pointerId); } toYaw = yaw = d.yaw - x * 0.008; if (e.pointerType === 'mouse') pitch = Math.max(-0.5, Math.min(1.2, d.pitch + y * 0.006)); ask(); };
  const up = (e: PointerEvent) => { const was = d; d = null; if (!was || was.moved || e.type !== 'pointerup') return; const b = box.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), cam); const hit = ray.intersectObjects(Object.values(group).filter(g => g.visible).flatMap(g => g.children), false)[0]; if (hit) onPick(hit.object.parent!.userData.id); };
  box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move); box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  return { pick: (id: string) => { sel = id; paint(); ask(); }, apart: (n: number) => { goal = n; ask(); }, drawing: (on: boolean) => { ink = on; paint(); ask(); },
    end: () => { cancelAnimationFrame(raf); ro.disconnect(); scene.traverse(o => { if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) { o.geometry.dispose(); [o.material].flat().forEach((m: THREE.Material) => m.dispose()); } }); env.dispose(); pm.dispose(); r.dispose(); r.domElement.remove(); box.removeEventListener('pointerdown', down); box.removeEventListener('pointermove', move); box.removeEventListener('pointerup', up); box.removeEventListener('pointercancel', up); } };
}
