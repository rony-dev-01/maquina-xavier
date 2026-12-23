// Linha do tempo e camera: blocos pelos limites reais da narracao (5 ou 8),
// plano novo a cada 2,5-3,5s por viagem de camera, nunca parada, sem desfoque.
import { FPS, MotorProps, V3, clamp01, papelAt, tempoPalavra, tempoPalavraCena } from "./tipos";

export type Light = "day" | "golden";
export const cenaAt = (p: MotorProps, t: number) => {
  const n = p.config.cenas.length;
  for (let i = 0; i < n; i++) if (t >= p.limites[i] && t < p.limites[i + 1]) return i + 1;
  return n;
};
export const lightAt = (p: MotorProps, cena: number): Light =>
  p.config.cenas.length === 12 ? "day"
  : p.config.cenas.length === 8 ? (cena <= 5 ? "golden" : "day")
  : cena === 1 && p.config.cenario !== "cozinha" ? "golden" : "day";
/** Tempo do dia coerente com a narracao (regra 22/12/2026): molde de 1 minuto
 *  comeca de noite (fritura/festa, lua na janela, luz quente), clareia aos
 *  poucos no ajudante/prova e amanhece de verdade ate "a cozinha dormiu em
 *  paz". Retorna 0=noite .. 1=manha. Molde curto fica de dia (1). */
export const amanhecerAt = (p: MotorProps, t: number): number => {
  if (p.config.cenas.length !== 8) return 1; // molde inventor: dia em todas as epocas
  const dormiu = tempoPalavra(p, "dormiu", (p.limites[7] ?? 54) + 3.2);
  const pontos: [number, number][] = [
    [0, 0], [p.limites[4] ?? 27, 0], [p.limites[5] ?? 36, 0.3],
    [p.limites[6] ?? 47, 0.55], [p.limites[7] ?? 54, 0.8], [dormiu, 1],
  ];
  for (let i = 1; i < pontos.length; i++) {
    if (t <= pontos[i][0]) {
      const [t0, k0] = pontos[i - 1], [t1, k1] = pontos[i];
      const u = clamp01((t - t0) / Math.max(0.01, t1 - t0));
      return k0 + (k1 - k0) * (u * u * (3 - 2 * u));
    }
  }
  return 1;
};
export const layersAt = (p: MotorProps, f: number): { id: number; alpha: number }[] => {
  // CORTE SECO (23/12/2026, skill visual): fusao de 7 quadros deixava
  // FANTASMA da cena anterior sobre a nova (visto no video dele).
  // Troca de cenario = corte seco; flash branco curto so depois do gancho
  // e em salto de epoca (Motor.tsx). Nunca duas cenas ao mesmo tempo.
  return [{ id: cenaAt(p, f / FPS), alpha: 1 }];
};
/** flash branco 0..1 nos 3 primeiros quadros apos o gancho/salto de epoca */
export const flashAt = (p: MotorProps, f: number): number => {
  for (let i = 2; i <= p.config.cenas.length; i++) {
    const saltoEpoca = p.config.cenas[i - 1]?.epoca !== p.config.cenas[i - 2]?.epoca;
    if (i !== 2 && !saltoEpoca) continue;
    const d = f - Math.round(p.limites[i - 1] * FPS);
    if (d >= 0 && d < 3) return 0.55 * (1 - d / 3);
  }
  return 0;
};

export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3,
  look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const creep = (pos: V3, look: V3, f: number, f0: number, rate = 0.0022, rest: Partial<Cam> = {}): Cam => {
  const k = Math.max(0.92, Math.exp(-rate * Math.max(0, f - f0))), fov = rest.fov ?? 46; // lente aproxima no maximo ~8%, nunca corta
  const drift = Math.min(0.18, Math.max(0, f - f0) * 0.0025);
  return {
    pos: [pos[0] + drift, pos[1] + drift * 0.25, pos[2]], look, roll: rest.roll ?? 0,
    fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k),
  };
};

