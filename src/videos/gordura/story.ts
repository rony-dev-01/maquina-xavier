// "A festa da gordura": historinha original dele, 2D chapado em mundo 3D (maquina Xavier).
// Narracao existente (public/narracao.mp3, 19,56 s), tempos medidos pelos silencios reais do audio:
//   S1 noite, festa dos monstrinhos   0,00-4,33  "De noite, os monstrinhos de gordura fizeram festa na minha cozinha!"
//   S2 manha, escorregao no oleo      4,33-8,57  "Oleo espirrando pra todo lado... e eu escorreguei feio!"
//   S3 chama o ajudante de gaveta     8,57-11,89 "Entao chamei um ajudante quietinho, de gaveta."
//   S4 batatinhas, monstrinhos fogem 11,89-15,37 "Batatinhas douradas, sem oleo e sem bagunca!"
//   S5 paz + nome na descricao       15,37-20,36 "A cozinha dormiu em paz. O nome do ajudante esta na descricao."
// Produto so entra na cena 3. Sem marca/preco/link/publi na tela; plaquinha curta no topo por cena.
export const FPS = 30;
export const TOTAL = 673; // 21,61 s de voz pt-BR + 0,8 s de folga no fim
export const D0 = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// tempos das palavras-chave (s), reacoes caem 2 quadros antes
export const T_OLEO = 4.97;    // "Oleo espirrando..."
export const T_ESCORREGA = 7.6; // "escorreguei"
export const T_AJUDANTE = 10.6;  // "ajudante quietinho"
export const T_BATATA = 13.01;  // "Batatinhas douradas"
export const T_PAZ = 16.97;     // "A cozinha dormiu em paz"
export const T_NOME = 19.19;    // "O nome do ajudante..."

export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 149, light: "golden" },
  { id: 2, a: 149, b: 280, light: "day" },
  { id: 3, a: 280, b: 390, light: "day" },
  { id: 4, a: 390, b: 509, light: "day" },
  { id: 5, a: 509, b: TOTAL, light: "day" },
];
export const XFADE: Record<number, number> = { 2: 8, 3: 6, 4: 6, 5: 8 };
export const FLASH_AT = 149; // clarão curto na virada noite -> manhã
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera: nunca parada, todo plano desliza e aproxima devagar ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 46, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
/** espera viva: zoom lento de lente + deriva lateral minima, nada congela por 4+ quadros */
const creep = (pos: V3, look: V3, f: number, f0: number, rate = 0.0022, rest: Partial<Cam> = {}): Shot => {
  const k = Math.exp(-rate * Math.max(0, f - f0)), fov = rest.fov ?? 46;
  const drift = Math.min(0.35, Math.max(0, f - f0) * 0.0025);
  return {
    pos: [pos[0] + drift, pos[1] + drift * 0.25, pos[2]], look, ...rest,
    fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k),
  };
};

const CAMS: Record<number, Key[]> = {
  // S1 noite: abre na frigideira e nos monstrinhos, desliza para o heroi espiando assustado
  1: [
    { f: 0, s: (f) => creep([-0.55, 1.8, -4.3], [-0.3, 1.35, 1.2], f, 0, 0.0026, { fov: 48, roll: 0.02 }) },
    { f: 68, dur: 42, s: (f) => creep([0.3, 1.65, -4.6], [0.45, 1.3, 0.9], f, 68, 0.0022, { fov: 46, roll: -0.02 }) },
  ],
  // S2 manha: plano mais aberto, camera baixa acompanhando a entrada e o escorregao
  2: [
    { f: 149, s: (f) => creep([-0.4, 1.45, -4.9], [-0.2, 1.2, 0.8], f, 149, 0.002, { fov: 50, roll: -0.015 }) },
    { f: 218, dur: 30, s: (f) => creep([0.3, 1.3, -4.4], [0.4, 1.1, 0.7], f, 218, 0.0024, { fov: 47, roll: 0.03 }) },
  ],
  // S3 ajudante: aproxima da bancada onde a airfryer entra, heroi apontando ao lado
  3: [
    { f: 280, s: (f) => creep([-0.1, 1.6, -5.0], [0.1, 1.25, 1.0], f, 280, 0.0022, { fov: 47 }) },
    { f: 332, dur: 36, s: (f) => creep([0.45, 1.55, -4.5], [0.5, 1.3, 1.3], f, 332, 0.0026, { fov: 44, roll: 0.02 }) },
  ],
  // S4 gaveta: detalhe na airfryer, batatinhas pulando, monstrinhos fugindo pelas bordas
  4: [
    { f: 390, s: (f) => creep([0.8, 1.5, -3.8], [0.85, 1.3, 1.3], f, 390, 0.0028, { fov: 43, roll: -0.02 }) },
    { f: 450, dur: 34, s: (f) => creep([0.05, 1.6, -4.6], [0.2, 1.25, 0.9], f, 450, 0.002, { fov: 47 }) },
  ],
  // S5 paz: abre devagar, heroi comemora e aponta para baixo no final
  5: [
    { f: 509, s: (f) => creep([-0.15, 1.55, -4.8], [0.1, 1.25, 0.9], f, 509, 0.0018, { fov: 48 }) },
    { f: 582, dur: 44, s: (f) => creep([0.25, 1.5, -4.3], [0.3, 1.2, 0.8], f, 582, 0.0022, { fov: 45, roll: 0.015 }) },
  ],
};
const KICKS = [T_ESCORREGA + 0.55, T_BATATA + 0.35];
export const kickAt = (t: number) => {
  for (const k of KICKS) {
    const n = Math.round((t - k) * FPS);
    if (n >= 0 && n < 7) return (n % 2 ? -1 : 1) * (1 - n / 7);
  }
  return 0;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f / FPS);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a * 2.5;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.006 };
};

// SEM desfoque: feedback dele (imagem sempre borrada). cInf 0 = cena nitida inteira.
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
