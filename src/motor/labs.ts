// Melhorias do estudo LABS "historias em codigo" (23/12/2026), adaptadas ao
// nosso motor e as regras da casa (sem desfoque, sem plaquinha no topo,
// objeto na mao, braco sem cruzar o tronco, legenda sem sobreposicao).
// Funcoes puras: o conferidor (scripts/conferir-camera.mjs e
// scripts/conferir-labs.mjs) mede os mesmos numeros que o render usa.
// Fonte do aprendizado: ESTUDO-VIDEO-LABS-HISTORIAS-CODIGO.md + skill
// historias_em_codigo_labs. Codigo nosso, personagem nosso.
import { FPS, MotorProps, V3, clamp01 } from "./tipos";

// ---------------------------------------------------------------- curvas
/** Curvas cubic-bezier nomeadas do estudo (x1,y1,x2,y2). */
export const CURVAS = {
  pico: [0.825, 0, 0.15, 1],       // padrao camera/objeto
  picoSuave: [0.695, 0, 0.29, 1],  // viagem longa de camera
  freioLongo: [0.35, 0, 0, 1],     // entrada: chega freando
  arranqueTardio: [1, 0, 0.75, 1], // saida: demora e dispara
  geo: [0.37, 0, 0.33, 0.98],      // deriva lenta
} as const;
export type NomeCurva = keyof typeof CURVAS;

/** cubic-bezier CSS: dado u (tempo), devolve o progresso (valor). */
export const curvaBezier = (nome: NomeCurva, u: number): number => {
  const [x1, y1, x2, y2] = CURVAS[nome];
  const x = clamp01(u);
  if (x === 0 || x === 1) return x;
  // resolve x(t)=u por Newton com reserva de bissecao
  let t = x, lo = 0, hi = 1;
  const bx = (s: number) => 3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s;
  const by = (s: number) => 3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s;
  for (let i = 0; i < 24; i++) {
    const erro = bx(t) - x;
    if (Math.abs(erro) < 1e-6) break;
    if (erro > 0) hi = t; else lo = t;
    const d = 3 * (1 - t) * (1 - t) * x1 + 6 * (1 - t) * t * (x2 - x1) + 3 * t * t * (1 - x2);
    const nt = d > 1e-6 ? t - erro / d : (lo + hi) / 2;
    t = nt > lo && nt < hi ? nt : (lo + hi) / 2;
  }
  return by(t);
};

// ------------------------------------------------- camera continua (LABS)
// Valor = inicial + deriva(t) + soma de movimentos sobrepostos x curva.
// O movimento seguinte comeca antes de o anterior terminar (sobreposicao
// de 0,3-1,3s quando os planos sao curtos) e a deriva nunca zera: a
// velocidade entre dois picos fica entre 10% e 85% do menor pico.
// Zoom entra somando no LOG do zoom (multiplicacao, nao soma linear).
export type PlanoCam = { pos: V3; look: V3; fov?: number; roll?: number };
export type MarcoCam = { t: number; shot: PlanoCam };
export type CamLabs = { pos: V3; look: V3; fov: number; roll: number };

const logZoomDe = (fov: number) => Math.log(Math.tan((46 * Math.PI) / 360) / Math.tan((fov * Math.PI) / 360));
const fovDeLogZoom = (lz: number) => (360 / Math.PI) * Math.atan(Math.tan((46 * Math.PI) / 360) * Math.exp(-lz));

/** Deriva viva da camera: respiro lateral/vertical + empurrao lento de
 *  lente (log). Amplitude pequena no quadro (<=3% de escala), mas a
 *  velocidade nunca zera entre viagens. Fase pelo tempo absoluto para
 *  nao pular no corte de cena (o objeto cruzando a lente mascara o corte). */
