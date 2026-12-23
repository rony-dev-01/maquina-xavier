// Elenco generico: heroi do Ronilson + monstrinhos do vilao, encenacao por papel de cena.
// Cena 1 ELE faz a causa acontecer; 2 o problema pega ele; 3 chama o ajudante;
// 4 ajudante resolve e monstrinhos fogem; 5 paz e aponta para a descricao.
import { Pen, bodyFront, Outfit, FrontOpts, fxNote } from "../videos/gordura/toon";
import { MotorProps, VILAO_CORES, smooth, clamp01, faseAt, tempoPalavra, humorAt, energiaAt } from "./tipos";
import { Quem, Pose3D, MaoAlvo, alvoSeguro } from "./personagem3d";
import { QUADROS_OLHO, bounceExpressao, recuoGesto } from "./labs";

export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; size?: [number, number, number]; ator?: boolean;
  // personagem 3D padrao Santos Dumont (23/12/2026): mundo.ts desenha o
  // boneco 3D com volume/sombra em vez do cartao 2D; pose com maos no objeto
  ator3d?: { quem: Quem; pose: Pose3D };
};
export type FxPlace = {
  key: string; cw: number; ch: number; draw: (p: Pen) => void;
  x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean;
};
export type Stage = { places: Place[]; fx: FxPlace[] };

const HERO: Outfit = {
  jacket: "#0ea5a4", pants: "#2a4a5e", boots: "#6e482c", hat: "cap", cap: "#f97316", capBack: true,
  scarf: "#ffd23c", skin: "#d98a5a", buttons: "#0b7c7b", collar: "#fff7e6", pocket: "#0b7c7b", cuff: "#ffd23c",
};
const LEAD = 2 / 30;
const lidAt = (t: number) => ((t * 30) % 83) > 79 ? 1 : 0;

const monster = (cores: { corpo: string; escuro: string; orelha: string }, expr: "festa" | "riso" | "medo" | "tchau" | "aponta") => (p: Pen) => {
  const cx = 200, cy = 215, r = 128;
  for (const s of [-1, 1]) {
    p.poly([[cx + s * 62, cy - r + 26], [cx + s * 108, cy - r - 62], [cx + s * 118, cy - r + 44]], cores.corpo, 9);
    p.poly([[cx + s * 76, cy - r + 16], [cx + s * 102, cy - r - 34], [cx + s * 106, cy - r + 30]], cores.orelha, 0);
  }
  for (const s of [-1, 1]) {
    // "aponta": braco esquerdo esticado para o heroi (zombaria), direito rindo
    const aponta = expr === "aponta" && s === -1;
    const up = aponta ? -6 : expr === "festa" || expr === "tchau" || expr === "aponta" ? -88 : expr === "riso" ? -30 : 52;
    const alcance = aponta ? r + 92 : r + 52;
    p.line([[cx + s * (r - 8), cy + 18], [cx + s * alcance, cy + up]], cores.escuro, 17);
    p.dot(cx + s * (alcance + 2), cy + up, 15, cores.escuro);
  }
  p.ell(cx, cy, r, r * 0.94, cores.corpo, 10);
  p.ell(cx - 44, cy + 58, 26, 15, "#f2a18a", 0); p.ell(cx + 44, cy + 58, 26, 15, "#f2a18a", 0);
  for (const s of [-1, 1]) {
    p.ell(cx + s * 46, cy - 26, 27, expr === "medo" ? 34 : 30, "#ffffff", 7);
    p.dot(cx + s * 46 + (expr === "medo" ? -s * 7 : 0), cy - 20, 12);
    p.dot(cx + s * 50, cy - 30, 4.5, "#ffffff");
  }
  if (expr === "medo") p.ell(cx, cy + 52, 19, 26, "#6e2f22", 7);
  else if (expr === "riso" || expr === "festa" || expr === "aponta") { p.arc(cx, cy + 30, 44, 36, 15, 165, 10); p.ell(cx, cy + 52, 30, 17, "#6e2f22", 0); }
  else p.arc(cx, cy + 34, 36, 28, 20, 160, 9);
  for (const s of [-1, 1]) p.ell(cx + s * 56, cy + r * 0.94 + 8, 30, 13, cores.escuro, 7);
};

type Mon = { x: number; y: number; z: number; s: number; ph: number };
// posicoes base sobre moveis/fundo (z~1.5) e no chao; o mundo desenha o movel embaixo
const MONS: Mon[] = [
  { x: -1.5, y: 0.95, z: 1.55, s: 0.78, ph: 0.0 },
  { x: -0.7, y: 0.95, z: 1.7, s: 0.9, ph: 1.7 },
  { x: 0.1, y: 0.95, z: 1.5, s: 0.85, ph: 3.1 },
  { x: -1.1, y: 0, z: 0.4, s: 0.66, ph: 4.4 },
  { x: 1.8, y: 0.95, z: 1.6, s: 0.7, ph: 5.6 },
];

