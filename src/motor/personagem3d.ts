// Personagem 3D no padrao do Santos Dumont do kit Xavier (templates/dumont3d,
// MIT) — correcao dele 23/12/2026: "o personagem tem que ser igual ao
// santos dumont e os bracos ainda fica bugado". Corpo 3D com volume e sombra,
// cabeca redonda grande, roupa com sombra, braco/perna com espessura, mao
// bolinha clara, sapato grande. Figurino nosso por personagem (heroi de bone
// e cachecol, Fred, mulher, avo) — identidade nossa, tecnica do kit.
//
// BRACO NUNCA CRUZA O TRONCO (regra gravada nas skills): cinematica inversa de
// dois ossos com polo do cotovelo SEMPRE para fora, para baixo e para tras;
// alvo de cada mao preso ao seu lado do corpo (mao direita nao passa do meio
// para a esquerda da tela e vice-versa); mao e objeto nascem no mesmo ponto
// (elenco.ts mao()). Conferido numericamente em scripts/conferir-boneco.mjs:
// angulo do cotovelo, lado do cotovelo e distancia mao-objeto em todo quadro.
import * as THREE from "three";
import { toon, faceTex, Face } from "../videos/dumont3d/chars";
import { NOINK } from "../videos/gordura/ink";

export type Quem = "heroi" | "fred" | "mulher" | "avo";
export type MaoAlvo = { dx: number; dy: number; dz?: number }; // tela: dx+ direita de quem assiste, dy altura
export type Pose3D = {
  t: number; expr?: string; blink?: number; mode?: string; phase?: number;
  tilt?: number; headTilt?: number; look?: number;
  gripL?: MaoAlvo; gripR?: MaoAlvo; wave?: number; point?: number; hold?: number; scrub?: number;
  fala?: number; // energia da voz 0..1: boca abre, cabeca e corpo reagem
  assento?: number; // altura do assento (raiz levantada): pe continua no chao
  olhoLook?: number; // LABS: olho ja no alvo; look = cabeca, 5 quadros atras
  exprBounce?: number; // LABS: escala da cabeca na troca de expressao (passa 8-14%)
  gestoFator?: number; // LABS: recuo do gesto livre (negativo = prepara recuando)
};

// medidas do rig (metros, ator ~1,78m como o cartao 2D antigo de 1,8m)
// ANATOMIA MEDIDA NAS REFERENCIAS (23/12/2026, correcao dele:
// "bracos todos errados/feios, nao estudamos direito onde ficam"):
// ombro na lateral do tronco logo abaixo da cabeca (fora do tronco,
// com bola de ombro ligando), braco FINO (manga grossa 0,052 lia como
// salsicha dura), cotovelo sempre um pouco dobrado para fora/baixo,
// mao livre pendurada ao lado do corpo na altura do quadril/mesa,
// nunca braco reto horizontal cruzando o vizinho.
export const RIG = {
  ombroX: 0.26, ombroY: 1.10, braco1: 0.33, braco2: 0.31, // total 0,64 (guia anatomia)
  quadrilX: 0.1, quadrilY: 0.62, perna1: 0.3, perna2: 0.3,
};
/** Alvo seguro da mao: preso ao lado dela (nunca cruza o tronco) e dentro do
 *  alcance do braco. lado: -1 = mao direita (esquerda da tela), +1 = esquerda. */
export const alvoSeguro = (lado: number, a: MaoAlvo, ombroY = RIG.ombroY): MaoAlvo => {
  let dx = lado < 0 ? Math.min(a.dx, 0.1) : Math.max(a.dx, -0.1);
  let dy = a.dy;
  const sx = lado * RIG.ombroX;
  let dz = a.dz ?? -0.18;
  const vx = dx - sx, vy = dy - ombroY, vz = dz;
  const d = Math.hypot(vx, vy, vz), max = 0.59, min = 0.22; // alvo 55-92% do alcance; interno 38-165 graus
  if (d > max || (d < min && d > 1e-4)) { const k = (d > max ? max : min) / d; dx = sx + vx * k; dy = ombroY + vy * k; dz = vz * k; }
  return { dx, dy, dz };
};
/** Cotovelo pela cinematica inversa: polo para fora/baixo/tras. Retorna o
 *  cotovelo e a mao final (tela: x direita, y altura, z+ para o fundo). */