export const derivaCam = (t: number, _tCena: number) => {
  const w = (2 * Math.PI) / 3.2;
  // quadratura: quando o deslize lateral para (ponta do seno), o respiro
  // de lente esta na velocidade maxima, e vice-versa — a velocidade da
  // deriva nunca zera (vale entre viagens fica acima de 10% do pico).
  return {
    dx: 0.04 * Math.sin(w * t),
    dy: 0.024 * Math.sin(w * t * 0.83 + 1.3),
    dLookX: 0.03 * Math.sin(w * t),
    dLookY: 0.016 * Math.sin(w * t * 0.83 + 1.3),
    // empurrao lento no log do zoom (ciclo de 19s, sem pulo no corte)
    // + respiro de +-2% em quadratura com o deslize
    logZoom: 0.045 * (1 - Math.cos((2 * Math.PI * t) / 19)) + 0.02 * Math.cos(w * t),
    roll: 0.004 * Math.sin(w * t * 0.61),
  };
};

/** Camera a partir de marcos (palavra -> enquadramento), movimento continuo.
 *  Cada viagem dura ~85% do intervalo ate o proximo marco (1,0-2,4s),
 *  comeca 75% da duracao antes da palavra (chega nela ja enquadrado,
 *  ainda se movendo) e usa a curva picoSuave; viagens vizinhas se
 *  sobrepoem quando o intervalo e curto. */
export const camContinua = (marcos: MarcoCam[], t: number, tCenaIni: number): CamLabs => {
  const ms = [...marcos].sort((a, b) => a.t - b.t);
  const base = ms[0].shot;
  const pos: V3 = [...base.pos] as V3;
  const look: V3 = [...base.look] as V3;
  let logZoom = logZoomDe(base.fov ?? 46);
  let roll = base.roll ?? 0;
  for (let i = 1; i < ms.length; i++) {
    const anterior = ms[i - 1].shot, atual = ms[i].shot;
    const gap = Math.max(0.6, (ms[i + 1]?.t ?? ms[i].t + 2.6) - ms[i].t);
    const dur = Math.max(1.6, Math.min(4.2, gap * 1.25)); // sobrepoe a viagem seguinte (LABS: 0,3-1,3s)
    const inicio = ms[i].t - dur * 0.75;
    const k = curvaBezier("picoSuave", (t - inicio) / dur);
    if (k <= 0) continue;
    for (let a = 0; a < 3; a++) {
      pos[a] += (atual.pos[a] - anterior.pos[a]) * k;
      look[a] += (atual.look[a] - anterior.look[a]) * k;
    }
    logZoom += (logZoomDe(atual.fov ?? 46) - logZoomDe(anterior.fov ?? 46)) * k;
    roll += ((atual.roll ?? 0) - (anterior.roll ?? 0)) * k;
  }
  const d = derivaCam(t, t - tCenaIni);
  return {
    pos: [pos[0] + d.dx, pos[1] + d.dy, pos[2]],
    look: [look[0] + d.dLookX, look[1] + d.dLookY, look[2]],
    fov: fovDeLogZoom(logZoom + d.logZoom),
    roll: roll + d.roll,
  };
};

/** Velocidade da camera num quadro (m/s equivalentes): posicao + olhar
 *  (peso 0,7) + zoom em log vezes a distancia. E a metrica do conferidor. */
export const velocidadeCam = (a: CamLabs, b: CamLabs, dt = 1 / FPS): number => {
  const dp = Math.hypot(b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]);
  const dl = Math.hypot(b.look[0] - a.look[0], b.look[1] - a.look[1], b.look[2] - a.look[2]);
  const dz = Math.abs(logZoomDe(b.fov) - logZoomDe(a.fov)) * Math.abs(b.pos[2]);
  return Math.hypot(dp, 0.7 * dl, dz) / dt;
};

export type ParPicos = { picoA: number; picoB: number; vale: number; razao: number; quadroVale: number };
/** Teste LABS: entre dois picos de velocidade, o vale dividido pelo menor
 *  pico tem que ficar entre 10% e 85%. Abaixo de 10% a camera quase para
 *  (congela); acima de 85% anda em velocidade constante (mecanica).
 *  So pares de picos significativos (acima de 2,2x a deriva mediana)
 *  entram: micro-movimento nao e viagem. */
