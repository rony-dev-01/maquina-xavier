// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, KID, fxNote, fxBurst, fxSplash, fxStars, fxCreak, fxRing, fxBlob, fxShadow, fxContact, fxPlank, fxDrum,
  Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import { FPS, D0, SHOTS, smooth, clamp01, T_ESCORREGA, T_AJUDANTE, T_BATATA, T_NOME } from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const vOf = (i: number) => (i * 7 + (i >> 2)) % 4;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const SWAPS: Record<number, number[]> = {};
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

export type Stage = { places: Place[]; fx: FxPlace[] };

// ---------------- elenco da festa da gordura ----------------
// Heroi proprio dele: moletom verde-agua, bone laranja para tras, cachecol amarelo.
const HERO: Outfit = {
  jacket: "#0ea5a4", pants: "#2a4a5e", boots: "#6e482c", hat: "cap", cap: "#f97316", capBack: true,
  scarf: "#ffd23c", skin: "#d98a5a", buttons: "#0b7c7b",
};

/** monstrinho de gordura: redondo amarelo, orelhinhas, bracinhos; desenho 400x400, sola em y=390 */
const monster = (expr: "festa" | "riso" | "medo" | "tchau", seed: number) => (p: Pen) => {
  const cx = 200, cy = 215, r = 128;
  const body = "#e8b93c", dark = "#c9971f", ear = "#f5d76e";
  for (const s of [-1, 1]) { // orelhas
    p.poly([[cx + s * 62, cy - r + 26], [cx + s * 108, cy - r - 62], [cx + s * 118, cy - r + 44]], body, 9);
    p.poly([[cx + s * 76, cy - r + 16], [cx + s * 102, cy - r - 34], [cx + s * 106, cy - r + 30]], ear, 0);
  }
  for (const s of [-1, 1]) { // bracinhos levantados na festa, caidos no medo
    const up = expr === "festa" || expr === "tchau" ? -88 : expr === "riso" ? -30 : 52;
    p.line([[cx + s * (r - 8), cy + 18], [cx + s * (r + 52), cy + up]], dark, 17);
    p.dot(cx + s * (r + 54), cy + up, 15, dark);
  }
  p.ell(cx, cy, r, r * 0.94, body, 10);
  p.ell(cx - 44, cy + 58, 26, 15, "#f2a18a", 0); p.ell(cx + 44, cy + 58, 26, 15, "#f2a18a", 0);
  for (const s of [-1, 1]) { // olhos grandes com brilho
    p.ell(cx + s * 46, cy - 26, 27, expr === "medo" ? 34 : 30, "#ffffff", 7);
    p.dot(cx + s * 46 + (expr === "medo" ? -s * 7 : 0), cy - 20, 12);
    p.dot(cx + s * 50, cy - 30, 4.5, "#ffffff");
  }
  if (expr === "medo") p.ell(cx, cy + 52, 19, 26, "#6e2f22", 7);
  else if (expr === "riso" || expr === "festa") { p.arc(cx, cy + 30, 44, 36, 15, 165, 10); p.ell(cx, cy + 52, 30, 17, "#6e2f22", 0); }
  else p.arc(cx, cy + 34, 36, 28, 20, 160, 9);
  for (const s of [-1, 1]) p.ell(cx + s * 56, cy + r * 0.94 + 8, 30, 13, dark, 7); // pezinhos
  void seed;
};

type Mon = { x: number; y: number; z: number; s: number; ph: number };
const MONS: Mon[] = [
  { x: -1.55, y: 0.95, z: 1.55, s: 0.72, ph: 0.0 },
  { x: -0.75, y: 0.95, z: 1.7, s: 0.85, ph: 1.7 },
  { x: 0.05, y: 0.95, z: 1.5, s: 0.8, ph: 3.1 },
  { x: -1.15, y: 0, z: 0.35, s: 0.62, ph: 4.4 },
  { x: 1.85, y: 0.95, z: 1.6, s: 0.66, ph: 5.6 },
];

