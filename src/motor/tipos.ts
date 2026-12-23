// Motor generico de historinhas: o JSON do produto escolhe pecas do cardapio,
// o motor monta as 5 cenas. Peca fora do cardapio nao existe: precisa modelar antes.
export const FPS = 30;
export type Cenario = "cozinha" | "sala" | "quarto" | "oficina" | "vila" | "cozinha-antiga" | "cozinha-moderna" | "cidade";
export type Vilao = "gordura" | "poeira" | "calor" | "bagunca";
export type Ajudante = "airfryer" | "aspirador" | "ventilador" | "luminaria" | "caixa-organizadora";
export type Causa = "frigideira" | "vassoura" | "cobertor" | "escuro" | "roupa";
export type Problema = "escorregar" | "espirrar" | "suar" | "tropecar" | "assustar";

export const CENARIOS: Cenario[] = ["cozinha", "sala", "quarto", "oficina", "vila", "cozinha-antiga", "cozinha-moderna", "cidade"];
export const VILOES: Vilao[] = ["gordura", "poeira", "calor", "bagunca"];
export const AJUDANTES: Ajudante[] = ["airfryer", "aspirador", "ventilador", "luminaria", "caixa-organizadora"];
export const CAUSAS: Causa[] = ["frigideira", "vassoura", "cobertor", "escuro", "roupa"];
export const PROBLEMAS: Problema[] = ["escorregar", "espirrar", "suar", "tropecar", "assustar"];

/** Metodo Claude (22/12/2026): acao presa a PALAVRA da narracao da cena.
 *  em = palavra (repetida: "girei#2"); toda mudanca tem uma mao que causa;
 *  uma coisa por mao; >=700ms entre acoes de mao (validador rigido). */
export type AcaoJson = {
  tipo: "andar" | "pegar" | "soltar" | "despejar" | "mexer" | "humor";
  quem: string; em: string;
  obj?: string; alvo?: string; onde?: string; para?: number;
  humor?: "neutro" | "feliz" | "susto" | "pensando";
  som?: string; efeito?: { obj: string; estado: string };
};
/** Plano dentro da cena, cortando no inicio da palavra (ritmo 2-4s). */
export type PlanoJson = { em: string; plano: "aberto" | "medio" | "close" | "detalhe"; foco?: string };
export type CenaJson = {
  papel: string; narracao: string; cenario?: string; acao?: string;
  epoca?: string; camera?: string; humor?: string;
  acoes?: AcaoJson[]; planos?: PlanoJson[];
};
export type HistoriaConfig = {
  titulo: string;
  cenario: Cenario;
  vilao: Vilao;
  ajudante: Ajudante;
  causa: Causa;
  problema: Problema;
  produto: { nome: string; link: string; aviso?: string };
  cenas: CenaJson[];
  hashtags?: string[];
};

/** props geradas pelo motor/preparar.py a partir da narracao real */
export type MotorProps = {
  config: HistoriaConfig;
  slug: string;
  audio: string; // arquivo em public/
  totalFrames: number;
  limites: number[]; // inicio de cada cena em segundos (ultimo = fim da voz)
  palavras: Record<string, number>; // tempos-chave: problema, falha, ajudante, resolve, paz, nome
  legendas?: LegendaBloco[]; // palavra por palavra, terco inferior
  energia?: number[]; // energia real da voz por quadro (30fps), 0..1
};

/** Energia da voz no tempo t (0 silencio .. 1 pico). Manda na boca, na
 *  cabeca e no gesto: rosto e corpo reagem ao audio de verdade, nao a um
 *  relogio. Sem energia nas props, estima pela legenda (fala=0,7). */
export const energiaAt = (p: MotorProps, t: number): number => {
  const e = p.energia;
  if (e && e.length) {
    const x = Math.max(0, t * FPS), i = Math.floor(x), k = x - i;
    const a = e[Math.min(i, e.length - 1)] ?? 0, b = e[Math.min(i + 1, e.length - 1)] ?? a;
    return Math.max(0, Math.min(1, a + (b - a) * k));
  }
  const falando = (p.legendas ?? []).some((bl) => t >= bl.inicio && t <= bl.fim);
  return falando ? 0.55 + 0.3 * Math.abs(Math.sin(t * 11)) : 0;
};