export const cotoveloIK = (lado: number, alvo: MaoAlvo, ombroY = RIG.ombroY) => {
  const a = alvoSeguro(lado, alvo, ombroY);
  // ombro vivo (clavicula): sobe com mao alta, avanca ao alcancar a frente
  const S = new THREE.Vector3(
    lado * (RIG.ombroX - Math.max(0, -(a.dz ?? -0.18) - 0.12) * 0.08),
    ombroY + Math.max(0, Math.min(0.5, a.dy - ombroY)) * 0.1,
    -Math.max(0, -(a.dz ?? -0.18) - 0.1) * 0.22);
  const T = new THREE.Vector3(a.dx, a.dy, a.dz ?? -0.18);
  const L1 = RIG.braco1, L2 = RIG.braco2;
  const dir = T.clone().sub(S); const d = Math.min(dir.length(), L1 + L2 - 0.005);
  dir.normalize();
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const h = L1 * Math.sqrt(Math.max(0, 1 - cosA * cosA));
  // polo: para fora do corpo, para baixo e para tras (nunca para dentro)
  // guia: baixo 1,0 tras 0,45 fora 0,35 (fora 1,0 = asa de galinha);
  // mao perto do meio (duas maos no objeto): fora cresce p/ cotovelo nao cruzar
  const fora = 0.35 + Math.max(0, 0.18 - lado * a.dx) * 2.2;
  const polo = new THREE.Vector3(lado * fora, -1.0, 0.45);
  const perp = polo.sub(dir.clone().multiplyScalar(polo.dot(dir)));
  if (perp.lengthSq() < 1e-6) perp.set(lado, -0.4, 0.3);
  perp.normalize();
  const cot = S.clone().add(dir.clone().multiplyScalar(L1 * cosA)).add(perp.multiplyScalar(h));
  const mao = S.clone().add(dir.multiplyScalar(d));
  return { ombro: S, cotovelo: cot, mao };
};

const BEAN = (() => {
  const pts = [[0.0, 0.0], [0.14, 0.015], [0.215, 0.08], [0.24, 0.2], [0.235, 0.34], [0.21, 0.46], [0.175, 0.56], [0.11, 0.62], [0.0, 0.645]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 40); g.scale(1, 1, 0.84); return g;
})();
const DRESS = (() => {
  const pts = [[0.0, 0.0], [0.34, 0.01], [0.31, 0.2], [0.25, 0.4], [0.2, 0.56], [0.13, 0.64], [0.0, 0.66]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 40); g.scale(1, 1, 0.86); return g;
})();
const segGeo = (len: number, r: number) => { const g = new THREE.CapsuleGeometry(r, len, 4, 12); g.translate(0, -len / 2, 0); return g; };