const heroAt = (p: MotorProps, cena: number, t: number): { x: number; y: number; z: number; scale?: number; fo: FrontOpts } => {
  const blink = lidAt(t), cfg = p.config, ini = p.limites[cena - 1], fase = faseAt(p, cena);
  const oito = cfg.cenas.length === 8;
  switch (fase) {
    case "causa": { // ELE fritando/varrendo; susto SO quando a narracao diz que espirrou
      const espirrou = tempoPalavra(p, cfg.causa === "frigideira" ? "espirrou" : "nuvem", ini + 1.0);
      const susto = smooth((t - (espirrou - LEAD)) / 0.45);
      const mexe = Math.sin(t * 7) * 0.5;
      // perto da bancada/fogao, mao esquerda no fim do cabo da frigideira
      const baseX = cfg.causa === "frigideira" ? -0.37 : -0.2;
      return {
        x: baseX + susto * 0.55, y: Math.abs(Math.sin(t * 7)) * 0.015, z: cfg.causa === "frigideira" ? 0.98 : 0.15,
        fo: susto > 0.45
          ? { mode: "stand", expr: "shock", tilt: 5, wave: mexe, look: -1, blink: 0 }
          : { mode: "stand", expr: "grin", wave: mexe, hold: mexe, tilt: Math.sin(t * 7) * 1.6, look: -1, blink },
      };
    }
    case "problema": { // zombaria: escorrega NA palavra "escorregava", depois olha quem apontou
      const tp = oito ? tempoPalavra(p, "escorregava", p.palavras.problema + 1.7) : p.palavras.problema;
      const apontou = tempoPalavra(p, "apontou", tp + 3.5);
      if (t < tp - LEAD) {
        const u = clamp01((t - ini) / Math.max(0.4, tp - ini));
        return { x: -0.15 + 0.35 * u, y: 0, z: 0.35, fo: { mode: "stroll", phase: (t * 1.7) % 1, expr: "nervous", look: -1, blink } };
      }
      if (cfg.problema === "escorregar") {
        const k = clamp01((t - (tp - LEAD)) / 0.95);
        const slide = Math.sin(Math.min(1, k) * Math.PI * 0.62);
        if (k < 0.82) return { x: 0.2 + 0.8 * slide, y: 0, z: 0.35, fo: { mode: "fall", expr: "shock", tilt: -17 * slide, blink: 0 } };
        // levantou: vergonha olhando para o monstrinho que apontou/riu mais alto
        return { x: 0.55, y: 0, z: 0.3, fo: { mode: "stand", expr: t > apontou - LEAD ? "dazed" : "nervous", tilt: -4, look: 1, blink } };
      }
      const k = clamp01((t - (tp - LEAD)) / 0.85);
      if (cfg.problema === "espirrar") {
        const atchim = Math.sin(Math.min(1, k * 1.6) * Math.PI);
        return { x: -0.35, y: atchim * 0.09, z: 0.1, fo: { mode: "stand", expr: k < 0.6 ? "shock" : "dazed", tilt: 13 * atchim - 3, wave: -atchim, blink: k < 0.6 ? 1 : blink } };
      }
      if (cfg.problema === "tropecar") {
        const trip = Math.sin(Math.min(1, k) * Math.PI);
        return { x: -0.4 + 0.55 * k, y: trip * 0.06, z: 0.1, fo: { mode: k < 0.7 ? "fall" : "stand", expr: "shock", tilt: 15 * trip, blink: 0 } };
      }
      return { x: -0.35, y: Math.abs(Math.sin(t * 9)) * 0.07, z: 0.1, fo: { mode: "stand", expr: cfg.problema === "suar" ? "nervous" : "shock", wave: Math.sin(t * 10), tilt: Math.sin(t * 10) * 3, blink } };
    }
    case "falha": { // pega o pano, esfrega com as maos NELE, poca dobra, escorrega de novo
      const pegou = tempoPalavra(p, "pano", ini + 0.7);
      const escorreguei = tempoPalavra(p, "escorreguei", (p.palavras.falha ?? ini + 3.6) + 6.4);
      if (t < pegou) return { x: 0.45, y: 0, z: 0.3, fo: { mode: "stand", expr: "nervous", look: -1, blink } };
      if (t < escorreguei - LEAD) {
        // MESMA curva para corpo, maos e pano: esfrega = sin(t*6.2).
        // Corpo e tronco NAO balancam em x (tilt fixo): quem viaja e o par
        // maos+pano, com o MESMO deslocamento (ver PANO_AMP abaixo).
        const esfrega = esfregao(t);
        const desce = smooth((t - pegou) / 0.55);
        // SINAL INVERTIDO de proposito: o cartao do heroi e virado para a
        // camera (yaw ~180 graus), entao o desenho espelha na tela. Sem
        // inverter, o braco andava para um lado e o pano para o outro
        // (feedback do Ronilson). Com -esfrega, mao e pano andam juntos.
        return { x: -0.12, y: 0, z: 0.55, scale: 1.14,
          fo: desce < 0.6
            ? { mode: "stand", expr: "nervous", tilt: 5 * desce, scrub: -esfrega * desce, look: 1, blink }
            : { mode: "sit", expr: "nervous", tilt: 5, scrub: -esfrega * desce, look: 1, blink } };
      }
      const k = clamp01((t - (escorreguei - LEAD)) / 0.95);
      const slide = Math.sin(Math.min(1, k) * Math.PI * 0.62);
      return { x: -0.12 + 0.85 * slide, y: 0, z: 0.5, scale: 1.05,
        fo: k < 0.82 ? { mode: "fall", expr: "shock", tilt: -17 * slide, blink: 0 }
                     : { mode: "stand", expr: "dazed", tilt: -4, look: 1, blink } };
    }
    case "ajudante": { // chama na palavra "chamei", apresenta; gaveta abre na palavra "gaveta"
      const chamou = tempoPalavra(p, "chamei", p.palavras.ajudante - 0.5);
      const k = smooth((t - (chamou - LEAD)) / 0.5);
      return { x: -0.72, y: Math.abs(Math.sin(t * 5)) * 0.04 * k, z: 0.25, fo: { mode: "stand", expr: k > 0.4 ? "grin" : "neutral", wave: Math.sin(t * 6) * 0.7, look: 1, blink } };
    }
    case "prova": { // apresenta o teste sem tapar frigideira/ajudante/janela
      const fugiram = tempoPalavra(p, "fugiram", p.palavras.paz - 1.4);
      const olhaJanela = smooth((t - (fugiram - LEAD)) / 0.5);
      return { x: -0.58 + olhaJanela * 0.25, y: Math.abs(Math.sin(t * 6.4)) * 0.08, z: 0.2,
        fo: { mode: "stand", expr: "laugh", wave: Math.sin(t * 6.4), tilt: Math.sin(t * 6.4) * 3, look: 1, blink } };
    }
    case "virada": { // cozinha limpa; acena de volta SO na palavra "acenou"
      const acenou = tempoPalavra(p, "acenou", p.palavras.paz + 4.1);
      const acena = t > acenou - LEAD;
      return { x: -0.55, y: acena ? Math.abs(Math.sin(t * 5.2)) * 0.07 : 0, z: 0.2,
        fo: { mode: "stand", expr: "laugh", wave: acena ? Math.sin(t * 7) : Math.sin(t * 3) * 0.3, tilt: Math.sin(t * 5.2) * 2.5, look: 1, blink } };
    }
    default: { // fecho: aponta para baixo SO em "O nome do ajudante esta na descricao"
      const nome = tempoPalavra(p, "nome", p.palavras.nome + 0.4);
      const k = smooth((t - (nome - LEAD)) / 0.45);
      return { x: -0.35, y: Math.abs(Math.sin(t * 3.2)) * 0.03, z: 0.2, fo: k > 0.05 ? { mode: "stand", expr: "grin", point: k, look: 0, blink } : { mode: "stand", expr: "relief", wave: Math.sin(t * 5) * 0.6, look: 1, blink } };
    }
  }
};

/** Amplitude do esfregao em metros. A mao no desenho (toon.ts, scrub) anda
 *  scrub*34*u unidades de desenho; u=2,36 e 1 unidade=0,00216m, logo
 *  34*2,36*0,00216 = 0,173m. O pano usa EXATAMENTE este numero, mesma
 *  funcao sin(t*6.2), offset zero: mao e pano nunca andam em oposicao. */
export const PANO_AMP = 34 * 2.36 * 0.00216; // exato: mao e pano, diferenca zero
/** Curva unica do esfregao, quantizada igual a chave do desenho do heroi
 *  (round*40/40): mao, braco e pano leem EXATAMENTE o mesmo numero. */
export const esfregao = (t: number) => Math.round(Math.sin(t * 6.2) * 40) / 40;
export const PANO_HEROI_X = -0.12;

/** centro da janela de cada cenario (mesmas posicoes do mundo.ts): destino da fuga */
const JANELA: Record<string, { x: number; y: number }> = {
  cozinha: { x: 0.55, y: 2.3 }, sala: { x: 1.35, y: 2.3 }, quarto: { x: 0.9, y: 2.35 },
};

/** EFEITO e desenho, nao letra no ar (veto do Ronilson 22/12/2026):
 *  respingo, impacto, lagrima de rir e brilho sao formas desenhadas.
 *  Nada de onomatopeia/placa flutuante; legenda embaixo continua. */
const efeitoRespingo = (pen: Pen) => { // gotas de oleo voando em arco
  for (let i = 0; i < 14; i++) {
    const a = -0.4 + i * 0.24, r = 52 + (i % 4) * 34;
    const x = 200 + Math.sin(a) * r * 1.5, y = 210 - Math.cos(a) * r;
    pen.ell(x, y, 13 - (i % 3) * 3, 19 - (i % 3) * 4, "#ffd23c", 6);
    pen.dot(x - 4, y - 6, 3.5, "#ffffff");
  }
  pen.arc(200, 232, 128, 62, 195, 345, 11, "#f5be50");
};
const efeitoImpacto = (pen: Pen) => { // linhas de acao + poeira do baque
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    pen.line([[200 + Math.cos(a) * 52, 150 + Math.sin(a) * 40], [200 + Math.cos(a) * 118, 150 + Math.sin(a) * 92]], "#23242c", 13);
  }
  for (const [x, y, r] of [[92, 228, 34], [168, 246, 42], [252, 244, 38], [318, 226, 30]] as const)
    pen.ell(x, y, r, r * 0.55, "rgba(207,200,184,0.85)", 0);
};
const efeitoLagrimas = (pen: Pen) => { // lagrimas de rir voando dos monstrinhos
  for (const [x, y, r] of [[70, 90, 17], [150, 48, 21], [248, 42, 19], [332, 88, 16], [110, 150, 13], [292, 148, 14]] as const) {
    pen.poly([[x, y - r * 1.7], [x - r, y + r * 0.5], [x + r, y + r * 0.5]], "#7ec8f2", 6);
    pen.ell(x, y + r * 0.45, r, r * 0.8, "#7ec8f2", 6);
    pen.dot(x - r * 0.35, y + r * 0.2, 4, "#ffffff");
  }
};
const efeitoBrilhos = (pen: Pen) => { // brilho do ajudante trabalhando
  for (const [x, y, r] of [[80, 80, 34], [200, 44, 44], [322, 84, 32], [140, 168, 26], [272, 172, 28]] as const)
    pen.poly([[x, y - r], [x + r * 0.28, y - r * 0.28], [x + r, y], [x + r * 0.28, y + r * 0.28],
              [x, y + r], [x - r * 0.28, y + r * 0.28], [x - r, y], [x - r * 0.28, y - r * 0.28]], "#ffe97a", 6);
};

const tempoPalavrasBam = (p: MotorProps) => tempoPalavra(p, "escorregava", p.palavras.problema + 1.7) + 0.35;


// ===== Molde inventor (12 cenas, 22/12/2026) =====
// "A batata frita que irritou um inventor": Fred (camiseta amarela), mulher,
// avo e familia no mesmo 2D chapado aprovado. Efeito desenhado, objeto na mao,
// placa de epoca como objeto no chao da cena (nunca faixa no topo), sem link/#publi.
const FRED: Outfit = { jacket: "#f7c948", pants: "#3a4a6e", boots: "#6e482c", hat: "hair", hair: "#6e482c", hairStyle: "tuft", skin: "#f0b98a", buttons: "#d9a521", collar: "#fff7e6", pocket: "#d9a521", cuff: "#fff7e6" };
const MULHER: Outfit = { jacket: "#e85d8a", pants: "#5b3a6e", boots: "#8a3a5a", hat: "hair", hair: "#3a2a20", hairStyle: "bunLong", skin: "#e8a878", dress: "#e85d8a", buttons: "#c94f78", collar: "#fff7e6", apron: "#fff7e6", cuff: "#fff7e6" };
const AVO: Outfit = { jacket: "#7a6edc", pants: "#4a3a6e", boots: "#5a4a3a", hat: "hair", hair: "#e8e8f0", hairStyle: "bun", skin: "#f0c8a8", dress: "#7a6edc", buttons: "#5f54b8", collar: "#fff7e6", apron: "#f7f3e8", cuff: "#fff7e6", glasses: true };

