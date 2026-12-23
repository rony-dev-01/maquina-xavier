// PROVA 23/12/2026 — pedido dele: "ta a mesma coisa, pesquisa porque
// nao ta legal". Esta cena usa a classe Char ORIGINAL do template dumont3d
// (nao a imitacao do motor), do jeito que o template usa: personagem de
// perfil/3-4 num cenario 3D FUNDO, camera baixa e perto viajando, luz de sol
// com sombra comprida, contorno + grade. Sem desfoque (veto dele).
// Comparar com as fotos do inventor atual: palco frontal chapado, parede
// colada atras, camera longe e reta, topo vazio.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../pisa/ink";
import { GradeEffect, GRADES, GRADE_STRENGTH } from "../pisa/grade";
import { Char, toon } from "../dumont3d/chars";

export const PROVA_FRAMES = 180; // 6s

const box = (w: number, h: number, d: number, col: string) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(col));
  m.castShadow = true; m.receiveShadow = true; return m;
};
const placaTex = () => {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 256;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#fff7e6"; g.fillRect(0, 0, 512, 256);
  g.fillStyle = "#f7c948"; g.fillRect(0, 0, 512, 44);
  g.strokeStyle = "#241726"; g.lineWidth = 10; g.strokeRect(5, 5, 502, 246);
  g.fillStyle = "#23242c"; g.textAlign = "center"; g.textBaseline = "middle";
  // fonte que CABE: mede e encolhe ate caber com margem (regra: placa nunca cortada)
  for (const [txt, y] of [["TUDO POR CAUSA", 118], ["DE UMA BATATA", 186]] as const) {
    let fs = 58; g.font = `900 ${fs}px Arial`;
    while (g.measureText(txt).width > 452 && fs > 20) { fs -= 2; g.font = `900 ${fs}px Arial`; }
    g.fillText(txt, 256, y);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

class ProvaWorld {
  root = new THREE.Group();
  fred = new Char({ shirt: "#f7c948", hair: "#6e482c", hat: "hair", collar: true });
  mulher = new Char({ shirt: "#e85d8a", hair: "#3a2a20", hat: "bun", skirt: true });
  lamp: THREE.Mesh;
  constructor() {
    const R = this.root;
    // luz do template: hemi ceu/chao + sol quente com sombra
    R.add(new THREE.HemisphereLight("#dcecff", "#b49a78", 1.0));
    const sun = new THREE.DirectionalLight("#fff3e0", 2.6);
    sun.position.set(-6, 9, 4); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02;
    const sc = sun.shadow.camera; sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.far = 40;
    R.add(sun);
    // chao de tabuas com profundidade (nao faixa chapada)
    for (let i = 0; i < 14; i++) {
      const p = box(16, 0.08, 0.62, i % 2 ? "#c98d54" : "#b87f47");
      p.position.set(0, -0.04, 3.4 - i * 0.64); R.add(p);
    }
    // parede FUNDO longe (z=-6) + parede lateral: profundidade de verdade
    const back = box(16, 7, 0.3, "#bfe0d8"); back.position.set(0, 3.5, -6); R.add(back);
    const side = box(0.3, 7, 12, "#a8d0c4"); side.position.set(-5.2, 3.5, -1); R.add(side);
    // janela grande na parede do fundo, com ceu e sol
    const win = box(2.6, 3.0, 0.12, "#aee2f5"); win.position.set(-2.6, 3.1, -5.8); R.add(win);
    const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: "#ffd23c" }));
    sunDisc.position.set(-3.2, 3.8, -5.72); R.add(sunDisc);
    for (const [x, y, w, h] of [[-2.6, 3.1, 0.1, 3.0], [-2.6, 3.1, 2.6, 0.1]] as const) {
      const m = box(w, h, 0.14, "#fff7e6"); m.position.set(x, y, -5.78); R.add(m);
    }
    // prateleiras com potes no fundo (camada longe)
    for (const y of [2.2, 3.0]) {
      const sh = box(3.2, 0.09, 0.5, "#8a5a34"); sh.position.set(2.9, y, -5.6); R.add(sh);
      ["#e85d8a", "#3da33d", "#f07818", "#2a7ab8", "#f7c948"].forEach((c, i) => {
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 14), toon(c));
        jar.castShadow = true; jar.position.set(1.7 + i * 0.6, y + 0.3, -5.6); R.add(jar);
      });
    }
    // placa INTEIRA na parede do fundo, longe da borda
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.15), new THREE.MeshBasicMaterial({ map: placaTex() }));
    placa.position.set(0.4, 4.35, -5.82); R.add(placa);
    // bancada no meio (camada dos atores) + prototipo em cima
    const bench = box(3.6, 0.16, 1.1, "#a8724a"); bench.position.set(0.4, 1.02, -1.7); R.add(bench);
    for (const x of [-1.2, 2.0]) { const leg = box(0.16, 1.0, 0.9, "#8a5a34"); leg.position.set(x, 0.5, -1.7); R.add(leg); }
    const proto = box(0.95, 0.95, 0.85, "#23242c"); proto.position.set(1.25, 1.58, -1.75); R.add(proto);
    const drawer = box(0.8, 0.34, 0.08, "#3a3d47"); drawer.position.set(1.25, 1.32, -1.3); R.add(drawer);
    const handle = box(0.44, 0.09, 0.09, "#e5383b"); handle.position.set(1.25, 1.32, -1.24); R.add(handle);
    for (let i = 0; i < 5; i++) { // batatinhas dentro, visiveis por cima
      const b = box(0.11, 0.42, 0.11, "#f7c948");
      b.position.set(1.0 + i * 0.14, 2.12, -1.8 + (i % 2) * 0.16); b.rotation.z = (i - 2) * 0.16; R.add(b);
    }
    // caixas e planta na FRENTE (camada perto, sem desfoque — veto dele)
    const crate = box(0.9, 0.9, 0.9, "#c98d54"); crate.position.set(-2.5, 0.45, 0.9); crate.rotation.y = 0.4; R.add(crate);
    const crate2 = box(0.7, 0.7, 0.7, "#b87f47"); crate2.position.set(-2.35, 1.25, 0.95); crate2.rotation.y = -0.2; R.add(crate2);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.5, 14), toon("#c65a3a"));
    pot.castShadow = true; pot.position.set(2.7, 0.25, 0.7); R.add(pot);
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.85, 8), toon("#3da33d"));
      leaf.castShadow = true;
      leaf.position.set(2.7 + Math.cos(i) * 0.18, 0.85, 0.7 + Math.sin(i) * 0.18);
      leaf.rotation.set(Math.sin(i) * 0.5, 0, Math.cos(i) * 0.5); R.add(leaf);
    }
    // luminaria pendurada (topo ocupado, nada de vazio)
    const cord = box(0.04, 1.6, 0.04, "#241726"); cord.position.set(0.2, 5.6, -1.6); R.add(cord);
    this.lamp = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.55, 24, 1, true), toon("#f7c948"));
    this.lamp.castShadow = true; this.lamp.position.set(0.2, 4.7, -1.6); R.add(this.lamp);
    // Fred de perfil/3-4 martelando o prototipo; martelo NA MAO (hold do rig)
    const hammer = new THREE.Group();
    const hHandle = box(0.07, 0.5, 0.07, "#8a5a34"); hHandle.position.y = -0.22; hammer.add(hHandle);
    const hHead = box(0.34, 0.16, 0.16, "#5a5e6a"); hHead.position.y = -0.48; hammer.add(hHead);
    this.fred.hold.add(hammer);
    this.fred.root.position.set(0.15, 0, -0.55);
    this.fred.root.rotation.y = -0.85; // 3/4 de perfil, como o Dumont anda
    R.add(this.fred.root);
    this.mulher.root.position.set(-1.85, 0, -1.15);
    this.mulher.root.rotation.y = 0.55;
    R.add(this.mulher.root);
  }
  update(f: number, cam: THREE.PerspectiveCamera) {
    const t = f / 30;
    const batida = Math.max(0, Math.sin(t * 3.4)); // martelada ritmada
    this.fred.pose({
      t, face: batida > 0.85 ? "shock" : "proud",
      fwdR: 0.9 + batida * 0.75, elbowR: 0.35 + (1 - batida) * 0.7,
      armL: 0.42, elbowL: 0.55, lean: 0.06 + batida * 0.05, nod: batida * 0.1,
      blink: (t % 2.7) > 2.58 ? 1 : 0,
    });
    this.mulher.pose({
      t, face: "laugh", armL: 0.95, armR: 0.95, elbowL: 1.5, elbowR: 1.5,
      hop: Math.abs(Math.sin(t * 3.4)) * 0.05, tilt: Math.sin(t * 3.4) * 0.06,
    });
    this.lamp.rotation.z = Math.sin(t * 1.4) * 0.045;
    // camera do template: baixa, perto, viajando de lado (nunca reta e longe)
    const u = f / PROVA_FRAMES;
    const ease = u * u * (3 - 2 * u);
    cam.position.set(-1.7 + ease * 2.6, 1.35 + Math.sin(u * Math.PI) * 0.35, 3.1 - ease * 0.7);
    cam.lookAt(0.25, 1.25, -1.2);
    cam.fov = 36 - ease * 4; cam.near = 0.15; cam.far = 200; cam.updateProjectionMatrix();
  }
}

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new ProvaWorld(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const gl = useThree((st) => st.gl);
  const size = useThree((st) => st.size);
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { multisampling: 4, frameBufferType: THREE.HalfFloatType });
    c.addPass(new RenderPass(scene, camera));
    c.addPass(fx.ink);
    // SEM lente/desfoque: veto dele (o template usa, nos nao)
    c.addPass(new EffectPass(camera, fx.bloom, fx.tone, fx.grade));
    return c;
  }, [gl, scene, camera, fx]);
  useEffect(() => { composer.setSize(size.width, size.height); }, [composer, size]);
  useEffect(() => () => { composer.removeAllPasses(); }, [composer]);
  useFrame((_, dt) => { composer.render(dt); }, 1);
  world.update(f, camera as THREE.PerspectiveCamera);
  noInkFallback(world.root);
  return <primitive object={world.root} dispose={null} />;
};

export const ProvaDumont: React.FC = () => (
  <AbsoluteFill style={{ background: "#bfe0d8" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 36, near: 0.15, far: 200 }}>
      <Inner />
    </ThreeCanvas>
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 150 }}>
      <div style={{ fontFamily: "Arial, sans-serif", fontWeight: 900, fontSize: 46, color: "#fff", textShadow: "3px 3px 0 #241726, -2px -2px 0 #241726, 2px -2px 0 #241726, -2px 2px 0 #241726", letterSpacing: 1 }}>
        TUDO POR CAUSA DE <span style={{ color: "#ffd23c" }}>UMA BATATA</span>
      </div>
    </AbsoluteFill>
  </AbsoluteFill>
);