type Look = { shirt: string; pants: string; skin: string; hair: string; dress?: boolean; apron?: boolean; scarf?: string; cap?: string; glasses?: boolean; tuft?: boolean; bun?: boolean; bunLong?: boolean; boots: string };
const LOOKS: Record<Quem, Look> = {
  heroi: { shirt: "#0ea5a4", pants: "#2a4a5e", skin: "#d98a5a", hair: "#2a1c12", scarf: "#ffd23c", cap: "#f97316", boots: "#6e482c" },
  fred: { shirt: "#f7c948", pants: "#3a4a6e", skin: "#f0b98a", hair: "#6e482c", tuft: true, scarf: "#d93a2b", boots: "#6e482c" }, // lenco vermelho = cor exclusiva dele, nao existe no fundo (LABS)
  mulher: { shirt: "#e85d8a", pants: "#5b3a6e", skin: "#e8a878", hair: "#3a2a20", dress: true, apron: true, bunLong: true, boots: "#8a3a5a" },
  avo: { shirt: "#7a6edc", pants: "#4a3a6e", skin: "#f0c8a8", hair: "#e8e8f0", dress: true, apron: true, bun: true, glasses: true, boots: "#5a4a3a" },
};
const FACE_MAP: Record<string, Face> = {
  grin: "grin", laugh: "laugh", shock: "shock", neutral: "neutral", nervous: "neutral",
  stern: "proud", dazed: "shock", relief: "smile", smile_closed: "cheer", smile: "smile",
  feliz: "laugh", susto: "shock", pensando: "neutral", triste: "neutral", bravo: "proud", alivio: "smile",
};

/** segmento grosso entre dois pontos (manga/perna com volume, padrao Dumont) */
class Seg {
  mesh: THREE.Mesh;
  constructor(parent: THREE.Object3D, r: number, mat: THREE.Material, r2?: number) {
    // com r2: cone que afina (braco 0,034->0,026, antebraco 0,026->0,020)
    const geo = r2 !== undefined
      ? new THREE.CylinderGeometry(r, r2, 1, 14).translate(0, -0.5, 0)
      : segGeo(1, r);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true; parent.add(this.mesh);
  }
  entre(a: THREE.Vector3, b: THREE.Vector3) {
    const d = b.clone().sub(a), len = Math.max(0.01, d.length());
    this.mesh.position.copy(a);
    this.mesh.scale.set(1, len, 1);
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
  }
}

