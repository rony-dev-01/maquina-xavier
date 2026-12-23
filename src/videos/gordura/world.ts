// Cozinha da festa da gordura: mundo 3D pintado (bancada, armarios, janela, fogao com frigideira,
// geladeira, luminaria) + ajudante sem marca com gaveta que abre. Luz/contorno/desfoque vem da maquina
// Xavier (lights/shade/ink/lensblur/grade copiados da Pisa); aqui so o cenario e a pose por quadro.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, Kit } from "./build";
import { ctex, rep } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone, twoTone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, SHOTS, camAt, ShotDef, T_AJUDANTE, T_BATATA, clamp01, smooth } from "./story";

export const loadKit = async (): Promise<Kit> => ({});

const at = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
const box = (b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: THREE.Material) =>
  b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1)), m);
const cyl = (r0: number, r1: number, h: number, n = 28) => new THREE.CylinderGeometry(r1, r0, h, n).translate(0, h / 2, 0);

const tileTex = () => ctex("gorduraPiso", 512, 512, (g) => {
  g.fillStyle = "#e8dcc4"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    g.fillStyle = (i + j) % 2 ? "#dfd0ae" : "#efe4cc";
    g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122);
  }
  g.strokeStyle = "rgba(140,115,80,0.55)"; g.lineWidth = 4;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke(); }
});
const wallTex = () => ctex("gorduraParede", 512, 512, (g) => {
  g.fillStyle = "#f3e2b8"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(214,178,110,0.35)";
  for (let y = 0; y < 512; y += 64) g.fillRect(0, y, 512, 5);
  for (let x = 0; x < 512; x += 128) g.fillRect(x, 0, 5, 512);
});

export class World {
  root = new THREE.Group();
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private fog = new THREE.Fog("#f3e2b8", 14, 60);
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4();
  private sph = new THREE.Sphere();
  private v = new THREE.Vector3();
  private sunCache = new Map<number, THREE.Vector3>();
  private windowPane: THREE.Mesh;
  private lampShade: THREE.Mesh;
  private oilDrops: THREE.Mesh[] = [];
  private puddle: THREE.Mesh;
  private fryer = new THREE.Group();
  private drawer = new THREE.Group();
  private fries: THREE.Mesh[] = [];
  private steam: THREE.Mesh[] = [];
  private panOil: THREE.Mesh;

  constructor(_kit: Kit) {
    const R = this.root;
    this.hemi = new THREE.HemisphereLight("#fff2d8", "#8a6a4a", 0.7);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);