const heroAt = (id: number, t: number): { x: number; y: number; z: number; fo: FrontOpts } => {
  const blink = lidAt(t, 7);
  switch (id) {
    case 1: { // espia assustado da direita, so a cabeca/corpo na borda da cozinha
      const k = smooth((t - 1.6) / 0.8);
      return { x: 1.55 - 0.45 * k, y: 0, z: -0.15, fo: { mode: "stand", expr: t > 2.2 ? "shock" : "nervous", tilt: -7 * k, look: -1, blink } };
    }
    case 2: { // entra andando, escorrega no oleo e se segura
      if (t < T_ESCORREGA - LEAD) {
        const u = clamp01((t - SHOTS[1].a / FPS) / 2.1);
        return { x: -1.9 + 1.55 * u, y: 0, z: 0.1, fo: { mode: "stroll", phase: (t * 1.7) % 1, expr: "neutral", look: 1, blink } };
      }
      const k = clamp01((t - (T_ESCORREGA - LEAD)) / 0.85);
      const slide = Math.sin(Math.min(1, k) * Math.PI * 0.62);
      return {
        x: -0.35 + 0.85 * slide, y: 0, z: 0.1,
        fo: k < 0.75
          ? { mode: "fall", expr: "shock", tilt: -16 * slide, blink: 0 }
          : { mode: "stand", expr: "nervous", tilt: -4, look: 1, blink },
      };
    }
    case 3: { // ideia: aponta/apresenta o ajudante que entra na bancada
      const k = smooth((t - (T_AJUDANTE - LEAD)) / 0.5);
      return { x: -0.45, y: Math.abs(Math.sin(t * 5)) * 0.05 * k, z: 0.05, fo: { mode: "stand", expr: k > 0.4 ? "grin" : "neutral", wave: Math.sin(t * 6) * 0.7, look: 1, blink } };
    }
    case 4: // comemora dancando ao lado da gaveta aberta
      return { x: -0.78, y: Math.abs(Math.sin(t * 6.4)) * 0.13, z: 0.05, fo: { mode: "stand", expr: "laugh", wave: Math.sin(t * 6.4), tilt: Math.sin(t * 6.4) * 4, blink } };
    default: { // paz: acena e aponta para baixo quando fala do nome na descricao
      const k = smooth((t - (T_NOME - LEAD)) / 0.45);
      return {
        x: -0.3, y: Math.abs(Math.sin(t * 3.2)) * 0.04, z: 0.05,
        fo: k > 0.05
          ? { mode: "stand", expr: "grin", point: k, look: 0, blink }
          : { mode: "stand", expr: "relief", wave: Math.sin(t * 5) * 0.8, blink },
      };
    }
  }
};

export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  LNAME = SHOTS[id - 1].light;
  findSun(cam, SUN);
  // heroi
  const h = heroAt(id, t);
  const who: Who = { i: 7, o: HERO, okey: "heroi" };
  out.places.push(person(cam, who, h.x, h.y, h.z, { side: false, mirror: false }, h.fo, { mode: "stand" }));
  blob(out, h.x, D0, h.z, 1, h.y > 0.06 ? 0.75 : 1);
  // monstrinhos
  MONS.forEach((m, i) => {
    let { x, y, z, s } = m;
    let expr: "festa" | "riso" | "medo" | "tchau" = "festa";
    const bounce = Math.abs(Math.sin(t * 5.2 + m.ph));
    if (id === 1) { y += bounce * 0.16; expr = "festa"; }
    else if (id === 2) { y += bounce * 0.07; expr = t > T_ESCORREGA ? "riso" : "festa"; }
    else if (id === 3) { expr = t > T_AJUDANTE - LEAD ? "medo" : "festa"; y += bounce * 0.03; }
    else if (id === 4) { // fogem para as bordas e somem
      const k = smooth((t - (T_BATATA - LEAD)) / 1.5);
      const dir = x < 0.4 ? -1 : 1;
      x += dir * k * 3.4; y += Math.abs(Math.sin(t * 11 + m.ph)) * 0.14 * (1 - k * 0.4);
      s *= 1 - k * 0.35; expr = "medo";
      if (k >= 1) return;
    } else { // cena 5: so um fica, acena da bancada e sai pela janela
      if (i !== 4) return;
      const k = smooth((t - 18.2) / 1.6);
      x += k * 1.7; y += bounce * 0.05 + k * 0.35; expr = "tchau";
      if (k >= 1) return;
    }
    const squash = 1 - Math.cos(t * 5.2 + m.ph) * 0.08;
    out.fx.push({
      key: `monstro|${expr}|${i % 2}`, cw: 400, ch: 400, draw: monster(expr, i),
      x, y: y + s * 0.5 * squash, z, w: s / Math.sqrt(squash), h: s * squash,
    });
    if (m.y === 0) blob(out, x, D0, z, 0.55);
  });
  // notas da festa e estrelas da comemoracao
  if (id === 1) {
    for (let i = 0; i < 3; i++) {
      const u = ((t * 0.45 + i / 3) % 1 + 1) % 1;
      out.fx.push({ key: `nota|${i}`, cw: 200, ch: 260, draw: (p) => fxNote(p, i), x: -1.3 + i * 0.75 + Math.sin(t * 2 + i) * 0.08, y: 1.75 + u * 0.65, z: 1.45, w: 0.3, h: 0.39, soft: true });
    }
  }
  return out;
};
export { FPS, smooth, clamp01 };
