// ESTUDO V8 (23/12/2026) — mecanica medida frame a frame da referencia n.8
// (ANALISE-FRAME-A-FRAME-V8.md): mesmos tempos de corte, escala de plano,
// camera viajando, objeto GIGANTE e boneco pequeno, legenda pequena embaixo.
// Historia e personagem NOSSOS (Fred/inventor). Estudo interno, nao postar.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "../pisa/ink";
import { GradeEffect, GRADES, GRADE_STRENGTH } from "../pisa/grade";
import { Char, toon, type Face } from "../dumont3d/chars";

export const ESTUDO_FRAMES = 1892; // 63,1s a 30fps, igual a referencia
// cortes medidos (s): 3.27 7.73 8.97 11.4 13.33 16.43 17.7 20.17 24.17 25.9
// 27.2 33.0 34.53 38.17 39.77 47.07 56.47 58.7 61.03 -> 20 planos
type Cenario = "rua" | "vila" | "oficina" | "cozinha" | "cidade" | "diagrama";
type Plano = { ini: number; fim: number; cen: Cenario; escala: number; camX: [number, number]; camY: number; placa?: string; legenda: string; face: Face; quem: "fred" | "mulher" | "avo" | "todos" | "objeto" };
const P = (ini: number, fim: number, cen: Cenario, escala: number, camX: [number, number], camY: number, legenda: string, face: Face, quem: Plano["quem"], placa?: string): Plano =>
  ({ ini, fim, cen, escala, camX, camY, legenda, face, quem, placa });