    const M: Record<string, THREE.Material> = {
      piso: lam("gPiso", () => ({ map: rep(tileTex(), 3, 3) })),
      parede: lam("gParede", () => ({ map: rep(wallTex(), 3, 2) })),
      paredeLado: lam("gParedeLado", () => ({ color: "#ecd9ae" })),
      bancada: lam("gBancada", () => ({ color: "#8a5a34" })),
      tampo: lam("gTampo", () => ({ color: "#d9c9a8" })),
      armario: lam("gArmario", () => ({ color: "#1f8a80" })),
      armario2: lam("gArmario2", () => ({ color: "#35938c" })),
      geladeira: lam("gGeladeira", () => ({ color: "#cfd8dc" })),
      fogao: lam("gFogao", () => ({ color: "#3a3d47" })),
      panela: lam("gPanela", () => ({ color: "#23242c" })),
      madeira: lam("gMadeira", () => ({ color: "#a8724a" })),
      cortina: lam("gCortina", () => ({ color: "#e86a3c" })),
      planta: lam("gPlanta", () => ({ color: "#4f9a43" })),
      vaso: lam("gVaso", () => ({ color: "#c0603f" })),
    };
    const b = new Batch();
    // piso e paredes (fundo z=2.3, lados abertos para a camera)
    b.add(boxGeo(V(-4.2, -0.08, -3.4), V(4.2, 0, 2.3)), M.piso);
    box(b, -4.2, 0, 2.3, 4.2, 3.6, 2.45, M.parede);
    box(b, -4.2, 0, -1.2, -4.05, 3.6, 2.45, M.paredeLado);
    box(b, 4.05, 0, -1.2, 4.2, 3.6, 2.45, M.paredeLado);
    // bancada corrida com armarios embaixo e tampo
    box(b, -3.4, 0, 1.45, 2.6, 0.86, 2.28, M.armario);
    box(b, -3.5, 0.86, 1.38, 2.7, 0.95, 2.32, M.tampo);
    for (let i = 0; i < 6; i++) { // portinhas
      const x = -3.25 + i * 0.98;
      box(b, x, 0.1, 1.42, x + 0.84, 0.76, 1.46, i % 2 ? M.armario2 : M.armario);
      box(b, x + 0.66, 0.62, 1.38, x + 0.78, 0.66, 1.42, M.madeira);
    }
    // armarios altos
    box(b, -3.4, 2.15, 1.85, -1.1, 3.15, 2.3, M.armario);
    box(b, 1.7, 2.15, 1.85, 2.6, 3.15, 2.3, M.armario2);
    for (let i = 0; i < 3; i++) box(b, -3.3 + i * 0.74, 2.25, 1.82, -2.66 + i * 0.74, 3.05, 1.86, M.armario2);
    // janela no meio (vidro troca noite/manha), moldura e cortinas
    box(b, -0.75, 1.55, 2.26, 1.35, 3.0, 2.32, M.madeira);
    box(b, 0.26, 1.55, 2.24, 0.34, 3.0, 2.3, M.madeira);
    box(b, -0.75, 2.24, 2.24, 1.35, 2.32, 2.3, M.madeira);
    box(b, -1.0, 1.45, 2.12, -0.72, 3.1, 2.24, M.cortina);
    box(b, 1.32, 1.45, 2.12, 1.6, 3.1, 2.24, M.cortina);
    // geladeira a direita com ima coloridos
    box(b, 2.85, 0, 1.35, 3.85, 2.25, 2.3, M.geladeira);
    box(b, 2.85, 1.45, 1.32, 3.85, 1.5, 1.36, M.fogao);
    box(b, 3.68, 0.95, 1.3, 3.74, 1.35, 1.34, M.fogao);
    // fogao a esquerda com bocas
    box(b, -2.75, 0.95, 1.5, -1.55, 1.02, 2.25, M.fogao);
    for (const [x, z] of [[-2.45, 1.75], [-1.85, 1.75], [-2.45, 2.05], [-1.85, 2.05]] as const)
      b.add(cyl(0.16, 0.16, 0.03, 20), M.panela, at(x, 1.02, z));
    // prateleira com potes, planta no canto, tapete
    box(b, -3.9, 1.9, 1.9, -3.45, 1.96, 2.3, M.madeira);
    b.add(cyl(0.17, 0.13, 0.34, 14), M.vaso, at(-3.65, 0, 0.7));
    b.add(new THREE.SphereGeometry(0.34, 14, 10), M.planta, at(-3.65, 0.62, 0.7));
    b.add(new THREE.SphereGeometry(0.24, 12, 9), M.planta, at(-3.42, 0.5, 0.62));
    box(b, -1.15, 0.005, -0.15, 1.15, 0.025, 0.85, M.cortina);
    box(b, -1.15, 0.026, 0.55, 1.15, 0.032, 0.68, M.madeira);
    b.build(R);

