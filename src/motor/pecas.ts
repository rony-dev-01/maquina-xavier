// Pecas vivas do cardapio (pedido dele 23/12/2026, o que o Google
// Modo IA nao entregou): trem correndo, passaro voando, linhas de velocidade
// e catalogo amplo de poses/objetos. Tudo modelado em codigo, sem marca,
// reutilizavel em qualquer historia. Peca nova entra aqui + CARDAPIO.md.
import * as THREE from "three";
import { toon } from "../videos/dumont3d/chars";

/** Poses que o rig sabe fazer (mode/expr/gesto em personagem3d.ts). */
export const CATALOGO_POSES = [
  "stand", "stroll", "march", "sit", "fall", // modos de corpo
  "grin", "laugh", "shock", "neutral", "nervous", "stern", "dazed", "relief", "smile_closed", // expressoes
  "wave", "point", "hold", "scrub", "gripL", "gripR", // gestos/maos no objeto
  "blink", "headTilt", "look", "tilt", "fala", // rosto vivo reagindo ao audio
] as const;

/** Objetos do mundo real ja modelados ou registrados para modelar uma vez.
 *  Os marcados no CARDAPIO como prontos ja tem desenho no motor; os demais
 *  entram pelo passo "como adicionar" do CARDAPIO antes de usar no JSON. */
export const CATALOGO_OBJETOS: Record<string, string[]> = {
  cozinha: ["frigideira", "panela", "tampa-escudo", "pano", "garrafa-oleo", "fogao", "geladeira", "bancada", "pia", "airfryer", "cesto", "batata", "colher-pau", "leque", "mesa", "cadeira", "luminaria", "janela", "prateleira-potes", "relogio-parede"],
  sala: ["sofa", "almofada", "estante-livros", "quadro", "tapete", "mesinha", "planta", "aspirador", "vassoura", "caixa-organizadora", "ventilador", "luminaria-chao"],
  quarto: ["cama", "travesseiro", "cobertor", "guarda-roupa", "criado-mudo", "abajur"],
  oficina: ["bancada-trabalho", "martelo", "quadro-desenho", "lapis", "caixas", "prototipo", "placa", "contador-erros", "selo-ano"],
  rua: ["carro", "trem", "passaro", "vitrine", "toldo", "poste", "arvore", "predio", "faixa-pedestre", "cerca", "casa", "fogueira", "lenha", "pedras"],
  efeitos: ["linhas-velocidade", "impacto", "respingo", "vapor", "poeira", "faisca", "brilho", "lagrima-rir", "fumaca", "confete", "coracao"],
};

const mesh = (geo: THREE.BufferGeometry, cor: string, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, toon(cor));
  m.position.set(x, y, z); m.castShadow = true; return m;
};

/** Trem correndo: locomotiva + 2 vagoes, rodas girando na velocidade,
 *  fumaca subindo. Anda no fundo (z~1.9), atras dos atores. */
