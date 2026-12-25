/** The circuit board that you walk along. Everything that you have learned has power. */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export interface MapChip {
  id: string;
  title: string;
  boss?: boolean;
  /** on: learned, due: has to be refreshed, now: the next one, off: still to come */
  state: 'on' | 'due' | 'now' | 'off';
}
const GAP = 3.05;
const SIDE = 1.72;
const WIDE = 7.5;
/** Where the camera stands when the upper edge of the board is just below the title. */
const TOP = 2.75;

export class Board3D {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(30, 1, 0.1, 120);
  private root = new Group();
  private frame = 0;
  private z = 0;
  private goal = 0;
  private speed = 0;
  private max = 0;
  private pulses: { mesh: InstancedMesh; paths: Vector3[][] } | null = null;
  private leds: { mat: MeshStandardMaterial; glow?: MeshBasicMaterial; state: MapChip['state']; full: number }[] = [];
  private anchors: Vector3[] = [];
  private dead = false;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private entry = 1;
  /** Is called with the place of every label in pixels. */
  onPlace: (at: { x: number; y: number; show: boolean }[]) => void = () => {};

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene.add(this.sky);
    const sun = this.sun;
    sun.position.set(-5, 11, -3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 11, bottom: -11, near: 1, far: 30 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target, this.root);
  }
  private sky = new HemisphereLight('#ffffff', '#5a6f9c', 1.9);
  private sun = new DirectionalLight('#fff3dd', 2.4);

  static place(i: number): [number, number] {
    return [i % 2 ? SIDE : -SIDE, 2.1 + i * GAP];
  }

  show(chips: MapChip[], title: string, mask: string, night: boolean, focus: number, fresh: boolean): void {
    this.sky.intensity = night ? 1.25 : 1.9;
    this.sun.intensity = night ? 1.5 : 2.4;
    this.root.traverse((o: Object3D) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      for (const x of [m.material].flat()) (x as MeshStandardMaterial | undefined)?.map?.dispose(), x?.dispose();
    });
    this.root.clear();
    this.leds = [];
    this.anchors = [];
    const n = chips.length;
    const long = 2.1 + (n - 1) * GAP + 3.4;
    const base = new Color(mask);
    const lift = (k: number) => base.clone().offsetHSL(0, 0, k);
    const std = (color: Color | string, rough = 0.6, metal = 0) => new MeshStandardMaterial({ color, roughness: rough, metalness: metal });

    /* The board itself, with a pale core that shows at the edge */
    const slab = new Mesh(new RoundedBoxGeometry(WIDE, 0.22, long, 3, 0.1), std(base, 0.72));
    slab.position.set(0, -0.11, long / 2);
    slab.receiveShadow = true;
    slab.castShadow = true;
    const core = new Mesh(new BoxGeometry(WIDE - 0.03, 0.08, long - 0.03), std('#d9cfa6', 0.9));
    core.position.set(0, -0.12, long / 2);
    core.scale.setScalar(1.006);
    this.root.add(slab, core);

    /* Copper: a bus of three lines from chip to chip */
    const paths: Vector3[][] = [];
    const gold = new MeshStandardMaterial({ color: '#f3c25e', roughness: 0.3, metalness: 0.65, emissive: '#a86c00', emissiveIntensity: 0.55, side: DoubleSide });
    const cold = std(lift(night ? 0.1 : 0.085), 0.7);
    cold.side = DoubleSide;
    for (let i = 0; i < n - 1; i++) {
      const [x0, z0] = Board3D.place(i);
      const [x1, z1] = Board3D.place(i + 1);
      const on = chips[i]!.state === 'on' || chips[i]!.state === 'due';
      for (const o of [-0.29, 0, 0.29]) {
        const s = Math.sign(x1 - x0);
        const mid = (z0 + z1) / 2 + 0.05 - o * s;
        const c = 0.34;
        const pts = [new Vector3(x0 + o, 0, z0), new Vector3(x0 + o, 0, mid - c), new Vector3(x0 + o + s * c, 0, mid), new Vector3(x1 + o - s * c, 0, mid), new Vector3(x1 + o, 0, mid + c), new Vector3(x1 + o, 0, z1)];
        this.root.add(new Mesh(ribbon(pts, 0.105), on ? gold : cold));
        if (on) paths.push(pts);
      }
    }
    /* Copper that leads nowhere in particular, as on every board */
    let s = title.length * 97 + 11;
    const rnd = () => ((s = (s * 48271) % 2147483647), s / 2147483647);
    for (let i = 0; i < n * 2; i++) {
      const left = rnd() < 0.5 ? -1 : 1;
      const x = left * (3.2 + rnd() * 0.35);
      const z = rnd() * (long - 4) + 1;
      const w = 1 + rnd() * 2.5;
      this.root.add(new Mesh(ribbon([new Vector3(x, 0, z), new Vector3(x, 0, z + w), new Vector3(x - left * 0.35, 0, z + w + 0.35), new Vector3(x - left * 0.35, 0, z + w + 1)], 0.05), cold));
    }
    /* Holes with a gold rim */
    const rims = new InstancedMesh(new CylinderGeometry(0.11, 0.11, 0.02, 18), std('#e6b450', 0.3, 0.7), n * 6);
    const holes = new InstancedMesh(new CylinderGeometry(0.05, 0.05, 0.03, 12), std('#0c1020', 1), n * 6);
    const m4 = new Matrix4();
    for (let i = 0; i < n * 6; i++) {
      const x = (rnd() < 0.5 ? -1 : 1) * (2.95 + rnd() * 0.6);
      const z = 0.5 + rnd() * (long - 1);
      rims.setMatrixAt(i, m4.makeTranslation(x, 0.006, z));
      holes.setMatrixAt(i, m4.makeTranslation(x, 0.012, z));
    }
    this.root.add(rims, holes);
    for (const [x, z] of [[-3.3, 0.45], [3.3, 0.45], [-3.3, long - 0.45], [3.3, long - 0.45]] as const) {
      const r = new Mesh(new CylinderGeometry(0.27, 0.27, 0.02, 28), std('#e6b450', 0.3, 0.7));
      r.position.set(x, 0.006, z);
      const h = new Mesh(new CylinderGeometry(0.16, 0.16, 0.03, 24), std('#0c1020', 1));
      h.position.set(x, 0.012, z);
      this.root.add(r, h);
    }
    /* Small parts around the chips */
    const caps = new InstancedMesh(new BoxGeometry(0.34, 0.16, 0.18), std('#b98d5a', 0.7), n * 3);
    const ends = new InstancedMesh(new BoxGeometry(0.4, 0.13, 0.17), std('#d5dae3', 0.35, 0.8), n * 3);
    caps.castShadow = true;
    for (let i = 0; i < n * 3; i++) {
      const [cx, cz] = Board3D.place(Math.floor(i / 3));
      const x = cx + Math.sign(cx) * (1.32 + rnd() * 0.16);
      const z = cz - 0.5 + (i % 3) * 0.48;
      caps.setMatrixAt(i, m4.makeTranslation(x, 0.09, z));
      ends.setMatrixAt(i, m4.makeTranslation(x, 0.075, z));
    }
    this.root.add(caps, ends);

    /* The chips */
    const epoxy = std('#12141b', 0.5);
    const tin = std('#cfd5df', 0.3, 0.85);
    const lid = std('#b9c0cc', 0.32, 0.8);
    chips.forEach((c, i) => {
      const [x, z] = Board3D.place(i);
      const g = new Group();
      const [w, d] = c.boss ? [2.15, 1.95] : [1.72, 1.36];
      const body = new Mesh(new RoundedBoxGeometry(w, 0.36, d, 3, 0.06), epoxy);
      body.position.y = 0.26;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      if (c.boss) {
        const top = new Mesh(new RoundedBoxGeometry(w * 0.72, 0.1, d * 0.72, 3, 0.04), lid);
        top.position.y = 0.48;
        top.castShadow = true;
        g.add(top);
      } else {
        const pins = new InstancedMesh(new BoxGeometry(0.13, 0.05, 0.24), tin, 12);
        for (let k = 0; k < 12; k++) pins.setMatrixAt(k, m4.makeTranslation(-w / 2 + 0.2 + (k % 6) * ((w - 0.4) / 5), 0.05, (k < 6 ? -1 : 1) * (d / 2 + 0.07)));
        g.add(pins);
      }
      const mark = new Mesh(new PlaneGeometry(w * 0.86, d * 0.8), new MeshBasicMaterial({ map: marking(c.boss ? 'BOSS' : `U${i + 1}`, c.state === 'on' || c.state === 'due', !!c.boss), transparent: true }));
      mark.rotation.x = -Math.PI / 2;
      mark.position.y = c.boss ? 0.535 : 0.445;
      g.add(mark);
      const color = { on: '#2fe070', due: '#ff9a2e', now: '#ffc53d', off: '#39415a' }[c.state];
      const mat = new MeshStandardMaterial({ color: c.state === 'off' ? color : '#000000', emissive: color, emissiveIntensity: c.state === 'off' ? 0 : 1, roughness: 0.4 });
      const led = new Mesh(new RoundedBoxGeometry(0.26, 0.16, 0.18, 2, 0.04), mat);
      led.position.set(-Math.sign(x) * (w / 2 + 0.32), 0.09, -d / 2 + 0.12);
      let glow: MeshBasicMaterial | undefined;
      if (c.state !== 'off') {
        glow = new MeshBasicMaterial({ map: halo(), color, transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: night ? 0.85 : 0.6 });
        const h = new Mesh(new PlaneGeometry(1.7, 1.7), glow);
        h.rotation.x = -Math.PI / 2;
        h.position.set(led.position.x, 0.19, led.position.z);
        g.add(h);
      }
      this.leds.push({ mat, glow, state: c.state, full: night ? 0.85 : 0.6 });
      g.add(led);
      g.position.set(x, 0, z);
      this.root.add(g);
      this.anchors.push(new Vector3(x - Math.sign(x) * (w / 2 + 0.28), 0.05, z - 0.42));
    });

    /* White print */
    const print = new Mesh(new PlaneGeometry(6.4, 0.9), new MeshBasicMaterial({ map: silk(title), transparent: true }));
    print.rotation.x = -Math.PI / 2;
    print.position.set(0, 0.012, 0.62);
    this.root.add(print);

    /* Current that runs through finished parts */
    this.pulses = null;
    if (paths.length && !this.calm) {
      const mesh = new InstancedMesh(new SphereGeometry(0.075, 10, 8), new MeshBasicMaterial({ color: '#fff6d8' }), paths.length);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.pulses = { mesh, paths };
    }
    this.max = Math.max(TOP, long - 4.9);
    this.goal = this.keep(Board3D.place(focus)[1] - 3.1);
    if (fresh || this.calm) this.z = this.goal;
    this.entry = fresh && !this.calm ? 0 : 1;
    this.resize();
    this.wake();
  }
  private keep(z: number, slack = 0): number {
    return Math.max(TOP - slack, Math.min(this.max + slack, z));
  }
  resize(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement!;
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.wake();
  }
  drag(px: number): void {
    const k = 0.0165 * (700 / this.canvas.clientHeight);
    this.goal = this.keep(this.goal - px * k, 0.4);
    this.z = this.goal;
    this.speed = -px * k;
    this.wake();
  }
  fling(): void {
    this.goal = this.keep(this.goal + this.speed * 14);
    this.speed = 0;
  }
  wheel(d: number): void {
    this.goal = this.keep(this.goal + d * 0.01);
    this.wake();
  }
  goTo(i: number): void {
    this.goal = this.keep(Board3D.place(i)[1] - 3.1);
    this.wake();
  }
  pause(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
  wake(): void {
    if (!this.frame && !this.dead) this.frame = requestAnimationFrame(this.tick);
  }
  private tick = (now: number): void => {
    this.frame = 0;
    if (this.dead) return;
    this.z += (this.goal - this.z) * 0.14;
    this.entry += (1 - this.entry) * 0.09;
    const narrow = Math.max(1, 0.78 / this.camera.aspect);
    const far = 1.03 * narrow;
    this.camera.position.set(0, 12.2 * far, this.z + 3.2 + 9.4 * far);
    this.camera.lookAt(0, 0, this.z + 3.15);
    this.root.position.y = (1 - this.entry) * -2.5;
    this.root.rotation.x = (1 - this.entry) * 0.5;
    this.sun.position.z = this.z - 1;
    this.sun.target.position.set(0, 0, this.z + 4);
    const t = now / 1000;
    if (this.pulses) {
      const m = new Matrix4();
      const v = new Vector3();
      this.pulses.paths.forEach((p, i) => {
        along(p, (t * 0.55 + i * 0.37) % 1, v);
        this.pulses!.mesh.setMatrixAt(i, m.makeTranslation(v.x, 0.05, v.z));
      });
      this.pulses.mesh.instanceMatrix.needsUpdate = true;
    }
    if (!this.calm)
      for (const l of this.leds)
        if (l.state === 'now' || l.state === 'due') {
          const k = 0.6 + Math.sin(t * 4) * 0.4;
          l.mat.emissiveIntensity = 0.35 + k * 0.65;
          l.glow!.opacity = l.full * k;
        }
    this.renderer.render(this.scene, this.camera);
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const p = new Vector3();
    this.onPlace(
      this.anchors.map((a) => {
        p.copy(a).applyMatrix4(this.root.matrixWorld).project(this.camera);
        const y = ((1 - p.y) / 2) * h;
        return { x: ((p.x + 1) / 2) * w, y, show: y > 10 && y < h - 20 };
      }),
    );
    if (!this.calm || Math.abs(this.goal - this.z) > 0.002 || this.entry < 0.999) this.wake();
  };
  dispose(): void {
    this.dead = true;
    this.pause();
    this.renderer.dispose();
  }
}