/** planos por papel (palco: fundo z~2, heroi z~0, causa a esquerda, ajudante a direita) */
const PLANOS: Record<string, Shot[]> = {
  gancho: [{ pos: [-0.95, 1.6, -3.5], look: [-0.95, 1.2, 1.2], fov: 46, roll: 0.02 },
           { pos: [-0.45, 1.55, -4.2], look: [-0.7, 1.2, 1.1], fov: 47 }],
  causa: [{ pos: [-0.5, 1.75, -4.2], look: [-0.35, 1.3, 1.1], fov: 48, roll: 0.02 },
          { pos: [0.25, 1.6, -4.6], look: [0.35, 1.25, 0.9], fov: 46, roll: -0.02 },
          { pos: [-0.9, 1.45, -3.7], look: [-1.1, 1.2, 1.4], fov: 45 }],
  zombaria: [{ pos: [-0.35, 1.45, -4.9], look: [-0.15, 1.15, 0.8], fov: 50, roll: -0.015 },
             { pos: [0.3, 1.3, -4.4], look: [0.35, 1.05, 0.7], fov: 47, roll: 0.03 },
             { pos: [-0.2, 1.7, -4.0], look: [-0.5, 1.45, 1.3], fov: 45 }],
  problema: [{ pos: [-0.35, 1.45, -4.9], look: [-0.15, 1.15, 0.8], fov: 50, roll: -0.015 },
             { pos: [0.3, 1.3, -4.4], look: [0.35, 1.05, 0.7], fov: 47, roll: 0.03 }],
  falha: [{ pos: [-0.1, 1.0, -3.3], look: [-0.12, 0.62, 0.55], fov: 46, roll: 0.02 },
          { pos: [-0.35, 1.25, -3.9], look: [-0.1, 0.8, 0.6], fov: 47 },
          { pos: [0.35, 1.3, -4.0], look: [0.25, 0.9, 0.6], fov: 46, roll: -0.03 }],
  ajudante: [{ pos: [-0.1, 1.6, -5.0], look: [0.1, 1.25, 1.0], fov: 47 },
             { pos: [0.75, 1.55, -3.8], look: [0.85, 1.3, 1.5], fov: 44, roll: 0.02 },
             { pos: [0.15, 1.65, -4.7], look: [0.3, 1.3, 1.1], fov: 46 }],
  prova: [{ pos: [0.2, 1.5, -4.4], look: [0.25, 1.25, 1.2], fov: 46, roll: -0.02 },
          { pos: [-0.75, 1.6, -4.0], look: [-1.2, 1.3, 1.5], fov: 45 },
          { pos: [0.2, 1.75, -4.2], look: [0.4, 1.8, 1.9], fov: 46, roll: 0.015 }], // acompanha a fuga ate a janela
  resolve: [{ pos: [0.55, 1.5, -4.1], look: [0.6, 1.25, 1.2], fov: 44, roll: -0.02 },
            { pos: [0.0, 1.6, -4.7], look: [0.15, 1.2, 0.9], fov: 47 }],
  virada: [{ pos: [-0.3, 1.6, -4.9], look: [-0.1, 1.3, 1.0], fov: 48 },
           { pos: [0.15, 1.8, -4.0], look: [0.55, 1.85, 1.9], fov: 45, roll: 0.015 }], // close do tchau na janela
  fecho: [{ pos: [-0.15, 1.55, -4.8], look: [0.1, 1.25, 0.9], fov: 48 },
          { pos: [0.05, 1.5, -4.15], look: [0.0, 1.2, 0.8], fov: 45, roll: 0.015 }],

  // molde inventor (12 cenas) REFEITO 23/12/2026 pelas skills novas:
  // camera PERTO (personagem grande, pouco chao/parede vazios), angulo e
  // altura diferentes por cena, fov 54 para nada cortar nas bordas.
  // Erro corrigido: camera longe e quase parada = cena vazia e sem vida.
  "oficina-gancho": [{ pos: [-0.35, 1.72, -4.55], look: [-0.1, 1.42, 1.0], fov: 54, roll: 0.02 }, { pos: [0.3, 1.6, -4.3], look: [0.05, 1.38, 1.0], fov: 54, roll: -0.015 }],
  "erro-promessa": [{ pos: [0.35, 1.68, -4.5], look: [0.05, 1.4, 1.0], fov: 54, roll: -0.02 }, { pos: [-0.3, 1.58, -4.25], look: [-0.05, 1.36, 1.0], fov: 54 }],
  vila: [{ pos: [-0.4, 2.2, -4.9], look: [0, 1.05, 1.1], fov: 54, roll: 0.015 }, { pos: [0.35, 1.85, -4.45], look: [0, 1.12, 1.1], fov: 54, roll: -0.02 }],
  "avo-frita": [{ pos: [-0.35, 1.7, -4.5], look: [-0.05, 1.4, 1.0], fov: 54 }, { pos: [0.3, 1.55, -4.25], look: [0.05, 1.34, 1.0], fov: 54, roll: 0.02 }],
  "avo-limpa": [{ pos: [0.35, 1.66, -4.5], look: [0, 1.38, 1.0], fov: 54, roll: -0.015 }, { pos: [-0.3, 1.52, -4.2], look: [-0.08, 1.3, 1.0], fov: 54 }],
  ideia: [{ pos: [-0.3, 1.74, -4.55], look: [-0.05, 1.46, 1.0], fov: 54, roll: 0.02 }, { pos: [0.32, 1.62, -4.3], look: [0.02, 1.42, 1.0], fov: 54 }],
  prototipo: [{ pos: [0.35, 1.7, -4.5], look: [0.05, 1.42, 1.0], fov: 54, roll: -0.02 }, { pos: [-0.32, 1.58, -4.25], look: [-0.02, 1.38, 1.0], fov: 54 }],
  vitrine: [{ pos: [-0.38, 1.68, -4.65], look: [0, 1.4, 1.05], fov: 54 }, { pos: [0.3, 1.56, -4.35], look: [0.05, 1.36, 1.05], fov: 54, roll: 0.018 }],
  erro1: [{ pos: [0.32, 1.68, -4.5], look: [0.02, 1.4, 1.0], fov: 54, roll: 0.02 }, { pos: [-0.3, 1.56, -4.25], look: [-0.05, 1.35, 1.0], fov: 54 }],
  erro2: [{ pos: [-0.32, 1.66, -4.5], look: [-0.02, 1.38, 1.0], fov: 54, roll: -0.018 }, { pos: [0.3, 1.54, -4.22], look: [0.04, 1.33, 1.0], fov: 54 }],
  erro3: [{ pos: [0.3, 1.7, -4.5], look: [0.02, 1.42, 1.0], fov: 54 }, { pos: [-0.3, 1.58, -4.28], look: [-0.04, 1.37, 1.0], fov: 54, roll: -0.02 }],
  familia: [{ pos: [-0.3, 1.72, -4.6], look: [0, 1.42, 1.0], fov: 54, roll: 0.015 }, { pos: [0.28, 1.6, -4.35], look: [0.02, 1.38, 1.0], fov: 54 }],
  paz: [{ pos: [-0.15, 1.55, -4.8], look: [0.1, 1.25, 0.9], fov: 48 },
        { pos: [0.25, 1.5, -4.3], look: [0.3, 1.2, 0.8], fov: 45, roll: 0.015 }],
};