export class Personagem3D {
  root = new THREE.Group();          // posicao no palco (x, y, z do elenco)
  private corpo = new THREE.Group(); // inclina/ginga; frente para a camera (-z)
  private head = new THREE.Group();
  private faceMat: THREE.MeshBasicMaterial;
  private bracoE: Seg; private anteE: Seg; private bracoD: Seg; private anteD: Seg;
  private maoE: THREE.Mesh; private maoD: THREE.Mesh;
  private ombroE: THREE.Mesh; private ombroD: THREE.Mesh;
  private cotoveloE: THREE.Mesh; private cotoveloD: THREE.Mesh;
  private punhoE: THREE.Mesh; private punhoD: THREE.Mesh;
  private polegarE: THREE.Mesh; private polegarD: THREE.Mesh;
  private coxaE: Seg; private canelaE: Seg; private coxaD: Seg; private canelaD: Seg;
  private sapatoE: THREE.Mesh; private sapatoD: THREE.Mesh;
  private tronco: THREE.Mesh;
  private boca: THREE.Mesh;
  private rosto: THREE.Mesh;
  constructor(private quem: Quem) {
    const L = LOOKS[quem];
    const add = <T extends THREE.Mesh>(m: T, parent: THREE.Object3D) => { m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
    this.root.add(this.corpo);
    // tronco feijao 3D com volume (vestido mais largo p/ mulher/avo)
    this.tronco = add(new THREE.Mesh(L.dress ? DRESS : BEAN, toon(L.shirt)), this.corpo);
    this.tronco.position.y = 0.58;
    // gola + botoes + bolso (detalhe de roupa)
    for (const s of [-1, 1]) {
      const c = add(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 3), toon("#fff7e6")), this.corpo);
      c.position.set(0.05 * s, 1.17, -0.13); c.rotation.set(-Math.PI + 0.3, 0, s * 0.5);
    }
    for (let i = 0; i < 3; i++) {
      const b = add(new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), toon("#fff7e6")), this.corpo);
      b.position.set(0, 1.08 - i * 0.13, -0.2 + i * 0.012);
    }
    if (L.apron) { // SEM avental: cilindro aberto virava retangulo branco no peito (23/12)
      // forma/contorno vem de faixa de cintura + barra do vestido, curvas
      // acompanhando o corpo inteiro (nunca chapa reta na frente).
      const faixa = add(new THREE.Mesh(new THREE.CylinderGeometry(0.268, 0.278, 0.075, 32), toon("#fff7e6")), this.corpo);
      faixa.position.y = 0.95; faixa.scale.z = 0.86;
      const barra = add(new THREE.Mesh(new THREE.CylinderGeometry(0.332, 0.345, 0.07, 32), toon("#fff7e6")), this.corpo);
      barra.position.y = 0.635; barra.scale.z = 0.86;
    } else {
      const bolso = add(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.11, 0.025), toon(L.shirt)), this.corpo);
      bolso.position.set(-0.11, 0.82, -0.2); bolso.rotation.x = 0.1;
      const cinto = add(new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.25, 0.06, 32), toon("#6e482c")), this.corpo);
      cinto.position.y = 0.68; cinto.scale.z = 0.84;
    }
    if (L.scarf) { // cachecol amarelo do heroi: aro + ponta
      const aro = add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.055, 12, 28).rotateX(Math.PI / 2), toon(L.scarf)), this.corpo);
      aro.position.y = 1.2;
      const ponta = add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.3, 0.04), toon(L.scarf)), this.corpo);
      ponta.position.set(0.09, 1.0, -0.22); ponta.rotation.z = -0.08;
    }
    // cabeca redonda grande cor de pele + rosto desenhado (padrao Dumont/Pisa)
    const head = add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 48, 32), toon(L.skin)), this.head);
    head.scale.set(1, 0.95, 0.94);
    this.faceMat = new THREE.MeshBasicMaterial({ map: faceTex("smile", false, 0), transparent: true, depthWrite: false });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), this.faceMat);
    face.position.set(0, -0.015, -0.286); face.rotation.y = Math.PI; face.layers.set(NOINK); face.renderOrder = 2;
    this.rosto = face;
    this.head.add(face);
    for (const s of [-1, 1]) { // orelhas
      const o = add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), toon(L.skin)), this.head);
      o.position.set(0.29 * s, -0.02, 0);
    }
    const nariz = add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), toon(L.skin)), this.head);
    nariz.position.set(0, -0.05, -0.29);
    // boca viva: elipse que abre com a energia da voz (falar de verdade)
    this.boca = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12),
      new THREE.MeshBasicMaterial({ color: "#7a2a2a" }));
    this.boca.position.set(0, -0.145, -0.285); this.boca.scale.set(1.15, 0.12, 0.35);
    this.boca.layers.set(NOINK); this.head.add(this.boca);
    // cabelo / bone por personagem
    const cap = (col: string, theta: number, tilt = 0.24) => {
      const m = add(new THREE.Mesh(new THREE.SphereGeometry(0.315, 40, 20, 0, Math.PI * 2, 0, theta), toon(col)), this.head);
      m.position.y = 0.045; m.rotation.x = tilt; return m;
    };
    if (L.cap) { // bone laranja para tras (identidade do heroi)
      cap(L.cap, Math.PI * 0.46, 0.12);
      const aba = add(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 32, 1, false, -Math.PI / 2, Math.PI), toon(L.cap)), this.head);
      aba.position.set(0, 0.12, 0.2); aba.scale.set(1, 1, 0.95);
      const botao = add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), toon("#d95f10")), this.head);
      botao.position.y = 0.35;
    } else if (L.bun || L.bunLong) {
      cap(L.hair, Math.PI * 0.5, 0.34);
      const coque = add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), toon(L.hair)), this.head);
      coque.position.set(0, 0.3, 0.14);
      if (L.bunLong) for (const s of [-1, 1]) { // cabelo comprido dos lados
        const mecha = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.3, 4, 10), toon(L.hair)), this.head);
        mecha.position.set(0.27 * s, -0.22, 0.05);
      }
    } else { // Fred: cabelo com topete
      cap(L.hair, Math.PI * 0.44, 0.26);
      const topete = add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), toon(L.hair)), this.head);
      topete.position.set(0.02, 0.27, -0.16); topete.scale.set(1.5, 0.6, 0.9); topete.rotation.z = -0.25;
    }
    if (L.glasses) for (const s of [-1, 1]) { // oculos da avo
      const aro = add(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 8, 24), toon("#241726")), this.head);
      aro.position.set(0.11 * s, 0.02, -0.28);
    }
    this.head.position.y = 1.46;
    this.corpo.add(this.head);
    // bracos FINOS com anatomia: bola de ombro fora do tronco, braco e
    // antebraco finos na cor da roupa, bola de cotovelo, punho claro e
    // mao bolinha de pele (medido nas referencias dele, 23/12/2026)
    const manga = toon(L.shirt), pele = toon(L.skin);
    // espessura LEGIVEL (23/12: r 0,034->0,020 lia fino/quase invisivel na foto)
    this.bracoD = new Seg(this.corpo, 0.047, manga, 0.039); this.anteD = new Seg(this.corpo, 0.039, manga, 0.031);
    this.bracoE = new Seg(this.corpo, 0.047, manga, 0.039); this.anteE = new Seg(this.corpo, 0.039, manga, 0.031);
    this.ombroD = add(new THREE.Mesh(new THREE.SphereGeometry(0.086, 16, 12), manga), this.corpo); // capa de ombro
    this.ombroE = add(new THREE.Mesh(new THREE.SphereGeometry(0.086, 16, 12), manga), this.corpo);
    this.ombroD.scale.set(1, 0.82, 1); this.ombroE.scale.set(1, 0.82, 1);
    this.cotoveloD = add(new THREE.Mesh(new THREE.SphereGeometry(0.043, 14, 10), manga), this.corpo); // cotovelo VISIVEL
    this.cotoveloE = add(new THREE.Mesh(new THREE.SphereGeometry(0.043, 14, 10), manga), this.corpo);
    this.punhoD = add(new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), toon("#fff7e6")), this.corpo);
    this.punhoE = add(new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), toon("#fff7e6")), this.corpo);
    this.maoD = add(new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 14), pele), this.corpo);
    this.maoE = add(new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 14), pele), this.corpo);
    // polegar do lado oposto aos dedos: objeto e SEGURADO, nao atravessa bola
    const polGeo = new THREE.CapsuleGeometry(0.02, 0.05, 4, 10);
    this.polegarD = add(new THREE.Mesh(polGeo, pele), this.corpo);
    this.polegarE = add(new THREE.Mesh(polGeo, pele), this.corpo);
    // pernas: coxa/canela grossas (calca ou meia) + sapato grande plantado
    const pernaMat = toon(L.dress ? L.skin : L.pants); // meia branca lia palito embaixo da mesa (23/12)
    this.coxaD = new Seg(this.corpo, 0.064, toon(L.dress ? L.shirt : L.pants), 0.052);
    this.coxaE = new Seg(this.corpo, 0.064, toon(L.dress ? L.shirt : L.pants), 0.052);
    this.canelaD = new Seg(this.corpo, 0.052, pernaMat, 0.042);
    this.canelaE = new Seg(this.corpo, 0.052, pernaMat, 0.042);
    const sapGeo = new THREE.SphereGeometry(0.086, 18, 12);
    this.sapatoD = add(new THREE.Mesh(sapGeo, toon(L.boots)), this.corpo);
    this.sapatoE = add(new THREE.Mesh(sapGeo, toon(L.boots)), this.corpo);
    for (const s of [this.sapatoD, this.sapatoE]) s.scale.set(1, 0.55, 1.5);
  }

  pose(p: Pose3D) {
    const t = p.t, mode = p.mode ?? "stand";
    const senta = mode === "sit" ? -0.42 : 0;
    const cai = mode === "fall" ? -0.3 : 0;
    const anda = mode === "stroll" || mode === "march";
    const ph = (p.phase ?? 0) * Math.PI * 2;
    const fala = Math.max(0, Math.min(1, p.fala ?? 0));
    const bob = anda ? Math.abs(Math.cos(ph)) * 0.045
      : Math.sin(t * 2.4) * 0.008 + fala * 0.016; // corpo inteiro reage a voz
    this.corpo.position.y = senta + cai + bob;
    this.corpo.rotation.z = ((p.tilt ?? 0) * Math.PI) / 180 + (anda ? Math.sin(ph) * 0.05 : Math.sin(t * 1.3) * 0.012);
    this.corpo.rotation.x = mode === "fall" ? -0.35 : 0;
    // tronco acompanha a mao que age (contrapposto 5-12 graus, guia)
    this.corpo.rotation.y = (p.gripL && !p.gripR) || p.wave !== undefined || p.point !== undefined ? -0.1
      : p.gripR && !p.gripL ? 0.1 : 0;
    const respira = 1 + Math.sin(t * 2.4) * 0.012;
    this.tronco.scale.set(respira, 1, respira);
    this.head.rotation.z = ((p.headTilt ?? 0) * Math.PI) / 180 + Math.sin(t * 1.7) * 0.02 + fala * Math.sin(t * 9) * 0.03;
    this.head.rotation.y = -(p.look ?? 0) * 0.32;
    // LABS: o rosto (olhos) desliza para o alvo novo 5 quadros antes de a
    // cabeca virar; na troca de expressao a cabeca estoura e assenta.
    this.rosto.position.x = ((p.olhoLook ?? p.look ?? 0) - (p.look ?? 0)) * 0.045;
    this.head.scale.setScalar(p.exprBounce ?? 1);
    this.head.rotation.x = fala * 0.06; // cabeca acompanha a enfase
    this.boca.scale.y = 0.12 + fala * 1.15; // boca abre na silaba forte, fecha no silencio
    this.boca.scale.x = 1.15 - fala * 0.25;
    this.faceMat.map = faceTex(FACE_MAP[p.expr ?? "neutral"] ?? "smile", false, (p.blink ?? 0) >= 0.5 ? 1 : 0);
    // IK em coordenada do CORPO (que ja desce `senta`): somar senta aqui
    // descia o braco sentado 0,42 a mais — mao comendo caia na cintura e
    // mao apoiada caia embaixo da mesa (foto familia 23/12)
    const ombroY = RIG.ombroY + cai + bob;
    // maos: alvo do elenco (objeto) ou gesto padrao, sempre pelo IK seguro
    const gesto = (lado: number): MaoAlvo => {
      const gf = p.gestoFator ?? 1; // LABS: gesto prepara recuando ~6 quadros
      // GUIA anatomia_braco_cartoon: todo gesto RELATIVO ao ombro atual
      // (sentado o ombro desce 0,42; dy absoluto quebrava o braco).
      const oY = ombroY;
      if (p.point !== undefined && lado > 0) return { dx: 0.5, dy: oY - 0.3 - 0.12 * gf * p.point, dz: -0.16 }; // aponta p/ descricao
      if (p.wave !== undefined && lado > 0) return { dx: 0.42 + p.wave * 0.04, dy: oY + 0.52 * gf - 0.55 * (1 - gf), dz: -0.1 }; // acena ao lado da cabeca
      if (p.hold !== undefined && lado > 0) return { dx: 0.36, dy: oY - 0.28 + p.hold * 0.04, dz: -0.2 };
      if (p.scrub !== undefined) return { dx: lado * 0.12 + p.scrub * 0.17, dy: oY - 0.36 };
      if (anda) return { dx: lado * 0.35, dy: oY - 0.56 + Math.sin(ph + (lado > 0 ? 0 : Math.PI)) * 0.1, dz: -0.06 };
      if (mode === "sit") return { dx: lado * 0.33, dy: oY - 0.46 + Math.sin(t * 2.2 + lado) * 0.015, dz: -0.3 }; // mao apoiada no tampo (coord. do corpo)
      return { dx: lado * (0.35 + fala * 0.03), dy: oY - 0.56 + Math.sin(t * 2.2 + lado) * 0.02 + fala * 0.1, dz: -0.07 }; // repouso: punho no quadril, dedos na coxa
    };
    const braco = (lado: number, alvo: MaoAlvo | undefined, seg1: Seg, seg2: Seg, mao: THREE.Mesh,
                   ombro: THREE.Mesh, cotovelo: THREE.Mesh, punho: THREE.Mesh) => {
      const ik = cotoveloIK(lado, alvo ?? gesto(lado), ombroY);
      seg1.entre(ik.ombro, ik.cotovelo);
      seg2.entre(ik.cotovelo, ik.mao);
      ombro.position.copy(ik.ombro); // bola de ombro: braco nasce no tronco
      cotovelo.position.copy(ik.cotovelo);
      punho.position.copy(ik.mao).lerp(ik.cotovelo, 0.14); // punho claro antes da mao
      mao.position.copy(ik.mao);
      const pol = lado < 0 ? this.polegarD : this.polegarE;
      pol.position.copy(ik.mao).add(new THREE.Vector3(-lado * 0.045, 0.012, -0.028));
      pol.rotation.z = lado * 0.9; // polegar oposto, apontando p/ dentro/frente
      return ik;
    };
    braco(-1, p.gripR, this.bracoD, this.anteD, this.maoD, this.ombroD, this.cotoveloD, this.punhoD); // direita = esquerda da tela
    braco(1, p.gripL, this.bracoE, this.anteE, this.maoE, this.ombroE, this.cotoveloE, this.punhoE);
    // pernas com joelho: andar dobra, sentar dobra 90, cair abre
    const perna = (lado: number, coxa: Seg, canela: Seg, sapato: THREE.Mesh) => {
      const quadril = new THREE.Vector3(lado * RIG.quadrilX, RIG.quadrilY + senta + cai + bob, 0);
      let joelho: THREE.Vector3, pe: THREE.Vector3;
      if (mode === "sit") {
        // cadeira: raiz levantada (assento) NAO levanta o pe junto — joelho
        // a ~0,45 do chao e pe plantado no chao (antes flutuava a 0,45
        // embaixo da mesa, perna estranha na foto de 23/12)
        const a = p.assento ?? 0;
        joelho = new THREE.Vector3(lado * 0.14, 0.46 - a, -0.26);
        pe = new THREE.Vector3(lado * 0.15, 0.07 - a, -0.26); // canela vertical, pe sob o joelho
      } else if (mode === "fall") {
        joelho = new THREE.Vector3(lado * 0.3, 0.34, -0.18);
        pe = new THREE.Vector3(lado * 0.46, lado > 0 ? 0.3 : 0.06, -0.24);
      } else if (anda) {
        const swing = Math.sin(ph + (lado > 0 ? 0 : Math.PI));
        const levanta = Math.max(0, Math.cos(ph + (lado > 0 ? 0 : Math.PI)));
        pe = new THREE.Vector3(lado * RIG.quadrilX, 0.055 + levanta * 0.13, -swing * 0.24);
        joelho = new THREE.Vector3(lado * RIG.quadrilX, 0.34 + levanta * 0.1, -swing * 0.12 - levanta * 0.14);
      } else {
        pe = new THREE.Vector3(lado * 0.13, 0.055, -0.03);
        joelho = new THREE.Vector3(lado * 0.12, 0.34, -0.045);
      }
      coxa.entre(quadril, joelho);
      canela.entre(joelho, pe.clone().setY(pe.y + 0.03));
      sapato.position.set(pe.x, pe.y, pe.z - 0.05);
    };
    perna(-1, this.coxaD, this.canelaD, this.sapatoD);
    perna(1, this.coxaE, this.canelaE, this.sapatoE);
  }
}
