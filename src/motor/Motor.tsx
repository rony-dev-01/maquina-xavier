// Composicao generica HistoriaProduto: le as props do produto (config + tempos da
// narracao) e monta as 5 cenas com o acabamento da maquina Xavier:
// contorno marrom-ameixa (LABS) -> bloom -> tone map NEUTRAL -> cor. SEM desfoque, SEM plaquinha no topo;
// legenda palavra por palavra no terco inferior (molde 1 minuto).
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { Mundo } from "./mundo";
import { InkPass, noInkFallback } from "../videos/gordura/ink";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../videos/gordura/grade";
import { MotorProps } from "./tipos";
import { layersAt, lightAt, flashAt } from "./tempo";
import { CAMADAS, CONTORNO } from "./labs";

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

const Inner: React.FC<{ p: MotorProps; cena: number }> = ({ p, cena }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const mundo = useMemo(() => new Mundo(p), [p]);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera, { color: CONTORNO, fogStart: CAMADAS.fog.perto }), // LABS: contorno marrom-ameixa, nunca preto puro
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
    c.addPass(new EffectPass(camera, fx.bloom, fx.tone, fx.grade));
    return c;
  }, [gl, scene, camera, fx]);
  useEffect(() => { composer.setSize(size.width, size.height); }, [composer, size]);
  useEffect(() => () => { composer.removeAllPasses(); }, [composer]);
  useFrame((_, dt) => { composer.render(dt); }, 1);
  mundo.update(cena, f, camera as THREE.PerspectiveCamera, scene);
  fx.ink.setLight(mundo.luzDir(), camera as THREE.PerspectiveCamera); // grosso na sombra, fino na luz
  noInkFallback(mundo.root);
  gradeFor(fx.grade, lightAt(p, cena));
  return <primitive object={mundo.root} dispose={null} />;
};

const CenaView: React.FC<{ p: MotorProps; cena: number; alpha: number }> = ({ p, cena, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={1080} height={1920} shadows
      gl={{ alpha: false, antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.2, far: 1500 }}>
      <Inner p={p} cena={cena} />
    </ThreeCanvas>
  </AbsoluteFill>
);

/** legenda palavra por palavra no terco inferior: branca, contorno preto,
 *  palavra-chave amarela, sincronizada com a voz. Nunca no topo. */
const Legenda: React.FC<{ p: MotorProps }> = ({ p }) => {
  const f = useCurrentFrame();
  const t = f / 30;
  const bloco = (p.legendas ?? []).find((b) => t >= b.inicio - 0.04 && t < b.fim + 0.06);
  if (!bloco) return null;
  // Largura garantida: estima a largura do bloco em Arial Black e encolhe a
  // fonte ate caber em 920px. Sem isso o flex encolhia as palavras e elas
  // se sobrepunham ("seirritou", "panelacheia") — regressao do molde inventor.
  const GAP = 14;
  // DISSECACAO v8: legenda CAIXA ALTA pequena (~46px em 1080) a ~85% da
  // altura, frase inteira visivel, palavra ativa colorida. A nossa era 68px
  // a 77% e cobria mesa/placa.
  const est74 = bloco.palavras.reduce((s, w) => s + w.texto.length * 0.66 * 50 + 8, 0) + GAP * (bloco.palavras.length - 1);
  const fontSize = Math.max(36, Math.min(50, Math.floor(50 * 920 / Math.max(est74, 1))));
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 205 }}>{/* legenda baixa o bastante p/ nao cobrir mesa/placa/cartao (correcao 23/12), longe do rosto */}
      <div style={{
        display: "flex", flexWrap: "wrap", justifyContent: "center", gap: `0 ${GAP}px`,
        maxWidth: 960, fontFamily: "Arial Black, Arial, sans-serif", fontWeight: 900,
        fontSize, lineHeight: 1.12, textAlign: "center",
      }}>
        {bloco.palavras.map((w, i) => {
          const ativa = t >= w.inicio - 0.03;
          const pulso = ativa && t < w.inicio + 0.16 ? 1.07 : 1;
          return (
            <span key={i} style={{
              color: w.destaque && ativa ? "#ffd23c" : "#ffffff",
              opacity: ativa ? 1 : 0.95,
              flexShrink: 0, whiteSpace: "nowrap", padding: "0 4px",
              transform: `scale(${pulso})`,
              textShadow: "3px 3px 0 #191923, -3px 3px 0 #191923, 3px -3px 0 #191923, -3px -3px 0 #191923, 0 5px 0 #191923",
              textTransform: "uppercase",
            }}>{w.texto}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const HistoriaProduto: React.FC<MotorProps> = (p) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#f7e8c4" }}>
      {layersAt(p, f).map((l, i) => <CenaView key={i ? "over" : "base"} p={p} cena={l.id} alpha={l.alpha} />)}
      {flashAt(p, f) > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flashAt(p, f) }} />}
      <Legenda p={p} />
      <Audio src={staticFile(p.audio)} />
    </AbsoluteFill>
  );
};