/** Marcos de camera do molde de 1 minuto: cada plano comeca numa PALAVRA da
 *  narracao e enquadra o que ela esta falando (frigideira, escorregao, pano,
 *  gaveta, teste, fuga/janela, tchau, descricao). Nada de plano por relogio
 *  do bloco, que era o que desencontrava fala e tela. */
const marcosCamera = (p: MotorProps): { t: number; shot: Shot }[] => {
  const W = (palavra: string, fb: number, oc = 1) => tempoPalavra(p, palavra, fb, oc);
  return ([
    { t: 0, shot: { pos: [-0.95, 1.6, -3.5], look: [-0.95, 1.2, 1.2], fov: 46, roll: 0.02 } }, // ele fritando
    { t: W("espirrou", 4.4), shot: { pos: [-0.35, 1.65, -4.1], look: [-0.55, 1.25, 1.1], fov: 47 } }, // oleo espirra, ele recua
    { t: W("nasceram", 7.4), shot: { pos: [0.25, 1.6, -4.6], look: [0.3, 1.25, 0.95], fov: 46, roll: -0.02 } }, // festa
    { t: W("riam", 11.9), shot: { pos: [-0.2, 1.45, -4.7], look: [0.05, 1.1, 0.8], fov: 48 } }, // zombaria
    { t: W("escorregava", 13.6), shot: { pos: [0.35, 1.3, -4.2], look: [0.45, 0.95, 0.6], fov: 46, roll: 0.03 } }, // escorregao
    { t: W("apontou", 17.1), shot: { pos: [0.55, 1.55, -4.0], look: [0.85, 1.35, 1.0], fov: 45 } }, // quem apontou
    { t: W("pano", 19.5), shot: { pos: [-0.05, 1.18, -3.7], look: [-0.1, 0.55, 0.45], fov: 46 } }, // pano na mao, perto
    { t: W("dobrou", 24.3), shot: { pos: [0.15, 1.15, -3.8], look: [0.1, 0.7, 0.55], fov: 47, roll: -0.02 } }, // poca dobra
    { t: W("escorreguei", 25.7), shot: { pos: [0.15, 1.35, -4.5], look: [0.05, 1.0, 0.7], fov: 47 } }, // escorrega de novo
    { t: W("chamei", 27.8), shot: { pos: [0.1, 1.55, -4.7], look: [0.25, 1.25, 1.0], fov: 47 } }, // ajudante entra
    { t: W("gaveta", 30.2), shot: { pos: [0.05, 1.5, -4.7], look: [0.15, 1.3, 1.5], fov: 46, roll: 0.02 } }, // gaveta abre
    { t: W("teste", 36.9), shot: { pos: [-0.55, 1.7, -4.5], look: [-0.75, 1.55, 1.5], fov: 47 } }, // quadro do teste + frigideira
    { t: W("ajudante", 40.0, 2), shot: { pos: [0.0, 1.5, -4.7], look: [0.1, 1.3, 1.4], fov: 46 } }, // batatinhas no ajudante
    { t: W("fugiram", 45.6), shot: { pos: [0.1, 1.75, -4.6], look: [0.3, 1.8, 1.9], fov: 46, roll: 0.015 } }, // fuga p/ janela
    { t: W("limpa", 48.0), shot: { pos: [-0.15, 1.6, -4.8], look: [0.1, 1.3, 1.0], fov: 48 } }, // cozinha limpa
    { t: W("acenou", 51.1), shot: { pos: [0.1, 1.8, -4.6], look: [0.35, 1.75, 1.9], fov: 46, roll: 0.015 } }, // tchau no peitoril
    { t: W("próxima", 54.6), shot: { pos: [-0.1, 1.55, -4.6], look: [0.05, 1.25, 0.9], fov: 47 } }, // fecho
    { t: W("nome", 58.8), shot: { pos: [0.0, 1.45, -4.0], look: [-0.15, 1.1, 0.7], fov: 45 } }, // aponta p/ descricao
  ] as { t: number; shot: Shot }[]).sort((a2, b2) => a2.t - b2.t);
};