export function criarTrem(): THREE.Group {
  const g = new THREE.Group(); g.name = "trem";
  const vagao = (x: number, cor: string, loco = false) => {
    const v = new THREE.Group(); v.position.x = x;
    v.add(mesh(new THREE.BoxGeometry(1.15, 0.52, 0.42), cor, 0, 0.52, 0));
    v.add(mesh(new THREE.BoxGeometry(1.2, 0.09, 0.48), "#3a3f4a", 0, 0.82, 0)); // teto
    for (let i = 0; i < 3; i++) // janelas claras
      v.add(mesh(new THREE.BoxGeometry(0.24, 0.26, 0.02), "#cdeffb", -0.36 + i * 0.36, 0.58, -0.22));
    if (loco) {
      v.add(mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.34, 14), "#3a3f4a", 0.42, 0.95, 0)); // chamine
      v.add(mesh(new THREE.SphereGeometry(0.09, 14, 10), "#ffd23c", 0.6, 0.55, 0)); // farol
    }
    for (const wx of [-0.38, 0.38]) {
      const roda = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 20).rotateX(Math.PI / 2), "#241726", wx, 0.17, -0.16);
      roda.name = "rodaTrem"; v.add(roda);
      const cubo = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 12).rotateX(Math.PI / 2), "#e8e8f0", wx, 0.17, -0.16);
      cubo.name = "rodaTrem"; v.add(cubo);
    }
    g.add(v); return v;
  };
  vagao(0, "#d94f3d", true); vagao(-1.3, "#0ea5a4"); vagao(-2.6, "#f7c948");
  for (let i = 0; i < 6; i++) { // fumaca da chamine
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55 }));
    s.name = "fumacaTrem"; s.position.set(0.42, 1.2, 0); g.add(s);
  }
  // trilhos
  g.add(mesh(new THREE.BoxGeometry(9, 0.04, 0.06), "#8a8f9a", -1.3, 0.03, -0.16));
  g.add(mesh(new THREE.BoxGeometry(9, 0.04, 0.06), "#8a8f9a", -1.3, 0.03, 0.16));
  return g;
}
export function atualizarTrem(g: THREE.Group, t: number) {
  const u = ((t * 0.11) % 1 + 1) % 1; // atravessa a tela em ~9s, sempre correndo
  g.position.x = -5.2 + u * 10.4;
  g.position.y = Math.abs(Math.sin(t * 16)) * 0.012; // tremidinha do trilho
  g.traverse((o) => { if (o.name === "rodaTrem") o.rotation.z = -g.position.x / 0.17; });
  let i = 0;
  g.traverse((o) => {
    if (o.name !== "fumacaTrem") return;
    const k = ((t * 0.7 + i++ / 6) % 1 + 1) % 1;
    o.position.set(0.42 - k * 0.9, 1.2 + k * 0.75, 0);
    o.scale.setScalar(0.6 + k * 1.7);
    (o as THREE.Mesh).material && (((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k));
  });
}

/** Passaro voando: corpo, cabeca, bico e asas batendo; cruza o ceu em arco. */
export function criarPassaro(): THREE.Group {
  const g = new THREE.Group(); g.name = "passaro";
  const corpo = mesh(new THREE.SphereGeometry(0.11, 18, 14), "#5b8def"); corpo.scale.set(1.5, 1, 1); g.add(corpo);
  g.add(mesh(new THREE.SphereGeometry(0.075, 16, 12), "#7ab0f5", 0.16, 0.06, 0));
  const bico = mesh(new THREE.ConeGeometry(0.035, 0.11, 10).rotateZ(-Math.PI / 2), "#f5a623", 0.27, 0.05, 0); g.add(bico);
  for (const s of [-1, 1]) {
    const olho = mesh(new THREE.SphereGeometry(0.016, 8, 8), "#241726", 0.2, 0.09, s * 0.055); g.add(olho);
    const asa = new THREE.Group(); asa.name = s < 0 ? "asaE" : "asaD"; asa.position.set(0, 0.06, s * 0.05);
    const pena = mesh(new THREE.SphereGeometry(0.13, 14, 10), "#3a6ea5", -0.03, 0, s * 0.16);
    pena.scale.set(1.4, 0.25, 1.15); asa.add(pena); g.add(asa);
  }
  const cauda = mesh(new THREE.BoxGeometry(0.16, 0.02, 0.13), "#3a6ea5", -0.2, 0.02, 0); cauda.rotation.z = 0.25; g.add(cauda);
  return g;
}
export function atualizarPassaro(g: THREE.Group, t: number) {
  const u = ((t * 0.07) % 1 + 1) % 1; // cruza o ceu em ~14s
  g.position.set(-3.4 + u * 6.8, 2.75 + Math.sin(u * Math.PI) * 0.45 + Math.sin(t * 3) * 0.04, 1.55);
  g.rotation.z = Math.cos(u * Math.PI) * 0.12;
  const batida = Math.sin(t * 13) * 0.85; // asa bate de verdade
  g.traverse((o) => {
    if (o.name === "asaE") o.rotation.x = batida;
    if (o.name === "asaD") o.rotation.x = -batida;
  });
}

/** Linhas de velocidade: riscos horizontais passando atras de quem corre/
 *  escorrega. Efeito desenhado, nunca letra flutuando (regra dele). */
export function criarLinhasVelocidade(): THREE.Group {
  const g = new THREE.Group(); g.name = "linhasVelocidade";
  for (let i = 0; i < 14; i++) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.55 + (i % 4) * 0.22, 0.022, 0.01),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.75 }));
    l.name = "linhaVel";
    l.position.set(0, 0.35 + (i % 7) * 0.24, 0.9 + (i % 3) * 0.25);
    l.userData.fase = i / 14; l.userData.y = l.position.y;
    g.add(l);
  }
  return g;
}
export function atualizarLinhasVelocidade(g: THREE.Group, t: number, forca = 1) {
  g.traverse((o) => {
    if (o.name !== "linhaVel") return;
    const u = ((t * 1.6 + o.userData.fase) % 1 + 1) % 1;
    o.position.x = 2.2 - u * 4.4; // corre da direita p/ esquerda
    o.position.y = o.userData.y;
    ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.75 * forca * Math.sin(u * Math.PI);
  });
}