const batataDraw = (mole: boolean, dourada = false) => (pen: Pen) => {
  const cor = dourada ? "#f0a832" : "#f7d774";
  if (mole) { // dobra na mao, ponta caindo
    pen.poly([[42, 30], [158, 36], [168, 120], [196, 196], [96, 216], [56, 140]], cor, 9);
  } else pen.poly([[44, 24], [160, 30], [154, 216], [38, 210]], cor, 9);
  pen.line([[100, 52], [98, 180]], dourada ? "#d98a1f" : "#e8c258", 8);
};
const batataPequena = (pen: Pen) => { // palito pequeno CENTRADO no canvas (23/12)
  pen.poly([[142, 108], [258, 108], [248, 300], [152, 300]], "#f0a832", 11);
  pen.line([[200, 132], [200, 276]], "#d98a1f", 10);
  pen.ell(200, 108, 58, 16, "#f7c948", 9); // ponta dourada arredondada
};
const placaEpoca = (texto: string) => (pen: Pen) => {
  pen.poly([[30, 56], [370, 56], [370, 150], [30, 150]], "#a8724a", 10);
  pen.poly([[30, 56], [370, 56], [370, 84], [30, 84]], "#8a5a34", 0);
  pen.line([[200, 150], [200, 236]], "#6e482c", 18);
  // texto desenhado como placa de madeira dentro da cena (objeto, nao faixa)
  const g = (pen as unknown as { g?: CanvasRenderingContext2D }).g;
  if (g) { g.fillStyle = "#fff7e6"; g.font = `900 ${texto.length > 7 ? 46 : 64}px Arial`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(texto, 200, 118); }
};
const placaTexto = (linhas: string[]) => (pen: Pen) => {
  pen.poly([[24, 30], [376, 30], [376, 230], [24, 230]], "#fff7e6", 10);
  pen.poly([[24, 30], [376, 30], [376, 62], [24, 62]], "#f7c948", 0);
  const g = (pen as unknown as { g?: CanvasRenderingContext2D }).g;
  if (g) { g.fillStyle = "#23242c"; g.textAlign = "center"; g.textBaseline = "middle";
    // fonte que CABE na placa com margem (regra 23/12: placa nunca cortada;
    // "Tudo por causa" a 44px estourava os 352px uteis e cortava o T)
    linhas.forEach((l, i) => { let fs = 44; g.font = `900 ${fs}px Arial`;
      while (g.measureText(l).width > 316 && fs > 18) { fs -= 2; g.font = `900 ${fs}px Arial`; }
      g.fillText(l, 200, 108 + i * 52); }); }
};
const setasAr = (pen: Pen) => { // setas laranja girando: ar quente em volta da comida
  for (let i = 0; i < 3; i++) {
    const a0 = i * 2.1;
    pen.arc(200, 200, 148, 118, a0 * 57, a0 * 57 + 86, 17, "#f07818");
    const a = (a0 * 57 + 86) * Math.PI / 180;
    const x = 200 + Math.cos(a) * 148, y = 200 + Math.sin(a) * 118;
    pen.poly([[x + 34, y], [x - 16, y - 24], [x - 10, y + 26]], "#f07818", 7);
  }
};
const simbolo = (ok: boolean) => (pen: Pen) => {
  if (ok) pen.line([[52, 140], [104, 196], [188, 62]], "#3da33d", 34);
  else { pen.line([[58, 58], [182, 196]], "#d93a2b", 34); pen.line([[182, 58], [58, 196]], "#d93a2b", 34); }
};