/** Foco nomeado -> x no palco (plano de acao unico, z~0). */
const FOCO_X: Record<string, number> = {
  heroi: -0.35, fred: -0.4, mulher: -0.5, avo: -0.1, familia: 0,
  airfryer: 0.85, gaveta: 0.85, botao: 0.85, frigideira: -1.05, vassoura: -0.4,
  pano: -0.1, cesto: 0.55, janela: 0.7, sofa: -0.2, bancada: 0.3, prototipo: 0.45,
  vitrine: 0.55, fogueira: 0.1, fogao: 0.55, placa: -1.02, monstrinhos: 0.3,
};
const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Plano (aberto/medio/close/detalhe) a partir do plano-base da cena:
 *  lente suave, aproximacao lenta, foco desloca o olhar sem cortar o
 *  personagem/objeto principal (look e pos travados nas bordas seguras). */
const FOCO_Y: Record<string, number> = {
  heroi: 1.35, fred: 1.4, mulher: 1.35, avo: 1.3, familia: 1.3, airfryer: 1.15,
  gaveta: 1.05, botao: 1.2, frigideira: 1.1, pano: 0.75, cesto: 1.05, janela: 1.9,
  bancada: 1.05, prototipo: 1.25, vitrine: 1.3, fogueira: 0.85, fogao: 1.2, placa: 2.2,
};
const shotPlano = (base: Shot, plano: string, foco?: string): Shot => {
  // DISSECACAO v8 trem-bala (23/12/2026): a referencia alterna aberto de
  // verdade (objeto/cenario grande, boneco pequeno) com close no rosto e
  // detalhe no objeto — escala entre planos de ~2,3x. O nosso "zoom" antigo
  // era 0,84-1,0 do mesmo enquadramento: 36 planos com a mesma cara.
  const perto = (base.fov ?? 48) >= 54;
  const zoom = perto
    ? (plano === "detalhe" ? 0.72 : plano === "close" ? 0.80 : plano === "medio" ? 0.94 : 1.14) // aberto NAO afasta 1.42: faixa bege vazia no topo (23/12)
    : (plano === "detalhe" ? 0.8 : plano === "close" ? 0.87 : plano === "medio" ? 0.93 : 1);
  const fx = foco !== undefined && FOCO_X[foco] !== undefined ? FOCO_X[foco] : base.look[0];
  const fy = foco !== undefined && FOCO_Y[foco] !== undefined ? FOCO_Y[foco] : base.look[1];
  const k = perto
    ? (plano === "aberto" ? 0.25 : plano === "medio" ? 0.48 : 0.55)
    : (plano === "aberto" ? (foco ? 0.35 : 0) : plano === "medio" ? 0.55 : plano === "close" ? 0.6 : 0.5);
  const ky = perto ? (plano === "aberto" ? 0.15 : plano === "medio" ? 0.4 : 0.75) : 0;
  return {
    pos: [clampN(base.pos[0] + (fx - base.look[0]) * k * 0.7, -0.95, 0.95),
          base.pos[1] + (fy - base.look[1]) * ky - (perto ? 0.05 : 0), base.pos[2] * zoom],
    look: [clampN(base.look[0] + (fx - base.look[0]) * k, -0.75, 0.75),
           base.look[1] + (fy - base.look[1]) * ky, base.look[2]],
    fov: Math.max(44, base.fov ?? 48), roll: base.roll ?? 0,
  };
};
/** Planos da cena presos a palavras: os declarados no JSON, ou automaticos
 *  a cada ~2,8s ancorados no inicio de uma palavra real da legenda
 *  (ritmo 2-4s das referencias, nunca plano por relogio solto). */