export const conferirContinuidade = (velocidades: number[]): { pares: ParPicos[]; piorBaixa: number; piorAlta: number; quadrosParada: number } => {
  const v = velocidades.map((_, i) => {
    const s = velocidades.slice(Math.max(0, i - 2), i + 3);
    return s.reduce((a, b) => a + b, 0) / s.length;
  });
  const ordenadas = [...v].sort((a, b) => a - b);
  const mediana = ordenadas[Math.floor(ordenadas.length / 2)] ?? 0;
  const limiar = Math.max(0.16, mediana * 1.9);
  const picos: { i: number; v: number }[] = [];
  for (let i = 2; i < v.length - 2; i++) {
    if (v[i] >= limiar && v[i] >= v[i - 1] && v[i] >= v[i + 1] && v[i] >= v[i - 2] && v[i] >= v[i + 2]) {
      if (picos.length && i - picos[picos.length - 1].i < 24) { // ombro da mesma viagem nao e pico novo
        if (v[i] > picos[picos.length - 1].v) picos[picos.length - 1] = { i, v: v[i] };
      } else picos.push({ i, v: v[i] });
    }
  }
  const pares: ParPicos[] = [];
  for (let i = 1; i < picos.length; i++) {
    const a = picos[i - 1], b = picos[i];
    let vale = Infinity, quadroVale = a.i;
    for (let j = a.i; j <= b.i; j++) if (v[j] < vale) { vale = v[j]; quadroVale = j; }
    pares.push({ picoA: a.v, picoB: b.v, vale, razao: vale / Math.min(a.v, b.v), quadroVale });
  }
  let parada = 0, corrida = 0;
  for (const x of v) { corrida = x < 0.015 ? corrida + 1 : 0; parada = Math.max(parada, corrida); }
  return {
    pares,
    piorBaixa: pares.length ? Math.min(...pares.map((p) => p.razao)) : 1,
    piorAlta: pares.length ? Math.max(...pares.map((p) => p.razao)) : 0,
    quadrosParada: parada,
  };
};

// ------------------------------------------- troca de cena cruzando a lente
/** Objeto de frente (viga/caixotes/poste) cruza a lente na troca de cena,
 *  na direcao da viagem da camera, mascarando o corte seco (nunca fusao
 *  fantasma, nunca desfoque). Janela de 10 quadros centrada no limite:
 *  no quadro do corte o objeto cobre o centro do quadro. */
export const QUADROS_LENTE = 10;
export const transicaoLente = (p: MotorProps, f: number): { ativa: boolean; progresso: number; direcao: 1 | -1; cenaNova: number } => {
  for (let i = 1; i < p.limites.length - 1; i++) {
    const limite = Math.round(p.limites[i] * FPS);
    const d = f - (limite - QUADROS_LENTE / 2);
    if (d >= 0 && d < QUADROS_LENTE) {
      return { ativa: true, progresso: d / (QUADROS_LENTE - 1), direcao: i % 2 === 1 ? 1 : -1, cenaNova: i + 1 };
    }
  }
  return { ativa: false, progresso: 0, direcao: 1, cenaNova: 0 };
};

// --------------------------------------- olho, expressao e gesto (LABS)
export const QUADROS_OLHO = 5; // olho sai 4-6 quadros antes da cabeca
/** Olho ja no alvo novo; cabeca comeca 5 quadros depois e assenta em ~6. */
export const olhoECabeca = (lookAnterior: number, lookAtual: number, quadrosDesdeTroca: number) => ({
  olho: lookAtual,
  cabeca: lookAnterior + (lookAtual - lookAnterior) *
    curvaBezier("picoSuave", (quadrosDesdeTroca - QUADROS_OLHO) / 6),
});
/** Bounce de expressao: escala passa 8-14% e assenta com 2-3 balancos.
 *  u = segundos desde a troca / 0,4. Comeca um pouco menor (troca seca),
 *  estoura ~11% e volta a 1. */
export const bounceExpressao = (segundosDesdeTroca: number): number => {
  if (segundosDesdeTroca >= 0.45) return 1;
  const u = Math.min(1, Math.max(0, segundosDesdeTroca) / 0.45);
  return 1 + 0.13 * Math.sin(u * Math.PI * 1.6) * Math.sqrt(1 - u); // pico ~+11%
};
/** Gesto com recuo: prepara recuando ~6 quadros (fator negativo), dispara
 *  rapido ate passar um pouco e assenta em 1. u = quadros desde o inicio
 *  do gesto / 18. Mao segurando objeto NAO usa recuo (objeto na mao). */