const stageInventor = (p: MotorProps, cena: number, t: number): Stage => {
  const out: Stage = { places: [], fx: [] };
  const blink = lidAt(t), ini = p.limites[cena - 1], fim = p.limites[cena] ?? ini + 4;
  const u = clamp01((t - ini) / Math.max(0.5, fim - ini));
  const bounce = Math.abs(Math.sin(t * 5.2));
  // MAO = OBJETO, mesma coordenada: dx/dy em metros na tela (dx+ = direita de
  // quem assiste, dy = altura). O cartao e espelhado, entao o alvo no desenho
  // e 300 - dx/SU. Objeto nasce no MESMO ponto: desencontro impossivel.
  const SU = 0.00216;
  const mao = (ax: number, az: number, scale: number, dx: number, dy: number, ay = 0, lado = dx >= 0 ? 1 : -1, dz = -0.18) => {
    // BRACO NUNCA CRUZA O TRONCO (correcao 23/12/2026, fotos do inventor):
    // alvo preso ao lado da mao e dentro do alcance (alvoSeguro); objeto
    // nasce no MESMO ponto seguro — mao e objeto nunca desencontram e o
    // cotovelo fica sempre para fora/baixo (personagem3d.ts).
    const seg = alvoSeguro(lado, { dx, dy, dz }, ay > 0 ? ay + 0.68 : 1.10); // ombro real: em pe 1,10; sentado ay+0,68
    dx = seg.dx; dy = seg.dy;
    return {
      alvo: [300 - (dx * scale) / SU, 975 - ((dy - ay) * scale) / SU] as [number, number],
      ponto: { dx, dy: dy - ay + (ay > 0 ? 0.42 : 0), dz: seg.dz } as MaoAlvo, // +0,42: corpo sentado ja desce no rig
      x: ax + dx * scale, y: dy * scale, z: az - 0.16,
    };
  };
  const ator = (key: string, outfit: Outfit, foIn: FrontOpts, x: number, z = 0.25, scale = 1, y = 0, maos?: { L?: { ponto: MaoAlvo }; R?: { ponto: MaoAlvo } }) => {
    // VIDA (skill visual 23/12): respiracao 1-2%, cabeca inclinando +-5 graus,
    // piscar em ritmo proprio de cada um, olhos seguindo a acao e braco livre
    // gesticulando. Erro corrigido: personagem parado com braco generico.
    const off = key.length * 1.37 + x * 2.1;
    const cicloPisca = 61 + (key.length % 5) * 17; // 0,5-2,3s entre piscadas
    const fp = ((t * 30 + off * 23) % cicloPisca + cicloPisca) % cicloPisca;
    const pisca = fp > cicloPisca - 2 ? 1 : fp > cicloPisca - 4 ? 0.5 : 0;
    const humor = humorAt(p, cena, key, t);
    const fo: FrontOpts = { ...foIn,
      expr: humor ? humor as FrontOpts["expr"] : foIn.expr,
      blink: foIn.blink === 0 ? 0 : pisca,
      tilt: (foIn.tilt ?? 0) + Math.sin(t * 1.9 + off) * 1.8,
      headTilt: (foIn.headTilt ?? 0) + Math.sin(t * 1.35 + off * 1.7) * 4.2,
      look: Math.max(-1, Math.min(1, (foIn.look ?? 0) + Math.sin(t * 1.6 + off) * 0.28)),
    };
    // BRACO LIVRE PENDURA ao lado do corpo (medido na referencia 23/12):
    // gesto automatico hold/wave deixava o braco duro na horizontal
    // cruzando o vizinho. Acenar/apontar so quando a cena pede.
    const respira = (fo.mode === "sit" ? 0.006 : 0.013) * (0.5 + 0.5 * Math.sin(t * 2.3 + off));
    out.places.push({ key: `${key}|${JSON.stringify(fo, (_k, v) => typeof v === "number" ? Math.round(v * 40) / 40 : v)}`,
      draw: (pen) => bodyFront(pen, outfit, { ...fo, seed: key.length }), x, y: y + respira, z, scale, size: [1080, 1800, 1.8], ator: true,
      ator3d: { quem: key as Quem, pose: { t, expr: fo.expr, blink: typeof fo.blink === "number" ? fo.blink : 0,
        mode: fo.mode, phase: fo.phase, tilt: fo.tilt, headTilt: fo.headTilt, look: fo.look,
        wave: fo.wave, point: fo.point, hold: fo.hold, scrub: fo.scrub, fala: energiaAt(p, t),
        assento: fo.mode === "sit" ? y : 0,
        gripL: maos?.L?.ponto, gripR: maos?.R?.ponto } } });
  };
  const blob = (x: number, z = 0.25, w = 0.78) => {
    out.fx.push({ key: "blob", cw: 128, ch: 128, // sombra projetada (luz da direita)
      draw: (pen) => pen.ell(64, 64, 56, 40, "rgba(30,28,60,0.22)", 0), x: x - 0.16, y: 0.015, z: z + 0.1, w: w * 1.25, h: w * 0.8, flat: true, soft: true });
    out.fx.push({ key: "blob", cw: 128, ch: 128, // contato nos pes (referencia: sempre)
      draw: (pen) => pen.ell(64, 64, 56, 40, "rgba(30,28,60,0.42)", 0), x, y: 0.02, z, w, h: w * 0.66, flat: true, soft: true });
  };
  const fx = (key: string, draw: (pen: Pen) => void, x: number, y: number, w: number, h: number, z = 0.6, rot = 0) =>
    out.fx.push({ key, cw: 400, ch: 400, draw, x, y, z, w, h, rot });
  // placa da epoca: objeto de madeira no chao, INTEIRA dentro do quadro
  const epoca = p.config.cenas[cena - 1]?.epoca;
  if (epoca && !epoca.includes("ERRO") && epoca !== "Hoje") fx(`epoca|${epoca}`, placaEpoca(epoca), 0.92, 0.5, 0.68, 0.48, 0.1) // auditoria fotos 23/12: maior e no canto livre, nao nos pes/vestido // x=0,6: placa inteira no quadro (0,95 cortava, conferidor 23/12); // placa na frente a esquerda, nunca atras de personagem/panela
  const martelo = (pen: Pen) => { pen.line([[200, 210], [200, 370]], "#8a5a34", 30);
    pen.poly([[118, 128], [282, 128], [282, 212], [118, 212]], "#7d848c", 10); };
  const leque = (pen: Pen) => { for (let i = -2; i <= 2; i++)
      pen.poly([[200, 330], [200 + i * 62 - 26, 90], [200 + i * 62 + 26, 90]], "#f7d774", 8);
    pen.dot(200, 330, 22, "#8a5a34"); };
  const panoDraw = (cor: string, listra = "#ffffff") => (pen: Pen) => {
    pen.poly([[60, 90], [340, 90], [372, 310], [28, 310]], cor, 10);
    for (const fy of [160, 225]) pen.line([[48, fy], [352, fy]], listra, 13);
    for (const fx2 of [140, 210, 280]) pen.line([[fx2, 94], [fx2 - 8, 306]], listra, 11);
  };
  const garrafa = (pen: Pen) => { pen.poly([[168, 80], [232, 80], [244, 165], [256, 345], [144, 345], [156, 165]], "#c9971f", 9);
    pen.poly([[176, 38], [224, 38], [224, 82], [176, 82]], "#8a5a34", 8);
    pen.poly([[152, 215], [248, 215], [252, 305], [148, 305]], "#fff7e6", 7); };

  switch (cena) {
    case 1: { // Fred irritado: empurra a fritadeira velha com uma mao, martela com a outra
      const bate = Math.abs(Math.sin(t * 6.5));
      const mR = mao(-0.35, 0.25, 1, -0.42, 1.12 + bate * 0.34); // martelo sobe e desce
      const mL = mao(-0.35, 0.25, 1, 0.5, 1.18); // mao na fritadeira velha da bancada
      ator("fred", FRED, { mode: "stand", expr: u < 0.3 ? "stern" : u < 0.55 ? "shock" : "grin", gripR: mR.alvo, gripL: mL.alvo, look: 1, blink }, -0.35, 0.25, 1, 0, { R: mR, L: mL });
      blob(-0.35);
      fx("martelo", martelo, mR.x, mR.y + 0.16, 0.56, 0.56, mR.z, -0.5 + bate * 0.55);
      fx("batatas-murchas", batataDraw(true), 0.6, 1.52, 0.3, 0.36, 1.55, 0.6); // saindo da fritadeira velha
      fx("placa-batata", placaTexto(["Tudo por causa", "de uma batata"]), 0.35, 2.72, 0.88, 0.56, 2.05); // parede livre: longe de janela e luminaria (correcao 23/12)
      if (bate < 0.25) fx("fx-impacto", efeitoImpacto, -0.95, 1.3, 0.55, 0.42, 0.8);
      break;
    }
    case 2: { // mulher ERGUE a batata mole na mao, ela dobra; placa 3 erros no cavalete
      const mR = mao(-0.42, 0.25, 1, -0.4, 1.58 + Math.sin(t * 3) * 0.03);
      ator("mulher", MULHER, { mode: "stand", expr: "nervous", gripR: mR.alvo, look: -1, blink }, -0.42, 0.25, 1, 0, { R: mR });
      blob(-0.42);
      fx("batata-mole", batataDraw(true), mR.x, mR.y - 0.12, 0.44, 0.56, mR.z, 0.35); // pendurada na mao, dobrando
      const pop = 0.65 + 0.35 * smooth((u - 0.4) / 0.18);
      if (u > 0.4) fx("placa-3", placaTexto(["3 ERROS"]), 0.32, 1.52, 0.76 * pop, 0.5 * pop, 0.9); // INTEIRA, longe da borda
      fx("batata-bancada", batataDraw(false, true), 0.35, 1.12, 0.26, 0.32, 1.5, 0.3);
      break;
    }
    case 3: { // vila ao ar livre: avo ABANA o fogo com leque na mao; Fred carrega lenha
      const abana = Math.sin(t * 6.5);
      const mA = mao(-0.78, 0.45, 0.94, 0.42, 1.02 + abana * 0.1);
      ator("avo", AVO, { mode: "stand", expr: "nervous", gripL: mA.alvo, look: 1, blink }, -0.78, 0.45, 0.94, 0, { L: mA });
      fx("leque", leque, mA.x + 0.08, mA.y + 0.16, 0.52, 0.52, mA.z, abana * 0.4);
      const passo = Math.sin(t * 2.2) * 0.16;
      const m1 = mao(0.82 + passo, 0.55, 0.92, -0.3, 0.92), m2 = mao(0.82 + passo, 0.55, 0.92, 0.3, 0.92);
      ator("fred", FRED, { mode: "stroll", phase: (t * 1.5) % 1, expr: "neutral", gripR: m1.alvo, gripL: m2.alvo, look: -1, blink }, 0.82 + passo, 0.55, 0.92, 0, { R: m1, L: m2 });
      fx("lenha-braco", (pen) => { for (let i = 0; i < 3; i++) {
          pen.poly([[70, 150 + i * 62], [330, 138 + i * 62], [330, 196 + i * 62], [70, 208 + i * 62]], "#8a5a34", 9);
          pen.ell(330, 167 + i * 62, 20, 28, "#d9b98a", 8); } },
        0.82 + passo, 0.98, 0.72, 0.5, 0.32);
      blob(-0.78, 0.45); blob(0.82 + passo, 0.55);
      for (let i = 0; i < 4; i++) { const s = ((t * 0.35 + i / 4) % 1 + 1) % 1;
        fx(`fumaca|${i}`, (pen) => pen.ell(200, 200, 90, 62, "rgba(120,120,135,0.5)", 0),
          0.05 + Math.sin(t * 2 + i) * 0.14 + s * 0.3, 1.05 + s * 1.15, 0.42 + s * 0.55, 0.32 + s * 0.4, 0.95); }
      break;
    }
    case 4: { // avo com TAMPA-ESCUDO na mao entre ela e o oleo que respinga da panela
      const treme = Math.sin(t * 9) * 0.02;
      const mL = mao(0.12, 0.25, 1, -0.48, 1.28 + treme, 0, -1); // tampa: mao direita
      const mR = mao(0.12, 0.25, 1, 0.38, 0.92, 0, 1); // colher: mao esquerda
      ator("avo", AVO, { mode: "stand", expr: "shock", gripR: mL.alvo, gripL: mR.alvo, look: -1, blink: 0 }, 0.12, 0.25, 1, 0, { R: mL, L: mR });
      blob(0.12);
      fx("tampa-escudo", (pen) => { pen.ell(200, 200, 140, 140, "#cfd8dc", 10); pen.ell(200, 200, 100, 100, "#aebfc7", 7); pen.dot(200, 200, 28, "#8a5a34"); },
        mL.x, mL.y, 0.66, 0.66, mL.z, treme * 2);
      fx("fx-respingo", efeitoRespingo, -0.72, 1.62, 0.85, 0.64, 1.35); // sai da panela, bate na tampa
      fx("colher", (pen) => { pen.line([[200, 360], [200, 150]], "#8a5a34", 24); pen.ell(200, 118, 42, 54, "#c9a86a", 9); },
        mR.x, mR.y + 0.12, 0.34, 0.44, mR.z, 0.35);
      break;
    }
    case 5: { // avo ESFREGA o fogao: pano e as duas maos na MESMA curva; garrafa NA bancada
      const move = esfregao(t) * 0.13;
      const m1 = mao(-0.05, 0.25, 1, -0.57 + move, 1.04, 0, -1), m2 = mao(-0.05, 0.25, 1, -0.05 + move, 1.04, 0, 1);
      ator("avo", AVO, { mode: "stand", expr: "nervous", gripR: m1.alvo, gripL: m2.alvo, look: -1, blink }, -0.05, 0.25, 1, 0, { R: m1, L: m2 });
      blob(-0.05);
      fx("pano-avo", panoDraw("#bfe3f5", "#5aa9d6"), -0.36 + move, 1.02, 0.56, 0.4, 0.62); // pano de prato azul claro, maos nas bordas
      fx("garrafa-oleo", garrafa, 0.82, 1.19, 0.3, 0.42, 1.55); // garrafa PEQUENA em pe na bancada (topo 0.98)
      fx("mancha-oleo", (pen) => pen.ell(200, 200, 150, 62, "rgba(245,190,80,0.75)", 0), -0.36, 1.0, 0.7, 0.3, 1.2);
      break;
    }
    case 6: { // Fred DESENHA no quadro com lapis na mao; desenho aparece; lampada no "pensou"
      const pensou = tempoPalavra(p, "pensou", ini + 2.2);
      const desenha = { x: -0.42 + Math.cos(t * 5.5) * 0.09, y: 1.72 + Math.sin(t * 5.5) * 0.12 };
      const mR = mao(0.1, 0.25, 1, desenha.x - 0.1, desenha.y, 0, -1);
      ator("fred", FRED, { mode: "stand", expr: t > pensou ? "grin" : "neutral", gripR: mR.alvo, look: -1, blink }, 0.1, 0.25, 1, 0, { R: mR });
      blob(0.1);
      const passo = Math.min(4, Math.floor(u * 5)); // desenho surge em etapas
      fx(`quadro-ideia|${passo}`, (pen) => {
        pen.poly([[30, 30], [370, 30], [370, 370], [30, 370]], "#2a4a3e", 12);
        if (passo >= 1) pen.poly([[118, 168], [282, 168], [282, 326], [118, 326]], "#fff7e6", 9); // caixa
        if (passo >= 2) { pen.ell(200, 112, 46, 46, "#ffd23c", 8); // ventilador
          for (let i = 0; i < 3; i++) { const a = i * 2.1;
            pen.line([[200, 112], [200 + Math.cos(a) * 40, 112 + Math.sin(a) * 40]], "#8a5a34", 11); } }
        if (passo >= 3) for (let i = 0; i < 3; i++) // setas do ar
          pen.arc(200, 247, 118, 88, i * 120, i * 120 + 74, 13, "#f07818");
        if (passo >= 4) for (let i = 0; i < 4; i++) // batatinhas dentro
          pen.poly([[152 + i * 28, 238], [172 + i * 28, 242], [166 + i * 28, 306], [148 + i * 28, 300]], "#f7c948", 7);
      }, -0.62, 1.78, 1.02, 1.02, 1.55);
      fx("lapis", (pen) => { pen.poly([[186, 60], [214, 60], [206, 300], [200, 348], [194, 300]], "#f7c948", 8);
          pen.poly([[194, 300], [206, 300], [200, 348]], "#3a3d47", 6); },
        mR.x + 0.05, mR.y + 0.16, 0.38, 0.52, mR.z, 0.6);
      if (t > pensou - LEAD) fx("lampada-ideia", (pen) => { pen.ell(200, 170, 86, 96, "#ffe97a", 10);
          pen.poly([[168, 252], [232, 252], [224, 306], [176, 306]], "#8a8f9e", 8);
          for (let i = 0; i < 6; i++) { const a = i * 1.05;
            pen.line([[200 + Math.cos(a) * 104, 170 + Math.sin(a) * 112], [200 + Math.cos(a) * 138, 170 + Math.sin(a) * 148]], "#f5a623", 13); } },
        0.1, 2.62 + Math.sin(t * 5) * 0.04, 0.52, 0.52, 0.55);
      break;
    }
    case 7: { // prototipo grande, gaveta aberta com batatas, setas giram; Fred gira o botao
      const gira = Math.sin(t * 4) * 0.05;
      const mR = mao(-0.35, 0.25, 1, 0.56, 1.42 + gira, 0, 1);
      ator("fred", FRED, { mode: "stand", expr: "laugh", gripL: mR.alvo, look: 1, blink }, -0.35, 0.25, 1, 0, { L: mR });
      blob(-0.35);
      fx("setas-ar", setasAr, 0.52, 1.72, 1.3, 1.04, 1.15, (t * 1.7) % (Math.PI * 2));
      fx("placa-diagrama", placaTexto(["AR QUENTE", "GIRANDO"]), -0.62, 2.52, 0.72, 0.45, 1.6); // diagrama "olha por dentro" da referencia v8: placa de 2 palavras dentro da cena
      fx("botao-prototipo", (pen) => { pen.ell(200, 200, 74, 74, "#d93a2b", 10); pen.line([[200, 200], [200, 140]], "#fff7e6", 20); },
        mR.x, mR.y, 0.34, 0.34, mR.z, gira * 3);
      break;
    }
    case 8: { // rua de verdade: multidao APONTA para a vitrine com o aparelho dentro
      const aponta = (ax: number, az: number, sc: number) => mao(ax, az, sc, 0.42, 1.38, 0, 1);
      const a1 = aponta(-0.82, 0.4, 0.92), a2 = aponta(-0.3, 0.25, 1), a3 = aponta(0.14, 0.45, 0.88);
      ator("mulher", MULHER, { mode: "stand", expr: "laugh", gripL: a1.alvo, look: 1, blink }, -0.82, 0.4, 0.92, 0, { L: a1 });
      ator("fred", FRED, { mode: "stand", expr: "grin", gripL: a2.alvo, look: 1, blink }, -0.3, 0.25, 1, 0, { L: a2 });
      ator("avo", AVO, { mode: "stand", expr: "laugh", gripL: a3.alvo, look: 1, blink }, 0.14, 0.45, 0.88, 0, { L: a3 });
      blob(-0.82, 0.4); blob(-0.3); blob(0.14, 0.45);
      fx("fx-brilhos", efeitoBrilhos, 0.75, 1.85, 0.8, 0.52, 1.35);
      break;
    }
    case 9: { // erro 1: cesto LOTADO na mao dela, ar bate e volta (X) -> espalhado (visto)
      const lotado = u < 0.55;
      const mR = mao(-0.48, 0.25, 1, 0.52, 1.22, 0, 1);
      ator("mulher", MULHER, { mode: "stand", expr: lotado ? "nervous" : "laugh", gripL: mR.alvo, look: 1, blink }, -0.48, 0.25, 1, 0, { L: mR }); // x=-0,48: corpo inteiro no close (conferidor)
      blob(-0.48);
      fx("setas-ar", setasAr, 0.62, 1.66, 1.05, 0.84, 1.1, lotado ? Math.sin(t * 10) * 0.16 : (t * 1.9) % (Math.PI * 2));
      if (lotado) for (let i = 0; i < 4; i++) // batatas transbordando do cesto
        fx(`batata-lotada|${i}`, batataDraw(false), 0.38 + i * 0.17, 1.62 + (i % 2) * 0.1, 0.2, 0.28, 1.2, i * 0.8);
      fx(lotado ? "simbolo-x" : "simbolo-ok", simbolo(!lotado), 0.98, 2.3, 0.44, 0.44, 0.9);
      fx("contador-erro1", placaTexto(["ERRO 1 DE 3"]), -0.52, 2.42, 0.8, 0.5, 1.6); // longe da janela (correcao 23/12) // contador dentro da cena, inteiro
      break;
    }
    case 10: { // erro 2: maos secam as batatas no pano sobre a bancada; depois fio de oleo
      const seca = u < 0.62;
      const move = esfregao(t) * 0.11;
      if (seca) {
        const m1 = mao(-0.5, 0.25, 1, 0.42 + move, 1.1, 0, -1), m2 = mao(-0.5, 0.25, 1, 0.72 + move, 1.1, 0, 1);
        ator("mulher", MULHER, { mode: "stand", expr: "grin", gripR: m1.alvo, gripL: m2.alvo, look: 1, blink }, -0.5, 0.25, 1, 0, { R: m1, L: m2 });
        fx("pano-seca", panoDraw("#f7f3e8", "#d93a2b"), 0.07 + move, 1.08, 0.58, 0.42, 0.95); // pano de prato creme, maos nas bordas
        fx("batata-seca", batataDraw(false), 0.07 + move, 1.3, 0.28, 0.36, 0.8, 0.3);
        const gotas = 1 - u / 0.62; // gotas somem conforme seca
        if (gotas > 0.15) fx("gotas", efeitoLagrimas, 0.07, 1.66, 0.66 * gotas + 0.2, 0.42, 0.85);
      } else {
        const mR = mao(-0.5, 0.25, 1, 0.52, 1.52, 0, 1);
        ator("mulher", MULHER, { mode: "stand", expr: "laugh", gripL: mR.alvo, look: 1, blink }, -0.5, 0.25, 1, 0, { L: mR });
        fx("garrafa-oleo", garrafa, mR.x, mR.y + 0.06, 0.28, 0.38, mR.z, 0.85); // garrafa PEQUENA inclinada NA mao, fio fino
        fx("fio-oleo", (pen) => { pen.line([[200, 30], [200, 300]], "#f5be50", 13); pen.ell(200, 322, 36, 20, "#f5be50", 6); },
          0.3, 1.32, 0.36, 0.56, 0.85);
        fx("batata-seca", batataDraw(false, true), 0.12, 1.14, 0.28, 0.36, 0.9, 0.3);
      }
      fx("contador-erro2", placaTexto(["ERRO 2 DE 3"]), -0.52, 2.42, 0.8, 0.5, 1.6); // longe da janela (correcao 23/12)
      blob(-0.5);
      break;
    }
    case 11: { // erro 3: cesto NAO maos do heroi sacudindo, batatas saltam DE DENTRO
      const sacode = Math.sin(t * 8);
      const cesto = { x: -0.02 + sacode * 0.06, y: 1.06 + Math.abs(Math.sin(t * 8)) * 0.09 };
      // ator atras do cesto: maos simetricas, nenhuma cruza o meio (guia duas maos)
      const m1 = mao(-0.18, 0.25, 1, cesto.x + 0.18 - 0.3, cesto.y + 0.16, 0, -1);
      const m2 = mao(-0.18, 0.25, 1, cesto.x + 0.18 + 0.3, cesto.y + 0.16, 0, 1);
      ator("heroi", HERO, { mode: "stand", expr: "laugh", gripR: m1.alvo, gripL: m2.alvo, look: 1, blink }, -0.18, 0.25, 1, 0, { R: m1, L: m2 });
      blob(-0.18);
      fx("cesto", (pen) => { pen.poly([[60, 140], [340, 140], [306, 336], [94, 336]], "#3a3d47", 10);
          pen.poly([[60, 140], [340, 140], [332, 190], [68, 190]], "#23242c", 8);
          pen.line([[60, 165], [18, 150]], "#d93a2b", 26); pen.line([[340, 165], [382, 150]], "#d93a2b", 26); },
        cesto.x, cesto.y, 0.8, 0.64, 0.02, sacode * 0.08); // cesto NA FRENTE do torso, nas maos
      fx("contador-erro3", placaTexto(["ERRO 3 DE 3"]), -0.52, 2.42, 0.8, 0.5, 1.6); // longe da janela (correcao 23/12)
      for (let i = 0; i < 5; i++) { const ph = ((t * 1.6 + i * 0.23) % 1 + 1) % 1;
        const alt = 4 * ph * (1 - ph); // gravidade: sobe rapido, cai acelerando
        fx(`batata-salta|${i}`, batataDraw(false, true), cesto.x - 0.24 + i * 0.12, cesto.y + 0.34 + alt * 0.34, 0.22, 0.28, 0.48, i * 0.7 + ph * 2.2); }
      break;
    }
    default: { // familia sentada EM CADEIRAS a mesa, corpos inteiros acima da mesa;
      // uma mao leva a batata a boca (cotovelo para fora/baixo), a outra
      // DESCANSA na mesa na frente do proprio corpo. Sem placa repetida
      // (cortava atras da janela), sem brilho na janela, cartao #publi
      // inteiro no chao ao lado da mesa, sem sobrepor mesa/personagem.
      const AY = 0.4; // assento: tampo na altura do cotovelo (guia sentado)
      const morde = (ax: number, az: number, sc: number, lado = -1) =>
        mao(ax, az, sc, lado * 0.16, 1.2 + Math.sin(t * 4 + ax * 5) * 0.02, AY, lado, -0.34); // mao BAIXA e A FRENTE do peito segurando a base (dz -0,18 sumia dentro do vestido)
      const descansa = (ax: number, az: number, sc: number, lado: number) =>
        mao(ax, az, sc, lado * 0.33, 0.61 + Math.sin(t * 2.1 + ax * 4) * 0.008, AY, lado, -0.3); // mao APOIADA no tampo, a frente do corpo
      const h1 = morde(-0.85, 1.0, 0.98, 1), d1 = descansa(-0.85, 1.0, 0.98, -1);
      const h2 = morde(0, 1.05, 0.94, -1), d2 = descansa(0, 1.05, 0.94, 1);
      const h3 = morde(0.85, 1.1, 0.9, -1), d3 = descansa(0.85, 1.1, 0.9, 1);
      const acena = t > tempoPalavra(p, "link", fim - 2.0) - LEAD; // fecho: acena p/ o link
      ator("heroi", HERO, { mode: "sit", expr: "laugh", gripL: acena ? undefined : h1.alvo, gripR: d1.alvo,
        wave: acena ? Math.sin(t * 7) : undefined, look: 0, blink }, -0.85, 1.0, 0.98, AY, acena ? { R: d1 } : { L: h1, R: d1 });
      ator("mulher", MULHER, { mode: "sit", expr: "laugh", gripR: h2.alvo, gripL: d2.alvo, look: -1, blink }, 0, 1.05, 0.94, AY, { R: h2, L: d2 });
      ator("avo", AVO, { mode: "sit", expr: "smile_closed", gripR: h3.alvo, gripL: d3.alvo, look: -1, blink }, 0.85, 1.1, 0.9, AY, { R: h3, L: d3 });
      // batata PEQUENA (0,055 x 0,13): ponta encostando na boca, base na mao
      // VISIVEL ao lado (mao nao fica atras da batata). Antes: plano 0,3x0,42
      // a z-0,38 da mao = tabua amarela gigante cobrindo mao e boca (23/12).
      const come: [number, number, number, number][] = [[-0.85, 1.0, 0.98, 1], [0, 1.05, 0.94, -1], [0.85, 1.1, 0.9, -1]];
      come.forEach(([ax, az, sc, lado], i) => { if (i === 0 && acena) return;
        const bocaY = AY + 0.895 * sc; // centro da cabeca sentado menos a boca
        fx(`batata-boca|${i}`, batataPequena, ax + lado * 0.075 * sc, bocaY - 0.045, 0.28, 0.28, az - 0.36, lado * 0.14); });
      fx("tigela-batatas", (pen) => { pen.poly([[60, 190], [340, 190], [300, 320], [100, 320]], "#0ea5a4", 10);
          for (let i = 0; i < 5; i++) pen.poly([[110 + i * 42, 96], [136 + i * 42, 104], [128 + i * 42, 196], [104 + i * 42, 188]], "#f7c948", 8); },
        -0.05, 0.74, 0.66, 0.46, 0.38); // tigela apoiada na mesa (topo 0,54)
      // cartao do produto INTEIRO no chao, ao lado da mesa (x espelhado:
      // aparece no canto livre), longe da legenda e de qualquer corpo
      fx("cartao-produto", (pen) => {
        pen.poly([[36, 70], [364, 70], [364, 372], [36, 372]], "#fff7e6", 10);
        pen.poly([[146, 96], [254, 96], [266, 238], [134, 238]], "#23242c", 8);
        pen.poly([[158, 206], [242, 206], [244, 238], [156, 238]], "#3a3d47", 6);
        pen.dot(200, 142, 13, "#7ac74f"); pen.dot(200, 176, 10, "#ffd23c");
        const g = pen.g;
        g.fillStyle = "#23242c"; g.textAlign = "center";
        g.font = "900 52px Arial"; g.fillText("#publi", 200, 298);
        g.font = "700 38px Arial"; g.fillText("link no perfil", 200, 346);
      }, 0.78, 0.3, 0.46, 0.42, 0.3); // auditoria fotos 23/12: legivel no celular, inteiro COM MARGEM da borda (0,92 encostava na esquerda, 23/12)
      break;
    }
  }
  return out;
};