export const PLANOS: Plano[] = [
  P(0, 3.27, "rua", 1.9, [-3.4, -0.6], 1.1, "UM HOLANDÊS SE IRRITOU", "shock", "fred"),
  P(3.27, 7.73, "rua", 1.5, [-0.6, 2.8], 0.9, "COM UMA FRITADEIRA", "neutral", "fred", "2005"),
  P(7.73, 8.97, "vila", 1.2, [2.2, 1.2], 1.3, "E GUARDOU TRÊS ERROS", "proud", "fred", "3 ERROS"),
  P(8.97, 11.4, "oficina", 1.0, [-2.4, -0.8], 1.5, "A FAMÍLIA RIA DELE", "laugh", "todos"),
  P(11.4, 13.33, "oficina", 0.72, [0.8, 0.2], 1.6, "ELE SÓ RESPONDEU", "proud", "fred"),
  P(13.33, 16.43, "oficina", 0.72, [0.2, -0.4], 1.6, "ESPERA O TESTE", "grin", "fred"),
  P(16.43, 17.7, "cidade", 1.4, [-3, -1.4], 1.0, "A VIZINHA DUVIDOU", "laugh", "mulher", "VITRINE"),
  P(17.7, 20.17, "cidade", 1.7, [-1.4, 1.8], 0.8, "O JEITO ANTIGO", "neutral", "objeto", "ÓLEO"),
  P(20.17, 24.17, "cozinha", 1.1, [2.4, 0.6], 1.2, "RESPINGO PRA TODO LADO", "shock", "avo"),
  P(24.17, 25.9, "cozinha", 0.9, [0.6, -0.6], 1.4, "CHEIRO FORTE", "neutral", "avo"),
  P(25.9, 27.2, "cozinha", 1.3, [-2.6, -1.2], 1.0, "E ÓLEO PRA JOGAR FORA", "neutral", "objeto"),
  P(27.2, 33.0, "oficina", 1.0, [-2.2, 1.6], 1.4, "E SE O AR FRITASSE?", "proud", "fred", "AR QUENTE"),
  P(33.0, 34.53, "oficina", 0.8, [0.6, 0.1], 1.6, "MAS POR QUÊ?", "shock", "mulher"),
  P(34.53, 38.17, "diagrama", 1.2, [-2.8, 0.4], 1.2, "O AR GIRA LÁ DENTRO", "proud", "objeto", "AR GIRANDO"),
  P(38.17, 39.77, "diagrama", 0.9, [0.4, 1.6], 1.3, "E DOURA SEM ÓLEO", "grin", "objeto"),
  P(39.77, 47.07, "cidade", 1.6, [-3.2, 2.6], 0.9, "EM 2010, A VITRINE", "cheer", "todos", "2010"),
  P(47.07, 56.47, "cozinha", 1.0, [-2.0, 2.0], 1.3, "ERRO UM: LOTAR O CESTO", "shock", "mulher", "ERRO 1 DE 3"),
  P(56.47, 58.7, "oficina", 1.0, [1.8, 0.4], 1.4, "O PROJETO FOI PRO LIXO?", "neutral", "fred"),
  P(58.7, 61.03, "cidade", 1.4, [-2.6, -0.8], 1.0, "QUEM RIA, VOLTOU", "laugh", "todos"),
  P(61.03, 63.07, "rua", 1.8, [0.8, 3.2], 0.9, "QUAL ERRO VOCÊ COMETIA?", "cheer", "fred", "#PUBLI"),
];
const box = (w: number, h: number, d: number, col: string) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(col));
  m.castShadow = true; m.receiveShadow = true; return m;
};
const placaTex = (txt: string) => {
  const cv = document.createElement("canvas"); cv.width = 640; cv.height = 200;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#fff7e6"; g.fillRect(0, 0, 640, 200);
  g.fillStyle = "#f7c948"; g.fillRect(0, 0, 640, 34);
  g.strokeStyle = "#241726"; g.lineWidth = 10; g.strokeRect(5, 5, 630, 190);
  g.fillStyle = "#23242c"; g.textAlign = "center"; g.textBaseline = "middle";
  let fs = 84; g.font = `900 ${fs}px Arial`;
  while (g.measureText(txt).width > 580 && fs > 24) { fs -= 3; g.font = `900 ${fs}px Arial`; }
  g.fillText(txt, 320, 118);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

class Mundo {
  root = new THREE.Group();
  fred = new Char({ shirt: "#f7c948", hair: "#6e482c", hat: "hair", collar: true });
  mulher = new Char({ shirt: "#e85d8a", hair: "#3a2a20", hat: "bun", skirt: true });
  avo = new Char({ shirt: "#7a5fd0", hair: "#e8e8e8", hat: "bun", skirt: true, mustache: false });
  grupos = new Map<Cenario, THREE.Group>();
  placas = new Map<string, THREE.Mesh>();
  constructor() {
    const R = this.root;
    R.add(new THREE.HemisphereLight("#dcecff", "#b49a78", 1.05));
    const sun = new THREE.DirectionalLight("#fff3e0", 2.6);
    sun.position.set(-7, 10, 5); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02;
    const sc = sun.shadow.camera; sc.left = -12; sc.right = 12; sc.top = 12; sc.bottom = -12; sc.far = 50;
    R.add(sun);
    const mk = (cen: Cenario, ceu: string, chao: string) => {
      const g = new THREE.Group();
      const fundo = box(60, 26, 0.3, ceu); fundo.position.set(0, 9, -16); g.add(fundo);
      const piso = box(60, 0.1, 34, chao); piso.position.set(0, -0.05, -4); g.add(piso);
      // camadas de profundidade: casas/prateleiras longe, objetos perto
      for (let i = 0; i < 6; i++) {
        const casa = box(2.6, 2.2 + (i % 3), 2, i % 2 ? "#f3e9d2" : "#e8dcc0");
        casa.position.set(-11 + i * 4.4, 1.1, -11 - (i % 2) * 2); g.add(casa);
        const telhado = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.3, 4), toon("#d94f30"));
        telhado.castShadow = true; telhado.position.set(casa.position.x, 3.1 + (i % 3), casa.position.z);
        telhado.rotation.y = Math.PI / 4; g.add(telhado);
        const arvore = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 12), toon("#3da33d"));
        arvore.castShadow = true; arvore.position.set(-9 + i * 4.4, 1.7, -7.5); g.add(arvore);
        const tronco = box(0.22, 1.4, 0.22, "#8a5a34"); tronco.position.set(arvore.position.x, 0.7, -7.5); g.add(tronco);
      }
      for (let i = 0; i < 5; i++) { // nuvens chapadas no alto, como na referencia
        const nuvem = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 10), toon("#ffffff"));
        nuvem.scale.set(1.8, 0.45, 0.6); nuvem.position.set(-10 + i * 5, 7.6 + (i % 2), -13); g.add(nuvem);
      }
      this.grupos.set(cen, g); R.add(g); return g;
    };
    mk("rua", "#7ec8f2", "#9ad67e"); mk("vila", "#7ec8f2", "#8fd07a");
    mk("cidade", "#8fd0f5", "#c9cdd4"); mk("oficina", "#bfe0d8", "#c98d54");
    mk("cozinha", "#cde8dd", "#d9a05f"); mk("diagrama", "#f4f1e6", "#e6ddc8");
    // OBJETO GIGANTE (a licao da referencia: objeto ocupa a tela, boneco pequeno)
    for (const cen of ["rua", "cidade", "oficina", "cozinha", "diagrama"] as Cenario[]) {
      const g = this.grupos.get(cen)!;
      const corpo = box(3.4, 4.6, 3.0, "#23242c"); corpo.position.set(2.6, 2.3, -4.2); g.add(corpo);
      const gaveta = box(2.8, 1.3, 0.25, "#3a3d47"); gaveta.position.set(2.6, 1.15, -2.62); g.add(gaveta);
      const alca = box(1.5, 0.28, 0.28, "#e5383b"); alca.position.set(2.6, 1.15, -2.42); g.add(alca);
      const painel = box(1.7, 0.55, 0.12, "#123d2a"); painel.position.set(2.6, 3.9, -2.66); g.add(painel);
      for (let i = 0; i < 7; i++) {
        const b = box(0.3, 1.25, 0.3, "#f7c948");
        b.position.set(1.5 + i * 0.37, 4.95, -4.2 + (i % 2) * 0.5); b.rotation.z = (i - 3) * 0.13; g.add(b);
      }
      if (cen === "diagrama") for (let i = 0; i < 14; i++) { // particulas de ar girando
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), toon("#57b7e8"));
        const a = (i / 14) * Math.PI * 2;
        p.position.set(2.6 + Math.cos(a) * 2.5, 2.6 + Math.sin(a) * 1.9, -2.2); g.add(p);
      }
    }
    for (const plano of PLANOS) if (plano.placa && !this.placas.has(plano.placa)) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.06), new THREE.MeshBasicMaterial({ map: placaTex(plano.placa) }));
      m.position.set(-2.7, 4.6, -6); m.visible = false; this.placas.set(plano.placa, m); R.add(m);
    }
    R.add(this.fred.root, this.mulher.root, this.avo.root);
  }
  update(f: number, cam: THREE.PerspectiveCamera) {
    const t = f / 30;
    const plano = PLANOS.find((p) => t >= p.ini && t < p.fim) ?? PLANOS[PLANOS.length - 1];
    const u = Math.min(1, Math.max(0, (t - plano.ini) / (plano.fim - plano.ini)));
    const ease = u * u * (3 - 2 * u);
    for (const [cen, g] of this.grupos) g.visible = cen === plano.cen;
    for (const [txt, m] of this.placas) m.visible = plano.placa === txt;
    const perto = plano.escala < 0.85;
    const escalaBoneco = perto ? 1.05 : 0.62; // pequeno no aberto, grande no close
    const coloca = (c: Char, x: number, z: number, rot: number, vis: boolean) => {
      c.root.visible = vis; c.root.position.set(x, 0, z); c.root.rotation.y = rot;
      c.root.scale.setScalar(escalaBoneco);
    };
    const quem = plano.quem;
    coloca(this.fred, perto ? 0.2 : -1.5, -1.6, 0.35, quem === "fred" || quem === "todos");
    coloca(this.mulher, quem === "todos" ? 0.4 : -0.9, -1.9, 0.2, quem === "mulher" || quem === "todos");
    coloca(this.avo, quem === "todos" ? -2.4 : -1.2, -1.7, 0.3, quem === "avo" || quem === "todos");
    const gesto = Math.sin(t * 3.2);
    const pose = { t, face: plano.face, armL: 0.55 + gesto * 0.25, armR: 0.75 - gesto * 0.25, elbowL: 0.7, elbowR: 0.9, hop: Math.abs(Math.sin(t * 3.2)) * 0.04, blink: (t % 2.7) > 2.58 ? 1 : 0 };
    this.fred.pose(pose); this.mulher.pose({ ...pose, face: quem === "mulher" ? plano.face : "laugh" });
    this.avo.pose({ ...pose, face: quem === "avo" ? plano.face : "neutral" });
    // camera viajando de lado, baixa, escala muda de verdade entre planos
    const camX = plano.camX[0] + (plano.camX[1] - plano.camX[0]) * ease;
    cam.position.set(camX, plano.camY, 4.6 * plano.escala);
    cam.lookAt(camX * 0.55, 1.55, -3.2);
    cam.fov = 38; cam.near = 0.15; cam.far = 200; cam.updateProjectionMatrix();
    return plano;
  }
}
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass; const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const Inner: React.FC<{ onPlano: (p: Plano) => void }> = ({ onPlano }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new Mundo(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera), bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const gl = useThree((st) => st.gl); const size = useThree((st) => st.size);
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { multisampling: 4, frameBufferType: THREE.HalfFloatType });
    c.addPass(new RenderPass(scene, camera)); c.addPass(fx.ink);
    c.addPass(new EffectPass(camera, fx.bloom, fx.tone, fx.grade)); // sem desfoque: veto dele
    return c;
  }, [gl, scene, camera, fx]);
  useEffect(() => { composer.setSize(size.width, size.height); }, [composer, size]);
  useEffect(() => () => { composer.removeAllPasses(); }, [composer]);
  useFrame((_, dt) => { composer.render(dt); }, 1);
  onPlano(world.update(f, camera as THREE.PerspectiveCamera));
  noInkFallback(world.root);
  return <primitive object={world.root} dispose={null} />;
};
export const EstudoV8: React.FC = () => {
  const f = useCurrentFrame(); const t = f / 30;
  const plano = PLANOS.find((p) => t >= p.ini && t < p.fim) ?? PLANOS[PLANOS.length - 1];
  return (
    <AbsoluteFill style={{ background: "#7ec8f2" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
        camera={{ fov: 38, near: 0.15, far: 200 }}>
        <Inner onPlano={() => {}} />
      </ThreeCanvas>
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 150 }}>
        <div style={{ fontFamily: "Arial, sans-serif", fontWeight: 900, fontSize: 46, color: "#fff", textShadow: "3px 3px 0 #241726, -2px -2px 0 #241726, 2px -2px 0 #241726, -2px 2px 0 #241726", letterSpacing: 1 }}>
          {plano.legenda}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