export const recuoGesto = (quadrosDesdeInicio: number): number => {
  const q = quadrosDesdeInicio;
  if (q >= 18) return 1;
  if (q < 6) return -0.18 * curvaBezier("freioLongo", q / 6);
  const u = (q - 6) / 12;
  return -0.18 + 1.24 * curvaBezier("pico", u) - 0.06 * curvaBezier("geo", u);
};

// ------------------------------------------ cor do protagonista e contorno
/** Contorno marrom-ameixa, nunca preto puro (LABS). Grosso no lado da
 *  sombra, fino no lado da luz: espessura pela luz no InkPass. */
export const CONTORNO = "#40222e";
export const espessuraContorno = (luz: number): number =>
  1.35 - 0.63 * clamp01(luz); // luz 0 (sombra) = 1,35x ; luz 1 = 0,72x

/** Cor exclusiva do protagonista por historia: nao existe no fundo.
 *  Heroi = verde-azulado da jaqueta; Fred = lenco vermelho (peca que
 *  identifica). Fundos sao as paredes/ceu reais dos cenarios. */
export const COR_PROTAGONISTA: Record<string, string> = {
  heroi: "#0ea5a4",
  fred: "#d93a2b",
};
export const CORES_FUNDO: Record<string, string[]> = {
  cozinha: ["#f3e2b8", "#a8724a", "#d9c9a8"], // armario de madeira: jaqueta verde-azulada do heroi nao existe no fundo
  sala: ["#f0dfc0", "#c94f6d"],
  quarto: ["#e8ddf2", "#5b8def"],
  oficina: ["#bfe3d8", "#af7f4d"],
  vila: ["#45a7e9", "#96dbb0"],
  "cozinha-antiga": ["#f7e8c4", "#b89d73"],
  "cozinha-moderna": ["#e9deb0", "#d9c9a8"],
  cidade: ["#8ec9ee", "#c9ccd4"],
};
const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16),
];
export const distanciaCor = (a: string, b: string): number => {
  const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
};
/** Pior distancia da cor do protagonista ate qualquer fundo da historia. */
export const separacaoProtagonista = (quem: string, cenarios: string[]): number => {
  const cor = COR_PROTAGONISTA[quem];
  if (!cor) return Infinity;
  let pior = Infinity;
  for (const c of cenarios) for (const fundo of CORES_FUNDO[c] ?? [])
    pior = Math.min(pior, distanciaCor(cor, fundo));
  return pior;
};

// ------------------------------------------------ mundo em 3 camadas
/** 3 camadas sempre (LABS): objeto detalhado perto da lente (frente, nas
 *  bordas, sem desfoque), acao no meio, paisagem ao fundo; algo vivo em
 *  toda cena; cor longe embranquece (perspectiva aerea pelo fog). */
export const CAMADAS = {
  frente: "planta/cadeira/balcao/cerca nas bordas (z~-1,2), nitido, parallax",
  meio: "atores e ajudante no plano de acao (z~0-1)",
  fundo: "parede/janela/ceu (z~2,3) com perspectiva aerea",
  vivo: "poeira de luz, passarinho, trem, fogo, cortina e planta balancando",
  fog: { perto: 5.5, longe: 18 },
} as const;
/** Perspectiva aerea: mistura a cor com a cor do ar pela distancia. */
export const perspectivaAerea = (cor: string, distancia: number, corAr = "#f3e2b8"): string => {
  const k = clamp01((distancia - CAMADAS.fog.perto) / (CAMADAS.fog.longe - CAMADAS.fog.perto));
  const [r1, g1, b1] = rgb(cor), [r2, g2, b2] = rgb(corAr);
  const m = (a: number, b: number) => Math.round(a + (b - a) * k).toString(16).padStart(2, "0");
  return `#${m(r1, r2)}${m(g1, g2)}${m(b1, b2)}`;
};