const stageBase = (p: MotorProps, cena: number, t: number): Stage => {
  if (p.config.cenas.length === 12) return stageInventor(p, cena, t);
  const out: Stage = { places: [], fx: [] };
  const cores = VILAO_CORES[p.config.vilao];
  const h = heroAt(p, cena, t);
  const humorHeroi = humorAt(p, cena, "heroi", t);
  if (humorHeroi) h.fo = { ...h.fo, expr: humorHeroi as typeof h.fo.expr };
  // maos do heroi 3D: pano esfregando (mesma curva do pano) e cabo da causa
  const maosHeroi: { gripL?: MaoAlvo; gripR?: MaoAlvo } = {};
  if (h.fo.scrub !== undefined) {
    const esf = -h.fo.scrub;
    const dyPano = h.fo.mode === "sit" ? 0.8 : 0.74; // coord. do corpo (sentado compensa os 0,42 do rig)
    maosHeroi.gripR = { dx: esf * 0.173 - 0.093, dy: dyPano };
    maosHeroi.gripL = { dx: esf * 0.173 + 0.093, dy: dyPano };
  } else if (h.fo.hold !== undefined) {
    maosHeroi.gripR = { dx: -0.52, dy: 1.1 + h.fo.hold * 0.04 }; // fim do cabo, mao direita
  }
  out.places.push({
    key: `heroi|${JSON.stringify(h.fo, (_k, v) => typeof v === "number" ? Math.round(v * 40) / 40 : v)}`,
    draw: (pen) => bodyFront(pen, HERO, { ...h.fo, seed: 7 }),
    x: h.x, y: h.y, z: h.z, scale: h.scale ?? 1, size: [1080, 1800, 1.8], ator: true,
    ator3d: { quem: "heroi", pose: { t, expr: h.fo.expr, blink: typeof h.fo.blink === "number" ? h.fo.blink : 0,
      mode: h.fo.mode, phase: h.fo.phase, tilt: h.fo.tilt, headTilt: h.fo.headTilt, look: h.fo.look,
      wave: h.fo.wave, point: h.fo.point, hold: h.fo.hold, scrub: h.fo.scrub, fala: energiaAt(p, t), ...maosHeroi } },
  });
  // sombra de contato simples (cartao achatado)
  const blobDraw = (pen: Pen) => { pen.ell(64, 64, 56, 40, "rgba(30,28,60,0.35)", 0); };
  out.fx.push({ key: "blob", cw: 128, ch: 128, draw: blobDraw, x: h.x, y: 0.02, z: h.z, w: 0.62, h: 0.45, flat: true, soft: true });

  MONS.forEach((m, i) => {
    let { x, y, z, s } = m;
    let expr: "festa" | "riso" | "medo" | "tchau" | "aponta" = "festa";
    const bounce = Math.abs(Math.sin(t * 5.2 + m.ph));
    const fase = faseAt(p, cena);
    const oito = p.config.cenas.length === 8;
    if (fase === "causa") { // nascem DA FRIGIDEIRA na palavra "nasceram", nao antes
      const nasceram = tempoPalavra(p, "nasceram", p.limites[0] + 4.5);
      const nasce = smooth((t - (nasceram - LEAD) - i * 0.42) / 0.5);
      if (nasce <= 0) return;
      // sai de dentro da frigideira (-1.65, bancada) e pousa no lugar da festa
      const origem = { x: -1.65 + (i - 2) * 0.14, y: 1.18, z: 1.55 };
      x = origem.x + (m.x - origem.x) * nasce;
      y = origem.y + (m.y - origem.y) * nasce + Math.sin(nasce * Math.PI) * 0.42 + bounce * 0.13 * nasce;
      z = origem.z + (m.z - origem.z) * nasce;
      s *= 0.3 + 0.7 * nasce; expr = "festa";
    } else if (fase === "problema") {
      const escorregava = tempoPalavra(p, "escorregava", p.palavras.problema + 1.7);
      const apontou = tempoPalavra(p, "apontou", escorregava + 3.5);
      y += bounce * 0.1;
      expr = t > escorregava - LEAD ? "riso" : "festa";
      if (oito && i === 4 && t > apontou - LEAD) { // UM deles aponta e ri mais alto
        x = 1.25; y = 0.95 + bounce * 0.16; z = 1.35; s = 0.95; expr = "aponta";
      }
    } else if (fase === "falha") { y += bounce * 0.08; expr = "riso"; }
    else if (fase === "ajudante") {
      const chamou = tempoPalavra(p, "chamei", p.palavras.ajudante - 0.5);
      expr = t > chamou - LEAD ? "medo" : "festa"; y += bounce * 0.03;
    }
    else if (fase === "prova") { // fogem pela JANELA na palavra "fugiram" (ou sugados)
      const jan = JANELA[p.config.cenario];
      if (p.config.ajudante === "aspirador") {
        const k = smooth((t - (p.palavras.resolve - LEAD) - i * 0.28) / 1.1);
        if (k >= 1) return;
        x += (0.75 - x) * k * 0.92; y += (0.45 - y) * k + Math.sin(k * Math.PI) * 0.35; z += (0.75 - z) * k;
        s *= 1 - k * 0.55; expr = "medo";
      } else {
        const fugiram = tempoPalavra(p, "fugiram", p.palavras.paz - 1.4);
        const k = smooth((t - (fugiram - LEAD) - i * 0.3) / 1.45);
        const ultimo = i === 4;
        // destino: vao aberto da janela; o ultimo para SENTADO no peitoril
        const dx = ultimo ? jan.x + 0.02 : jan.x - 0.34 + i * 0.17; // pelo VAO aberto, nunca pelo vidro
        const dy = ultimo ? jan.y - 0.78 : jan.y - 0.1 + (i % 2) * 0.3;
        if (k >= 1 && !ultimo) return; // saiu pela janela
        x += (dx - x) * k; y += (dy - y) * k + Math.sin(k * Math.PI) * 0.28
          + (k > 0 && k < 1 ? Math.abs(Math.sin(t * 11 + m.ph)) * 0.09 : bounce * 0.03);
        z += (2.02 - z) * k;
        s *= 1 - k * (ultimo ? 0.15 : 0.45);
        expr = k > 0.8 && ultimo ? "tchau" : "medo";
      }
    } else if (fase === "virada" || fase === "fecho") {
      // ultimo no peitoril; acena na palavra "acenou" e sai DEPOIS de "janela"
      if (i !== 4 || p.config.ajudante === "aspirador") return;
      const jan = JANELA[p.config.cenario];
      const acenou = tempoPalavra(p, "acenou", p.palavras.paz + 4.1);
      const janelaPalavra = tempoPalavra(p, "janela", acenou + 1.6);
      x = jan.x + 0.02; y = jan.y - 0.78 + bounce * 0.035; z = 2.02; s *= 0.85; // sentado no peitoril, no centro do vao
      expr = t > acenou - LEAD ? "tchau" : "medo";
      const sai = smooth((t - (janelaPalavra + 0.35)) / 1.1);
      if (sai >= 1) return;
      x += sai * 0.04; y += sai * 0.55; s *= 1 - sai * 0.85; // sai reto pelo vao aberto
    } else return;
    const squash = 1 - Math.cos(t * 5.2 + m.ph) * 0.08;
    out.fx.push({
      key: `monstro|${p.config.vilao}|${expr}`, cw: 400, ch: 400, draw: monster(cores, expr),
      x, y: y + s * 0.5 * squash, z, w: s / Math.sqrt(squash), h: s * squash,
    });
    if (m.y === 0 && fase !== "prova") out.fx.push({ key: "blob", cw: 128, ch: 128, draw: blobDraw, x, y: 0.02, z, w: 0.45, h: 0.32, flat: true, soft: true });
  });
  if ((faseAt(p, cena) === "causa" && t > tempoPalavra(p, "festa", p.limites[0] + 6) - LEAD) || faseAt(p, cena) === "problema") {
    for (let i = 0; i < 3; i++) {
      const u = ((t * 0.45 + i / 3) % 1 + 1) % 1;
      out.fx.push({ key: `nota|${i}`, cw: 200, ch: 260, draw: (pen) => fxNote(pen, i), x: -1.2 + i * 0.8 + Math.sin(t * 2 + i) * 0.08, y: 1.8 + u * 0.6, z: 1.45, w: 0.3, h: 0.39, soft: true });
    }
  }
  if (faseAt(p, cena) === "falha") {
    // PANO UNICO NA FRENTE DELE, maos visiveis segurando a borda superior.
    // Antes o pano ficava ATRAS do corpo (z maior que o heroi) e so a ponta
    // aparecia como pilha ao lado. Agora: pano a frente (z menor), no chao,
    // topo na altura das maos (sole-58u no desenho = 0,34m), mao desenhada
    // por cima da borda, tudo na MESMA curva sin(t*6.2) e mesmo deslocamento.
    const pegou = tempoPalavra(p, "pano", p.limites[cena - 1] + 0.7);
    const escorreguei = tempoPalavra(p, "escorreguei", pegou + 6.2);
    if (t >= pegou - LEAD) {
      const esfregando = t < escorreguei - LEAD;
      const desce = smooth((t - pegou) / 0.55);
      const esfrega = (esfregando ? esfregao(t) : esfregao(escorreguei - LEAD)) * desce;
      const escalaHeroi = 1.14;
      const centro = PANO_HEROI_X + esfrega * PANO_AMP * escalaHeroi;
      const maoY = 0.34, separacao = 0.093 * escalaHeroi;
      out.fx.push({
        key: "pano", cw: 400, ch: 240,
        draw: (pen) => {
          // pano de prato aberto no chao, perspectiva de frente: borda superior
          // reta (onde as maos seguram), laterais abrindo, xadrez legivel
          pen.poly([[62, 26], [338, 26], [382, 206], [18, 206]], "#8fd3f2", 11);
          for (const fx of [118, 176, 234, 292]) pen.line([[fx, 30], [fx - 14 + (fx - 200) * 0.14, 202]], "#ffffff", 14);
          for (const fy of [82, 132, 178]) pen.line([[52 - (fy - 26) * 0.24, fy], [348 + (fy - 26) * 0.24, fy]], "#ffffff", 14);
          pen.poly([[62, 26], [338, 26], [344, 56], [56, 56]], "#5aa9d6", 8); // faixa da borda superior
        },
        x: centro, y: 0.17, z: 0.22, w: 0.72, h: 0.36, rot: esfrega * 0.03,
      });
      // as duas maos POR CIMA da borda superior, dedos dobrados segurando
      for (const lado of [-1, 1]) {
        out.fx.push({
          key: "mao-pano", cw: 160, ch: 140,
          draw: (pen) => {
            pen.ell(80, 66, 46, 40, "#d98a5a", 9);
            for (let i = 0; i < 4; i++) pen.line([[48 + i * 22, 92], [48 + i * 22, 122]], "#d98a5a", 17);
            pen.ell(80, 58, 30, 20, "#e8a878", 0);
          },
          x: centro + lado * separacao, y: maoY, z: 0.16, w: 0.17, h: 0.15,
        });
      }
    }
  }
  // ---- efeitos desenhados das referencias (sem letra no ar) ----
  const oito = p.config.cenas.length === 8;
  if (oito && faseAt(p, cena) === "causa") {
    const espirrou = tempoPalavra(p, "espirrou", p.limites[1] + 1.0);
    if (t > espirrou - LEAD && t < espirrou + 1.6) {
      const pop = 0.7 + 0.3 * smooth((t - espirrou) / 0.3);
      out.fx.push({ key: "fx-respingo", cw: 400, ch: 300, draw: efeitoRespingo,
        x: -1.62, y: 1.62, z: 1.25, w: 0.95 * pop, h: 0.71 * pop });
    }
  }
  if (oito && faseAt(p, cena) === "problema") {
    const bam = tempoPalavrasBam(p);
    if (t > bam && t < bam + 0.85) {
      const pop = 0.65 + 0.35 * smooth((t - bam) / 0.2);
      out.fx.push({ key: "fx-impacto", cw: 400, ch: 300, draw: efeitoImpacto,
        x: 0.72, y: 0.34, z: 0.3, w: 0.85 * pop, h: 0.64 * pop });
    }
    const riu = tempoPalavra(p, "riu", p.palavras.problema + 5.2);
    if (t > riu - LEAD) { // risada: corpo tremendo (bounce) + lagrimas de rir
      const sobe = ((t * 0.9) % 1 + 1) % 1;
      out.fx.push({ key: "fx-lagrimas", cw: 400, ch: 260, draw: efeitoLagrimas,
        x: 1.22, y: 1.78 + sobe * 0.14, z: 1.2, w: 0.8, h: 0.52, soft: true });
    }
  }
  if (oito && faseAt(p, cena) === "falha") {
    const escorreguei = tempoPalavra(p, "escorreguei", (p.palavras.falha ?? 19) + 6.4);
    const bam2 = escorreguei + 0.35;
    if (t > bam2 && t < bam2 + 0.85) {
      const pop = 0.65 + 0.35 * smooth((t - bam2) / 0.2);
      out.fx.push({ key: "fx-impacto", cw: 400, ch: 300, draw: efeitoImpacto,
        x: 0.62, y: 0.34, z: 0.35, w: 0.85 * pop, h: 0.64 * pop });
    }
  }
  if (oito && (faseAt(p, cena) === "ajudante" || faseAt(p, cena) === "prova")) {
    // ajudante se apresenta trabalhando: brilho + vapor (mundo), sem placa
    const gaveta = tempoPalavra(p, "gaveta", p.palavras.ajudante + 2.4);
    const batatinhas = tempoPalavra(p, "batatinhas", p.palavras.resolve + 4.2, 2);
    const ativo = (faseAt(p, cena) === "ajudante" && t > gaveta - LEAD)
      || (faseAt(p, cena) === "prova" && t > batatinhas - LEAD);
    if (ativo) {
      const pulso = 1 + Math.sin(t * 7) * 0.08;
      out.fx.push({ key: "fx-brilhos", cw: 400, ch: 260, draw: efeitoBrilhos,
        x: 0.85, y: 1.98, z: 1.35, w: 0.85 * pulso, h: 0.55 * pulso, soft: true });
    }
  }
  return out;
};