export type LegendaBloco = {
  inicio: number; fim: number;
  palavras: { texto: string; inicio: number; fim: number; destaque: boolean }[];
};

/** papel do bloco: molde curto 5 (causa..paz) ou 1 minuto molde A (gancho..fecho) */
export const papelAt = (p: MotorProps, cena: number) => p.config.cenas[cena - 1]?.papel ?? "paz";
/** fase visual compartilhada entre os moldes */
export const faseAt = (p: MotorProps, cena: number): string => {
  const papel = papelAt(p, cena);
  if (papel === "gancho" || papel === "causa") return "causa";
  if (papel === "zombaria" || papel === "problema") return "problema";
  if (papel === "resolve" || papel === "prova") return "prova";
  if (papel === "paz" || papel === "fecho") return "fecho";
  return papel; // falha, ajudante, virada
};

export const VILAO_CORES: Record<Vilao, { corpo: string; escuro: string; orelha: string }> = {
  gordura: { corpo: "#e8b93c", escuro: "#c9971f", orelha: "#f5d76e" },
  poeira: { corpo: "#a9adbf", escuro: "#7d8199", orelha: "#f5b4c1" },
  calor: { corpo: "#e86a3c", escuro: "#c24e24", orelha: "#ffb84d" },
  bagunca: { corpo: "#9a6edc", escuro: "#7448b8", orelha: "#c8a8f5" },
};

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export type V3 = [number, number, number];

/** Tempo real de uma palavra da narracao (legenda palavra por palavra).
 *  `ocorrencia` e 1-based. Sem legenda/palavra, devolve o fallback.
 *  Regra da casa: a acao visual comeca nesta palavra (reacao 0-3 quadros antes),
 *  nunca num tempo chutado do bloco. */
const limpaPalavra = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
export const tempoPalavra = (p: MotorProps, palavra: string, fallback: number, ocorrencia = 1): number => {
  const alvo = limpaPalavra(palavra);
  let vistas = 0;
  for (const bloco of p.legendas ?? []) for (const item of bloco.palavras) {
    if (limpaPalavra(item.texto) === alvo && ++vistas === ocorrencia) return item.inicio;
  }
  return fallback;
};

/** humor do JSON -> expressao do desenho (ligado a fala, nao generico) */
export const HUMOR_EXPR: Record<string, string> = {
  neutro: "neutral", feliz: "laugh", susto: "shock", pensando: "stern",
};
/** Tempo da palavra DENTRO de uma cena (1-based), "palavra#2" = 2a ocorrencia
 *  na cena. Sem legenda, estima pela posicao da palavra no texto da cena. */
export const tempoPalavraCena = (p: MotorProps, cena: number, em: string): number => {
  const [palavra, ocStr] = em.split("#");
  const oc = Math.max(1, parseInt(ocStr ?? "1", 10) || 1);
  const ini = p.limites[cena - 1] ?? 0, fim = p.limites[cena] ?? ini + 1;
  const alvo = limpaPalavra(palavra);
  let vistas = 0;
  for (const bloco of p.legendas ?? []) for (const item of bloco.palavras) {
    if (item.inicio >= ini - 0.01 && item.inicio < fim && limpaPalavra(item.texto) === alvo && ++vistas === oc)
      return item.inicio;
  }
  const palavras = (p.config.cenas[cena - 1]?.narracao ?? "").split(/\s+/);
  let v2 = 0;
  for (let i = 0; i < palavras.length; i++)
    if (limpaPalavra(palavras[i]) === alvo && ++v2 === oc)
      return ini + (fim - ini) * (i / Math.max(1, palavras.length));
  return ini;
};
/** Humor ativo de um personagem no tempo t (ultima acao humor dele, ou o
 *  humor declarado na cena). Null = expressao especifica da encenacao. */
export const humorAt = (p: MotorProps, cena: number, quem: string, t: number): string | null => {
  let ativo: string | null = null;
  for (const a of p.config.cenas[cena - 1]?.acoes ?? [])
    if (a.tipo === "humor" && a.quem === quem && a.humor && t >= tempoPalavraCena(p, cena, a.em) - 2 / FPS)
      ativo = HUMOR_EXPR[a.humor] ?? null;
  return ativo;
};