const planosCena = (p: MotorProps, cena: number): { t: number; shot: Shot }[] => {
  const lista = PLANOS[papelAt(p, cena)];
  const base = (lista && lista.length ? lista[0] : PLANOS.paz[0]);
  const declarados = p.config.cenas[cena - 1]?.planos;
  if (declarados && declarados.length)
    return declarados.map((pl) => ({ t: tempoPalavraCena(p, cena, pl.em), shot: shotPlano(base, pl.plano, pl.foco) }))
      .sort((a2, b2) => a2.t - b2.t);
  const ini = p.limites[cena - 1] ?? 0, fim = p.limites[cena] ?? ini + 3;
  const palavras = (p.legendas ?? []).flatMap((b) => b.palavras)
    .filter((w) => w.inicio >= ini && w.inicio < fim);
  const tipos = ["aberto", "medio", "close", "medio"];
  const out: { t: number; shot: Shot }[] = [{ t: ini, shot: shotPlano(base, "aberto") }];
  let ultimo = ini, i = 1;
  for (const w of palavras) {
    if (w.inicio - ultimo >= 2.4 && fim - w.inicio >= 1.1) {
      out.push({ t: w.inicio, shot: shotPlano(base, tipos[i++ % tipos.length]) });
      ultimo = w.inicio;
    }
  }
  return out;
};
const camPlanos = (p: MotorProps, cena: number, t: number, f: number): Cam => {
  const planos = planosCena(p, cena);
  let idx = 0;
  planos.forEach((pl, i) => { if (t >= pl.t - 0.12) idx = i; });
  const atual = planos[idx];
  // aproximacao lenta de lente (~4% por plano) + deslize lateral curto
  const taxa = p.config.cenas.length === 12 ? 0.0018 : 0.0005; // avanco lento sempre, nunca parada
  let c = creep(atual.shot.pos, atual.shot.look, f, (atual.t - 0.12) * FPS, taxa, atual.shot);
  if (idx > 0) {
    const prev = planos[idx - 1];
    const cPrev = creep(prev.shot.pos, prev.shot.look, f, (prev.t - 0.12) * FPS, taxa, prev.shot);
    c = mix(cPrev, c, glide((t - (atual.t - 0.12)) / 0.32)); // corte seco curto no inicio da palavra
  }
  return c;
};