/** LABS (23/12/2026): olho 5 quadros antes da cabeca, expressao com bounce
 *  e gesto livre com recuo de ~6 quadros. Tudo por amostragem do proprio
 *  palco nos quadros anteriores (funcao pura do tempo: render paralelo e
 *  foto solta dao o mesmo resultado). Mao segurando objeto nao recua:
 *  objeto na mao manda mais que o gesto. */
const cachePalco = new WeakMap<MotorProps, Map<string, Stage>>();
const palcoEm = (p: MotorProps, cena: number, t: number): Stage => {
  let mapa = cachePalco.get(p);
  if (!mapa) { mapa = new Map(); cachePalco.set(p, mapa); }
  const chave = `${cena}|${Math.round(t * 30)}`;
  let st = mapa.get(chave);
  if (!st) {
    if (mapa.size > 6000) mapa.clear();
    st = stageBase(p, cena, t);
    mapa.set(chave, st);
  }
  return st;
};
export const stage = (p: MotorProps, cena: number, t: number): Stage => {
  const atual = palcoEm(p, cena, t);
  const ini = p.limites[cena - 1] ?? 0;
  const atores = atual.places.filter((pl) => pl.ator3d);
  if (!atores.length || t - ini < 1 / 30) return atual;
  // historico de poses por indice de ator (mesma ordem de entrada)
  const historico: (Pose3D | undefined)[][] = atores.map(() => []);
  for (let q = 1; q <= 18; q++) {
    const tq = t - q / 30;
    if (tq < ini) break;
    const antes = palcoEm(p, cena, tq).places.filter((pl) => pl.ator3d);
    atores.forEach((pl, i) => {
      const par = antes[i]?.ator3d?.quem === pl.ator3d!.quem ? antes[i] : antes.find((a) => a.ator3d!.quem === pl.ator3d!.quem);
      historico[i][q] = par?.ator3d?.pose;
    });
  }
  atores.forEach((pl, i) => {
    const pose = pl.ator3d!.pose, hist = historico[i];
    // olhoLook guarda o look original (cache muta a pose: ler dele, nao do
    // look ja atrasado, para o atraso ser exatamente 5 quadros sempre)
    pose.olhoLook = pose.olhoLook ?? pose.look ?? 0;
    const cabeca = hist[QUADROS_OLHO];
    if (cabeca) pose.look = cabeca.olhoLook ?? cabeca.look ?? pose.look;
    // bounce: quadros desde a ultima troca de expressao
    let troca = 14;
    for (let q = 1; q <= 14; q++) if (!hist[q] || hist[q]!.expr !== pose.expr) { troca = q - 1; break; }
    pose.exprBounce = bounceExpressao(troca / 30);
    // LABS: rosto reage a cada ~4 palavras (~1,6s) com pulso pequeno,
    // preso ao inicio real da palavra — expressao viva sem trocar o humor
    const palavras = (p.legendas ?? []).flatMap((b) => b.palavras);
    let ultima = -1;
    palavras.forEach((w, wi) => { if (w.inicio <= t) ultima = wi; });
    if (ultima >= 0 && ultima % 4 === 0) {
      const desde = t - palavras[ultima].inicio;
      if (desde < 0.3) pose.exprBounce = Math.max(pose.exprBounce, 1 + 0.045 * Math.sin((desde / 0.3) * Math.PI));
    }
    // recuo: gesto livre (acenar/apontar) prepara recuando ~6 quadros
    const gesto = pose.wave !== undefined || pose.point !== undefined;
    if (gesto) {
      let inicio = 18;
      for (let q = 1; q <= 18; q++) {
        const h = hist[q];
        if (!h || (h.wave === undefined && h.point === undefined)) { inicio = q - 1; break; }
      }
      pose.gestoFator = recuoGesto(inicio);
    }
  });
  return atual;
};