    // vidro da janela (noite azul / manha clara) e lua/sol desenhados por cor
    this.windowPane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.98, 1.34),
      new THREE.MeshBasicMaterial({ color: "#1d2b52" }),
    );
    this.windowPane.position.set(0.3, 2.28, 2.29);
    this.windowPane.rotation.y = Math.PI;
    R.add(this.windowPane);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), new THREE.MeshBasicMaterial({ color: "#ffeeb0" }));
    moon.position.set(0.85, 2.62, 2.28); moon.rotation.y = Math.PI; moon.name = "lua";
    R.add(moon);
    const starMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    for (let i = 0; i < 14; i++) {
      const st = new THREE.Mesh(new THREE.CircleGeometry(0.018 + (i % 3) * 0.008, 8), starMat);
      st.position.set(-0.55 + (i * 0.37) % 1.7, 1.8 + (i * 0.29) % 1.0, 2.28);
      st.rotation.y = Math.PI; st.name = "estrela"; R.add(st);
    }
    const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), new THREE.MeshBasicMaterial({ color: "#ffd23c" }));
    sunDisc.position.set(-0.35, 2.66, 2.28); sunDisc.rotation.y = Math.PI; sunDisc.name = "sol";
    R.add(sunDisc);
    const cloudMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    for (const [cx2, cy2] of [[0.55, 2.5], [0.95, 2.72], [-0.1, 2.05]] as const) {
      const cl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), cloudMat);
      cl.scale.set(1.6, 0.55, 0.2); cl.position.set(cx2, cy2, 2.27); cl.name = "nuvem"; R.add(cl);
    }
    // imas coloridos na geladeira
    for (let i = 0; i < 6; i++) {
      const im = new THREE.Mesh(new THREE.CircleGeometry(0.045, 12),
        new THREE.MeshBasicMaterial({ color: ["#e86a3c", "#ffd23c", "#0ea5a4", "#e85d8a", "#7ac74f", "#5b8def"][i] }));
      im.position.set(3.05 + (i % 3) * 0.28, 1.95 - Math.floor(i / 3) * 0.3, 1.34);
      im.rotation.y = Math.PI; R.add(im);
    }

    // luminaria pendurada (luz quente da noite)
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 6), new THREE.MeshBasicMaterial({ color: "#23242c" }));
    cord.position.set(-0.6, 3.25, 0.6); R.add(cord);
    this.lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.34, 0.3, 20, 1, true),
      twoTone(new THREE.MeshLambertMaterial({ color: "#e8b93c", side: THREE.DoubleSide, emissive: "#7a5210" })),
    );
    this.lampShade.position.set(-0.6, 2.82, 0.6);
    R.add(this.lampShade);

    // frigideira no fogao com oleo borbulhando
    const pan = new THREE.Group();
    const panBody = new THREE.Mesh(cyl(0.42, 0.48, 0.1, 26), M.panela);
    panBody.castShadow = true;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.035, 0.09), M.panela);
    handle.position.set(-0.58, 0.06, 0);
    this.panOil = new THREE.Mesh(new THREE.CircleGeometry(0.36, 26).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#f5be50" }));
    this.panOil.position.y = 0.085;
    pan.add(panBody, handle, this.panOil);
    pan.position.set(-1.95, 1.06, 1.82);
    R.add(pan);
    // gotinhas de oleo espirrando (esferas douradas em arco)
    const dropMat = new THREE.MeshBasicMaterial({ color: "#ffd23c" });
    for (let i = 0; i < 16; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.028 + (i % 3) * 0.01, 8, 6), dropMat);
      this.oilDrops.push(d); R.add(d);
    }
    // poca de oleo no chao (cena 2 em diante, some na 5)
    this.puddle = new THREE.Mesh(new THREE.CircleGeometry(0.85, 30).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: "#f5be50", transparent: true, opacity: 0.75 }));
    this.puddle.position.set(0.15, 0.03, 0.25);
    this.puddle.scale.set(1.25, 1, 0.8);
    R.add(this.puddle);

    // ajudante: fritadeira preta sem marca sobre a bancada, gaveta que desliza
    const black = twoTone(new THREE.MeshLambertMaterial({ color: "#15161a" }));
    const black2 = twoTone(new THREE.MeshLambertMaterial({ color: "#23252c" }));
    const bodyF = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.78, 0.66), black);
    bodyF.position.y = 0.39; bodyF.castShadow = true;
    const topF = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.58), black2);
    topF.position.y = 0.82;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.03),
      new THREE.MeshBasicMaterial({ color: "#123524" }));
    panel.position.set(0, 0.66, -0.34);
    this.fryer.add(bodyF, topF, panel);
    for (let i = 0; i < 3; i++) { // luzinhas verdes do painel
      const led = new THREE.Mesh(new THREE.CircleGeometry(0.022, 10), new THREE.MeshBasicMaterial({ color: "#39ff88" }));
      led.position.set(-0.12 + i * 0.12, 0.66, -0.36); led.rotation.y = Math.PI;
      this.fryer.add(led);
    }
    const drawerBox = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.34, 0.52), black2);
    drawerBox.position.set(0, 0.24, -0.1); drawerBox.castShadow = true;
    const drawerFace = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.05), black);
    drawerFace.position.set(0, 0.26, -0.38);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.07),
      twoTone(new THREE.MeshLambertMaterial({ color: "#d93a2b" })));
    grip.position.set(0, 0.34, -0.44);
    this.drawer.add(drawerBox, drawerFace, grip);
    this.fryer.add(this.drawer);
    // batatinhas douradas dentro da gaveta
    const fryMat = twoTone(new THREE.MeshLambertMaterial({ color: "#f7c948" }));
    for (let i = 0; i < 14; i++) {
      const fry = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.34, 0.095), fryMat);
      fry.position.set(-0.2 + (i % 5) * 0.1, 0.48, -0.24 + Math.floor(i / 5) * 0.12);
      fry.rotation.set((i % 3 - 1) * 0.35, i * 0.7, (i % 4 - 1.5) * 0.3);
      fry.castShadow = true;
      this.fries.push(fry); this.drawer.add(fry);
    }
    this.fryer.position.set(0.85, 0.95, 1.78);
    R.add(this.fryer);
    // vapor subindo da gaveta aberta
    const steamMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.18, depthWrite: false });
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), steamMat);
      this.steam.push(s); R.add(s);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.1; cam.far = 80; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.2 + 3, 7, 16);
    this.sun.position.copy(focus).addScaledVector(sunDir, 30); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 4; sc.far = 70; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term;
    TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    untone(id === 1 ? "#3a2c22" : "#f3e2b8", this.fog.color); this.fog.near = 12; this.fog.far = 45;
    scene.fog = this.fog;
    scene.background = untone(id === 1 ? "#241a30" : "#f7e8c4");

    // noite x manha na janela e na luminaria
    (this.windowPane.material as THREE.MeshBasicMaterial).color.set(id === 1 ? "#1d2b52" : "#bfe3f5");
    this.root.traverse((o) => {
      if (o.name === "lua" || o.name === "estrela") o.visible = id === 1;
      if (o.name === "sol" || o.name === "nuvem") o.visible = id > 1;
    });
    (this.lampShade.material as THREE.MeshLambertMaterial).emissive.set(id === 1 ? "#a86f14" : "#3a2c08");

    // oleo espirrando da frigideira: festa e manha do escorregao; para quando o ajudante entra
    const sizzle = id <= 2 ? 1 : 0;
    this.oilDrops.forEach((d, i) => {
      d.visible = sizzle > 0;
      if (!d.visible) return;
      const u = ((t * 1.6 + i / this.oilDrops.length) % 1 + 1) % 1;
      const a = i * 2.4;
      d.position.set(-1.95 + Math.cos(a) * 0.42 * u, 1.16 + Math.sin(u * Math.PI) * (0.34 + (i % 4) * 0.07), 1.82 + Math.sin(a) * 0.42 * u);
      d.scale.setScalar(1 - u * 0.4);
    });
    this.panOil.visible = id <= 3;
    // poca aparece na cena 2 e some na paz da cena 5
    const pud = id === 2 || id === 3 ? 0.75 : id === 4 ? 0.4 : 0;
    (this.puddle.material as THREE.MeshBasicMaterial).opacity = pud;
    this.puddle.visible = pud > 0;

    // ajudante entra deslizando na cena 3, gaveta abre na 4 e fica aberta
    const enter = id < 3 ? 0 : id === 3 ? smooth((t - (T_AJUDANTE - 0.07)) / 0.9) : 1;
    this.fryer.visible = enter > 0;
    this.fryer.position.x = 0.85 + (1 - enter) * 2.6;
    this.fryer.position.y = 0.95 + Math.sin(enter * Math.PI) * 0.12;
    const open = id < 4 ? 0 : smooth((t - (T_BATATA - 0.07)) / 0.7);
    this.drawer.position.z = -open * 0.42;
    this.fries.forEach((fry, i) => {
      fry.visible = open > 0.25;
      fry.position.y = 0.48 + Math.abs(Math.sin(t * 7 + i * 1.3)) * 0.07 * open;
    });
    this.steam.forEach((st, i) => {
      st.visible = open > 0.4;
      if (!st.visible) return;
      const u = ((t * 0.55 + i / this.steam.length) % 1 + 1) % 1;
      st.position.set(0.85 + Math.sin(i * 2.7 + t) * 0.14, 1.55 + u * 0.75, 1.35);
      st.scale.setScalar(0.6 + u * 1.5);
      (st.material as THREE.MeshBasicMaterial).opacity = 0.18 * (1 - u);
    });

    // elenco (heroi + monstrinhos) nos cartoes chapados
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right, sun: sunDir });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e3 of fused) e3.bind();
    return focus;
  }
}
export { clamp01 };