export const camAt = (p: MotorProps, cenaBruta: number, f: number): Cam => {
  const cena = Math.min(Math.max(1, cenaBruta), p.config.cenas.length);
  const t = f / FPS, a = p.limites[cena - 1] ?? 0, b = p.limites[cena] ?? a + 1;
  let c: Cam;
  if (p.config.cenas.length === 8 && p.config.ajudante === "airfryer" && !(p.config.cenas[cena - 1]?.planos?.length)) {
    const marcos = marcosCamera(p);
    let idx = 0;
    marcos.forEach((m, i) => { if (t >= m.t - 0.35) idx = i; }); // comeca a viajar um pouco antes da palavra
    const atual = marcos[idx], ini = atual.t - 0.35;
    c = creep(atual.shot.pos, atual.shot.look, f, ini * FPS, 0.0022, atual.shot);
    if (idx > 0) {
      const prev = marcos[idx - 1];
      const cPrev = creep(prev.shot.pos, prev.shot.look, f, (prev.t - 0.35) * FPS, 0.0022, prev.shot);
      c = mix(cPrev, c, glide((t - ini) / 0.7));
    }
  } else {
    c = camPlanos(p, cena, t, f);
  }
  if (p.config.cenas.length === 8) for (const k of [tempoPalavra(p, "escorregava", p.palavras.problema + 1.7) + 0.35, tempoPalavra(p, "escorreguei", (p.palavras.falha ?? -9) + 6.4) + 0.35, tempoPalavra(p, "teste", p.palavras.resolve + 0.3)]) {
    const n = Math.round((t - k) * FPS);
    if (n >= 0 && n < 7) {
      const amp = (n % 2 ? -1 : 1) * (1 - n / 7) * 0.012;
      return { ...c, look: [c.look[0] + amp, c.look[1] + amp * 0.6, c.look[2]], roll: c.roll + amp * 0.5 };
    }
  }
  return c;
};