function ribbon(p: Vector3[], w: number): BufferGeometry {
  const v: number[] = [];
  const idx: number[] = [];
  p.forEach((q, i) => {
    const a = p[Math.max(0, i - 1)]!;
    const b = p[Math.min(p.length - 1, i + 1)]!;
    const d1 = q.clone().sub(a).normalize();
    const d2 = b.clone().sub(q).normalize();
    const d = d1.lengthSq() && d2.lengthSq() ? d1.clone().add(d2).normalize() : d1.lengthSq() ? d1 : d2;
    // At a bend the line has to be a little wider, so that it looks the same.
    const k = w / 2 / Math.max(0.5, d1.lengthSq() ? Math.abs(d.dot(d1)) : 1);
    v.push(q.x - d.z * k, 0.008, q.z + d.x * k, q.x + d.z * k, 0.008, q.z - d.x * k);
    if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2, i * 2 + 1, i * 2 - 1);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(p.flatMap(() => [0, 1, 0, 0, 1, 0])), 3));
  g.setIndex(idx);
  return g;
}
function along(p: Vector3[], k: number, out: Vector3): void {
  const len = p.slice(1).map((q, i) => q.distanceTo(p[i]!));
  let d = k * len.reduce((a, b) => a + b, 0);
  for (let i = 0; i < len.length; i++) {
    if (d <= len[i]!) return void out.copy(p[i]!).lerp(p[i + 1]!, d / len[i]!);
    d -= len[i]!;
  }
  out.copy(p.at(-1)!);
}
function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}
const texture = (c: HTMLCanvasElement): CanvasTexture => {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
function marking(text: string, on: boolean, boss: boolean): CanvasTexture {
  const [c, g] = canvas(256, 200);
  g.fillStyle = boss ? '#2b303c' : on ? '#ffffff' : '#8a92a8';
  g.font = "700 74px 'Recursive Variable', sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 108);
  g.lineWidth = 5;
  g.strokeStyle = g.fillStyle;
  g.beginPath();
  g.arc(26, 28, 9, 0, 7);
  g.stroke();
  return texture(c);
}
/** The light that an LED throws on the board. */
function halo(): CanvasTexture {
  const [c, g] = canvas(128, 128);
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  r.addColorStop(0, 'rgba(255,255,255,.95)');
  r.addColorStop(0.25, 'rgba(255,255,255,.42)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return texture(c);
}
function silk(title: string): CanvasTexture {
  const [c, g] = canvas(1024, 144);
  g.fillStyle = '#f3f7ff';
  g.font = "760 78px 'Recursive Variable', sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 78;
  while (g.measureText(title).width > 980) g.font = `760 ${--size}px 'Recursive Variable', sans-serif`;
  g.fillText(title, 512, 76);
  return texture(c);
}
