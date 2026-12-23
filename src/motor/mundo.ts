// Mundo generico: cenarios (cozinha/sala/quarto), causa (frigideira/vassoura/cobertor/
// escuro/roupa) e ajudantes do cardapio, tudo modelado em codigo sem marca,
// no acabamento da maquina Xavier (contorno preto, luz em dois tons, sem desfoque).
import * as THREE from "three";
import { Batch, boxGeo, V, lam } from "../videos/gordura/build";
import { ctex, rep } from "../videos/gordura/paint";
import { LIGHTS, LOOK } from "../videos/gordura/lights";
import { TONE, CHAR, untone, twoTone } from "../videos/gordura/shade";
import { NOINK } from "../videos/gordura/ink";
import { Pool, Actor, Fx } from "../videos/gordura/cast";
import { MotorProps, smooth, clamp01, faseAt, tempoPalavra } from "./tipos";
import { amanhecerAt, camAt, lightAt } from "./tempo";
import { CAMADAS, transicaoLente } from "./labs";
import { stage } from "./elenco";
import { Personagem3D, Quem } from "./personagem3d";
import { criarTrem, atualizarTrem, criarPassaro, atualizarPassaro, criarLinhasVelocidade, atualizarLinhasVelocidade } from "./pecas";

const at = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
const box = (b: Batch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: THREE.Material) =>
  b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1)), m);
const cyl = (r0: number, r1: number, h: number, n = 24) => new THREE.CylinderGeometry(r1, r0, h, n).translate(0, h / 2, 0);
const mat = (cor: string) => twoTone(new THREE.MeshLambertMaterial({ color: cor }));
const basic = (cor: string) => new THREE.MeshBasicMaterial({ color: cor });

const pisoTex = (a: string, bcol: string) => ctex(`piso${a}`, 512, 512, (g) => {
  g.fillStyle = a; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? bcol : a; g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122); }
  g.strokeStyle = "rgba(120,95,70,0.5)"; g.lineWidth = 4;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke(); }
});
const madeiraTex = () => ctex("pisoMadeira", 512, 512, (g) => {
  g.fillStyle = "#b9834f"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 86) { g.fillStyle = y % 172 ? "#a8743f" : "#c48d55"; g.fillRect(0, y, 512, 82); }
  g.strokeStyle = "rgba(90,55,25,0.55)"; g.lineWidth = 4;
  for (let y = 0; y <= 512; y += 86) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
});

export class Mundo {
  root = new THREE.Group();
  private hemi = new THREE.HemisphereLight("#fff2d8", "#8a6a4a", 0.7);
  private sun = new THREE.DirectionalLight("#fff0d6", 2.6);
  private fog = new THREE.Fog("#f3e2b8", CAMADAS.fog.perto, CAMADAS.fog.longe); // LABS: perspectiva aerea, cor longe embranquece
  private pool = new Pool();
  private actors: Actor[] = [];
  private bonecos: Record<string, Personagem3D[]> = {}; // personagem 3D padrao Dumont por quem
  private fxs: Fx[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4();
  private sph = new THREE.Sphere();
  private v = new THREE.Vector3();
  private ajudante = new THREE.Group();
  private partes: Record<string, THREE.Object3D> = {};
  private gotas: THREE.Mesh[] = [];
  private particulas: THREE.Mesh[] = [];
  private vapor: THREE.Mesh[] = [];
  private janela?: THREE.Mesh;
  private janelaNoite?: THREE.Mesh;
  private janelaAmanhecer?: THREE.Mesh;
  private lampada?: THREE.Mesh;
  private trem = criarTrem();
  private passaro = criarPassaro();
  private linhasVel = criarLinhasVelocidade();
  private lente = new THREE.Group(); // LABS: caixotes cruzando a lente na troca de cena
  private poeiraLuz: THREE.Mesh[] = []; // LABS: algo vivo em toda cena
  private passaroJanela = criarPassaro();
  private folhasFrente: THREE.Mesh[] = [];

  constructor(private p: MotorProps) {
    const R = this.root, cfg = p.config;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    R.add(this.hemi, this.sun, this.sun.target);
    if (cfg.cenas.length === 12) this.inventorSets();
    else if (cfg.cenario === "cozinha") this.cozinha();
    else if (cfg.cenario === "sala") this.sala();
    else this.quarto();
    if (cfg.cenas.length !== 12) this.causa();
    this.ajudantePeca();
    R.add(this.ajudante);
    // pecas vivas do cardapio: trem no fundo, passaro no ceu, velocidade
    this.trem.position.set(0, 0, 1.95); this.trem.scale.setScalar(0.72);
    this.linhasVel.position.set(0, 0, 0);
    R.add(this.trem, this.passaro, this.linhasVel);
    this.camadasLabs();
  }

  /** Direcao da luz (para o contorno grosso na sombra / fino na luz). */
  luzDir(): THREE.Vector3 {
    return this.sun.position.clone().sub(this.sun.target.position).normalize();
  }

  /** LABS: 3 camadas sempre + algo vivo + objeto cruzando a lente.
   *  Frente nitida nas bordas (sem desfoque, veto da casa), acao no meio,
   *  fundo com perspectiva aerea (fog). Inventor ja tem frente por cenario;
   *  cozinha/sala/quarto ganham planta + cadeira na frente aqui. */
  private camadasLabs() {
    const R = this.root, cfg = this.p.config;
    if (cfg.cenas.length !== 12) {
      const vaso = new THREE.Mesh(cyl(0.17, 0.23, 0.36, 14), mat("#c94f3d"));
      vaso.position.set(-1.9, 0.18, -1.15); vaso.castShadow = true; R.add(vaso);
      for (let i = 0; i < 7; i++) {
        const folha = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mat(i % 2 ? "#4e9b47" : "#5da843"));
        folha.scale.set(0.5, 1.55, 0.5);
        folha.position.set(-1.9 + Math.sin(i * 1.9) * 0.18, 0.68 + (i % 3) * 0.15, -1.15);
        folha.rotation.z = Math.sin(i * 1.9) * 0.6;
        folha.userData = { x0: folha.position.x, rot0: folha.rotation.z, fase: i * 1.3 };
        this.folhasFrente.push(folha); R.add(folha);
      }
      const cadeira = new THREE.Group();
      const encosto = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.95, 0.09), mat("#8a5a34"));
      encosto.position.y = 0.62; encosto.castShadow = true;
      const ripa = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.11), mat("#af7f4d"));
      ripa.position.y = 0.72;
      cadeira.add(encosto, ripa);
      cadeira.position.set(2.0, 0, -1.15); cadeira.rotation.y = -0.25;
      R.add(cadeira);
      this.passaroJanela.scale.setScalar(0.62);
      R.add(this.passaroJanela);
    }
    // poeira de luz flutuando: algo vivo ate na cena mais parada
    for (let i = 0; i < 26; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.009 + (i % 3) * 0.004, 8, 6),
        new THREE.MeshBasicMaterial({ color: "#fff3c4", transparent: true, opacity: 0.35, depthWrite: false }));
      d.userData = { x: -1.6 + ((i * 37) % 32) / 10, y: 0.5 + ((i * 53) % 22) / 10, z: -0.4 + ((i * 29) % 20) / 10, fase: i * 1.71 };
      this.poeiraLuz.push(d); R.add(d);
    }
    // caixotes de madeira que cruzam a lente na troca de cena (nitidos,
    // objeto de verdade passando perto da camera, nunca desfoque)
    for (let nivel = 0; nivel < 3; nivel++) {
      const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.92, 0.34), mat(nivel % 2 ? "#a8724a" : "#b9834f"));
      caixa.position.y = -0.92 + nivel * 0.92;
      this.lente.add(caixa);
      for (const dy of [-0.3, 0, 0.3]) {
        const ripa = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.13, 0.05), mat("#8a5a34"));
        ripa.position.set(0, caixa.position.y + dy, 0.19); // lado da camera
        this.lente.add(ripa);
      }
      const diagonal = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.13, 0.05), mat("#6e482c"));
      diagonal.position.set(0, caixa.position.y, 0.2);
      diagonal.rotation.z = nivel % 2 ? 0.72 : -0.72;
      this.lente.add(diagonal);
    }
    this.lente.visible = false;
    R.add(this.lente);
  }

  private base(piso: THREE.Material, paredeCor: string) {
    const b = new Batch();
    const parede = lam(`parede${paredeCor}`, () => ({ color: paredeCor }));
    b.add(boxGeo(V(-4.2, -0.08, -3.4), V(4.2, 0, 2.3)), piso);
    box(b, -4.2, 0, 2.3, 4.2, 3.6, 2.45, parede);
    box(b, -4.2, 0, -1.2, -4.05, 3.6, 2.45, parede);
    box(b, 4.05, 0, -1.2, 4.2, 3.6, 2.45, parede);
    return b;
  }
  /** Janela bonita padrao referencias: vista pintada (ceu, sol, nuvens,
   *  morros, casinhas), moldura clara grossa com contorno, cruzeta, peitoril
   *  largo com vasinho, cortinas xadrez recolhidas nas laterais e duas folhas
   *  de vidro com reflexo que deslizam para os lados na fuga. Nunca retangulo
   *  cinza/roxo vazio, nunca cortina rosa chapada tapando o vao. */
  private janelaComVista(x: number, y: number, w: number, h: number) {
    const R = this.root;
    const vista = ctex("vistaJanela", 640, 480, (g) => {
      const ceu = g.createLinearGradient(0, 0, 0, 480);
      ceu.addColorStop(0, "#7ec8f2"); ceu.addColorStop(0.62, "#cdeffb"); ceu.addColorStop(1, "#fff3c4");
      g.fillStyle = ceu; g.fillRect(0, 0, 640, 480);
      g.fillStyle = "#ffd23c"; g.beginPath(); g.arc(112, 96, 46, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#f5a623"; g.lineWidth = 7; g.stroke();
      g.fillStyle = "#ffffff";
      for (const [cx, cy, r] of [[300, 92, 42], [352, 82, 52], [408, 96, 40], [520, 150, 34], [566, 142, 42]] as const) {
        g.beginPath(); g.ellipse(cx, cy, r * 1.45, r * 0.62, 0, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = "#7ac74f"; g.beginPath(); g.ellipse(120, 500, 330, 150, 0, Math.PI, Math.PI * 2); g.fill();
      g.fillStyle = "#5da843"; g.beginPath(); g.ellipse(540, 510, 340, 165, 0, Math.PI, Math.PI * 2); g.fill();
      for (const [hx, hy, cor] of [[150, 356, "#e86a3c"], [292, 382, "#0ea5a4"], [452, 360, "#e85d8a"]] as const) {
        g.fillStyle = "#fff7e6"; g.fillRect(hx, hy, 74, 58);
        g.fillStyle = cor; g.beginPath(); g.moveTo(hx - 8, hy); g.lineTo(hx + 37, hy - 38); g.lineTo(hx + 82, hy); g.closePath(); g.fill();
        g.fillStyle = "#8a5a34"; g.fillRect(hx + 28, hy + 24, 18, 34);
      }
      g.strokeStyle = "#3a6ea5"; g.lineWidth = 5; g.lineCap = "round";
      for (const [bx, by] of [[452, 96], [512, 76]] as const) {
        g.beginPath(); g.arc(bx - 16, by, 16, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
        g.beginPath(); g.arc(bx + 16, by, 16, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      }
    });
    this.janela = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: vista }));
    this.janela.position.set(x, y, 2.26); this.janela.rotation.y = Math.PI;
    R.add(this.janela);
    // camada da NOITE por cima da vista do dia: a janela conta o tempo.
    // Ceu escuro, lua, estrelas, morros escuros, casinhas com luz acesa.
    const vistaNoite = ctex("vistaJanelaNoite", 640, 480, (g) => {
      const ceu = g.createLinearGradient(0, 0, 0, 480);
      ceu.addColorStop(0, "#141c3d"); ceu.addColorStop(0.65, "#26355e"); ceu.addColorStop(1, "#3d4470");
      g.fillStyle = ceu; g.fillRect(0, 0, 640, 480);
      g.fillStyle = "#ffffff";
      for (let i = 0; i < 70; i++) {
        const sx = (i * 173) % 630 + 5, sy = (i * 97) % 270 + 8;
        g.beginPath(); g.arc(sx, sy, i % 5 === 0 ? 3.4 : 2, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = "#fdf3c9"; g.beginPath(); g.arc(512, 92, 42, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#26355e"; g.beginPath(); g.arc(486, 78, 38, 0, Math.PI * 2); g.fill(); // lua crescente
      g.fillStyle = "#1d2b26"; g.beginPath(); g.ellipse(120, 500, 330, 150, 0, Math.PI, Math.PI * 2); g.fill();
      g.fillStyle = "#16231d"; g.beginPath(); g.ellipse(540, 510, 340, 165, 0, Math.PI, Math.PI * 2); g.fill();
      for (const [hx, hy] of [[150, 356], [292, 382], [452, 360]] as const) {
        g.fillStyle = "#2c3049"; g.fillRect(hx, hy, 74, 58);
        g.fillStyle = "#1b1f33"; g.beginPath(); g.moveTo(hx - 8, hy); g.lineTo(hx + 37, hy - 38); g.lineTo(hx + 82, hy); g.closePath(); g.fill();
        g.fillStyle = "#ffd23c"; g.fillRect(hx + 12, hy + 16, 15, 15); g.fillRect(hx + 44, hy + 16, 15, 15);
      }
    });
    this.janelaNoite = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: vistaNoite, transparent: true, opacity: 1 }));
    this.janelaNoite.position.set(x, y, 2.25); this.janelaNoite.rotation.y = Math.PI;
    R.add(this.janelaNoite);
    // brilho laranja do amanhecer, forte no meio da transicao
    this.janelaAmanhecer = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: "#ff9a3c", transparent: true, opacity: 0, depthWrite: false }));
    this.janelaAmanhecer.position.set(x, y, 2.24); this.janelaAmanhecer.rotation.y = Math.PI;
    R.add(this.janelaAmanhecer);
    const b = new Batch();
    const moldura = mat("#fff7e6"), madeira = mat("#a8724a");
    const t = 0.09;
    box(b, x - w / 2 - t, y - h / 2 - t, 2.16, x + w / 2 + t, y - h / 2, 2.26, moldura);
    box(b, x - w / 2 - t, y + h / 2, 2.16, x + w / 2 + t, y + h / 2 + t, 2.26, moldura);
    box(b, x - w / 2 - t, y - h / 2, 2.16, x - w / 2, y + h / 2, 2.26, moldura);
    box(b, x + w / 2, y - h / 2, 2.16, x + w / 2 + t, y + h / 2, 2.26, moldura);
    // SEM cruzeta vertical fixa: ela ficava no meio do vao e o monstrinho
    // parecia atravessar vidro/moldura. As duas folhas de correr (com os
    // dois puxadores) deslizam inteiras para tras da parede.
    box(b, x - w / 2, y - 0.028, 2.17, x + w / 2, y + 0.028, 2.24, moldura); // cruzeta horizontal
    // peitoril largo e fundo: o ultimo monstrinho SENTA nele para acenar
    box(b, x - w / 2 - 0.16, y - h / 2 - 0.17, 1.94, x + w / 2 + 0.16, y - h / 2 - 0.08, 2.28, madeira);
    box(b, x - w / 2 - 0.16, y - h / 2 - 0.24, 2.08, x + w / 2 + 0.16, y - h / 2 - 0.17, 2.28, moldura);
    b.build(R);
    // folhas de vidro com reflexo diagonal; deslizam para os lados na fuga
    for (const lado of [-1, 1] as const) {
      const folha = new THREE.Group();
      const vidroTex = ctex("vidroReflexo", 256, 256, (g) => {
        g.clearRect(0, 0, 256, 256);
        g.fillStyle = "rgba(210,240,255,0.20)"; g.fillRect(0, 0, 256, 256);
        g.fillStyle = "rgba(255,255,255,0.5)";
        g.beginPath(); g.moveTo(30, 256); g.lineTo(120, 0); g.lineTo(168, 0); g.lineTo(78, 256); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,255,255,0.32)";
        g.beginPath(); g.moveTo(150, 256); g.lineTo(222, 0); g.lineTo(246, 0); g.lineTo(174, 256); g.closePath(); g.fill();
      });
      const vidro = new THREE.Mesh(new THREE.PlaneGeometry(w / 2, h),
        new THREE.MeshBasicMaterial({ map: vidroTex, transparent: true, depthWrite: false }));
      vidro.rotation.y = Math.PI;
      const puxador = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 9), mat("#8a5a34"));
      puxador.position.set(-lado * (w / 4 - 0.09), 0, -0.05);
      folha.add(vidro, puxador);
      folha.position.set(x + lado * w / 4, y, 2.14);
      folha.userData = { x0: folha.position.x, lado, via: w / 2 + 0.1 }; // via: folha inteira some atras da parede
      this.partes[lado < 0 ? "janelaFolhaE" : "janelaFolhaD"] = folha;
      R.add(folha);
    }
    // cortinas xadrez recolhidas: tiras estreitas com pregas nas laterais
    const cortinaTex = ctex("cortinaXadrez", 256, 512, (g) => {
      g.fillStyle = "#fff3d6"; g.fillRect(0, 0, 256, 512);
      g.fillStyle = "rgba(232,106,60,0.55)";
      for (let i = 0; i < 256; i += 64) g.fillRect(i, 0, 28, 512);
      for (let i = 0; i < 512; i += 64) g.fillRect(0, i, 256, 28);
      g.fillStyle = "rgba(120,70,30,0.20)";
      for (let i = 0; i < 256; i += 32) g.fillRect(i, 0, 9, 512); // pregas
    });
    for (const lado of [-1, 1] as const) {
      const cortina = new THREE.Mesh(new THREE.BoxGeometry(0.3, h + 0.34, 0.05),
        twoTone(new THREE.MeshLambertMaterial({ map: cortinaTex })));
      cortina.position.set(x + lado * (w / 2 + 0.1), y + 0.06, 2.1);
      cortina.castShadow = true;
      cortina.userData = { x0: cortina.position.x, lado };
      this.partes[lado < 0 ? "cortinaE" : "cortinaD"] = cortina;
      R.add(cortina);
      const amarra = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 8, 20).rotateX(Math.PI / 2), mat("#d93a2b"));
      amarra.position.set(cortina.position.x, y - h * 0.18, 2.08);
      amarra.userData = { x0: amarra.position.x, lado };
      this.partes[lado < 0 ? "amarraE" : "amarraD"] = amarra;
      R.add(amarra);
    }
    // varao com ponteiras
    const varao = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, w + 0.72, 12).rotateZ(Math.PI / 2), madeira);
    varao.position.set(x, y + h / 2 + 0.24, 2.08); R.add(varao);
    for (const lado of [-1, 1]) {
      const ponta = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 9), madeira);
      ponta.position.set(x + lado * (w / 2 + 0.38), y + h / 2 + 0.24, 2.08); R.add(ponta);
    }
    // vasinho no peitoril
    const vaso = new THREE.Mesh(cyl(0.075, 0.1, 0.14, 14), mat("#d93a2b"));
    vaso.position.set(x - w / 2 + 0.22, y - h / 2 - 0.08, 2.05); R.add(vaso);
    for (let i = 0; i < 5; i++) {
      const folhaPlanta = new THREE.Mesh(new THREE.SphereGeometry(0.07, 9, 7), mat("#4e9b47"));
      folhaPlanta.scale.set(0.55, 1.25, 0.55);
      folhaPlanta.position.set(x - w / 2 + 0.22 + Math.sin(i * 1.7) * 0.06, y - h / 2 + 0.12 + (i % 2) * 0.05, 2.05);
      folhaPlanta.rotation.z = Math.sin(i * 1.7) * 0.55;
      R.add(folhaPlanta);
    }
  }
  private luminaria(x: number, z: number) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 6), basic("#23242c"));
    cord.position.set(x, 3.25, z); this.root.add(cord);
    this.lampada = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.3, 20, 1, true),
      twoTone(new THREE.MeshLambertMaterial({ color: "#e8b93c", side: THREE.DoubleSide, emissive: "#7a5210" })));
    this.lampada.position.set(x, 2.82, z); this.root.add(this.lampada);
  }

  private cozinha() {
    const b = this.base(lam("pCoz", () => ({ map: rep(pisoTex("#e8dcc4", "#dfd0ae"), 3, 3) })), "#f3e2b8");
    const arm = mat("#a8724a"), arm2 = mat("#b9834f"), tampo = mat("#d9c9a8"), madeira = mat("#8a5a34"); // LABS: fundo sem a cor do protagonista
    box(b, -3.4, 0, 1.45, 2.6, 0.86, 2.28, arm);
    box(b, -3.5, 0.86, 1.38, 2.7, 0.95, 2.32, tampo);
    for (let i = 0; i < 6; i++) {
      const x = -3.25 + i * 0.98;
      box(b, x, 0.1, 1.42, x + 0.84, 0.76, 1.46, i % 2 ? arm2 : arm);
      box(b, x + 0.66, 0.62, 1.38, x + 0.78, 0.66, 1.42, madeira);
    }
    box(b, -3.4, 2.2, 1.85, -1.55, 3.18, 2.3, arm);
    box(b, 1.75, 2.2, 1.85, 2.6, 3.18, 2.3, arm2);
    // fogao a esquerda (onde ELE frita)
    box(b, -2.75, 0.95, 1.5, -1.55, 1.02, 2.25, mat("#3a3d47"));
    for (const [x, z] of [[-2.45, 1.75], [-1.85, 1.75], [-2.45, 2.05], [-1.85, 2.05]] as const)
      b.add(cyl(0.16, 0.16, 0.03, 20), mat("#23242c"), at(x, 1.02, z));
    // geladeira com imas
    box(b, 2.85, 0, 1.35, 3.85, 2.25, 2.3, mat("#cfd8dc"));
    box(b, 2.85, 1.45, 1.32, 3.85, 1.5, 1.36, mat("#3a3d47"));
    box(b, -1.15, 0.005, -0.15, 1.15, 0.025, 0.85, mat("#e86a3c")); // tapete
    b.build(this.root);
    for (let i = 0; i < 6; i++) {
      const im = new THREE.Mesh(new THREE.CircleGeometry(0.045, 12),
        basic(["#e86a3c", "#ffd23c", "#0ea5a4", "#e85d8a", "#7ac74f", "#5b8def"][i]));
      im.position.set(3.05 + (i % 3) * 0.28, 1.95 - Math.floor(i / 3) * 0.3, 1.34);
      im.rotation.y = Math.PI; this.root.add(im);
    }
    this.janelaComVista(0.55, 2.3, 1.78, 1.42);
    this.luminaria(-0.6, 0.6);
  }

  private sala() {
    const b = this.base(lam("pSala", () => ({ map: rep(madeiraTex(), 3, 3) })), "#f0dfC0");
    const sofa = mat("#c94f6d"), sofa2 = mat("#d96a84"), madeira = mat("#8a5a34"); // LABS: sofa fora da cor do protagonista
    // sofa grande ao fundo (monstrinhos fazem festa nele), almofadas coloridas
    box(b, -2.5, 0.32, 1.35, 0.7, 0.72, 2.25, sofa);
    box(b, -2.5, 0.72, 1.95, 0.7, 1.45, 2.28, sofa);
    box(b, -2.62, 0.45, 1.3, -2.38, 1.05, 2.28, sofa2);
    box(b, 0.58, 0.45, 1.3, 0.82, 1.05, 2.28, sofa2);
    for (let i = 0; i < 3; i++) box(b, -2.3 + i * 1.02, 0.74, 1.55, -1.42 + i * 1.02, 0.86, 2.1, i % 2 ? sofa2 : sofa);
    box(b, -2.05, 0.88, 1.95, -1.55, 1.28, 2.12, mat("#ffd23c"));
    box(b, -0.75, 0.88, 1.95, -0.25, 1.28, 2.12, mat("#e86a3c"));
    // estante com livros a direita, quadro na parede, tapete
    box(b, 2.2, 0, 1.85, 3.5, 2.3, 2.3, madeira);
    for (let p2 = 0; p2 < 3; p2++) {
      box(b, 2.28, 0.55 + p2 * 0.62, 1.8, 3.42, 0.6 + p2 * 0.62, 2.28, mat("#a8724a"));
      for (let i = 0; i < 6; i++)
        box(b, 2.36 + i * 0.17, 0.6 + p2 * 0.62, 1.95, 2.48 + i * 0.17, 1.02 + p2 * 0.62, 2.2,
          mat(["#d93a2b", "#0ea5a4", "#f7c948", "#5b8def", "#7ac74f", "#e85d8a"][(i + p2) % 6]));
    }
    box(b, -1.5, 2.05, 2.26, -0.3, 2.85, 2.32, madeira);
    box(b, -1.38, 2.17, 2.24, -0.42, 2.73, 2.27, mat("#bfe3f5"));
    box(b, -1.6, 0.005, -0.5, 1.3, 0.025, 0.95, mat("#c94f4f"));
    box(b, -1.6, 0.026, 0.7, 1.3, 0.032, 0.85, mat("#ffd23c"));
    // mesinha de centro
    box(b, -1.5, 0.38, 0.55, -0.2, 0.45, 1.15, madeira);
    for (const [x, z] of [[-1.42, 0.62], [-0.28, 0.62], [-1.42, 1.08], [-0.28, 1.08]] as const)
      box(b, x, 0, z, x + 0.07, 0.38, z + 0.07, madeira);
    b.build(this.root);
    this.janelaComVista(1.35, 2.3, 1.5, 1.3);
    this.luminaria(0.4, 0.4);
  }

  private quarto() {
    const b = this.base(lam("pQuarto", () => ({ map: rep(madeiraTex(), 3, 3) })), "#e8ddf2");
    const madeira = mat("#8a5a34");
    // cama ao fundo com travesseiro e cobertor
    box(b, -2.6, 0.25, 1.3, 0.4, 0.62, 2.28, mat("#f5f0e6"));
    box(b, -2.6, 0.62, 2.05, 0.4, 1.35, 2.3, madeira);
    box(b, -2.45, 0.62, 1.85, -1.55, 0.82, 2.2, mat("#ffffff"));
    box(b, -2.6, 0.6, 1.28, 0.4, 0.78, 1.95, mat("#5b8def"));
    box(b, -2.6, 0.78, 1.28, 0.4, 0.84, 1.5, mat("#ffd23c"));
    // guarda-roupa, criado-mudo com abajur, tapete
    box(b, 2.3, 0, 1.7, 3.7, 2.5, 2.3, madeira);
    box(b, 2.95, 0.1, 1.66, 3.02, 2.4, 1.72, mat("#6e482c"));
    box(b, 0.85, 0, 1.8, 1.5, 0.72, 2.28, madeira);
    box(b, -1.4, 0.005, -0.4, 1.2, 0.025, 0.9, mat("#7a6edc"));
    b.build(this.root);
    this.janelaComVista(0.9, 2.35, 1.5, 1.25);
    this.luminaria(-0.4, 0.4);
  }


  /** Molde inventor (12 cenas): cada cenario e INTEIRO e coerente (fundo,
   *  piso e moveis proprios). Nada de sala base vazando: vila e ao ar livre
   *  sem janela/luminaria, cidade e rua com vitrine. Elementos-chave em
   *  x[-1.25,1.25] para a camera aberta nunca cortar nada. */
  private setsInventor: Record<string, THREE.Group> = {};
  private inventorSets() {
    const R = this.root;
    const mk = (nome: string, fundo: string, pisoCor: string, lambril = true) => {
      const g = new THREE.Group(); g.visible = false; this.setsInventor[nome] = g; R.add(g);
      const b = new Batch();
      const pisoMat = pisoCor === "#96dbb0" || pisoCor === "#c9ccd4" ? mat(pisoCor)
        : lam(`pisoSet${pisoCor}`, () => ({ map: rep(madeiraTex(), 4, 4) }));
      box(b, -7, -0.08, -5, 7, 0, 2.3, pisoMat); // piso largo: nunca faixa vazia nas bordas
      if (lambril) box(b, -4.4, 0, 2.28, 4.4, 0.85, 2.32, mat("#c9a86a")); // lambril so em interior (na vila/cidade virava faixa no ceu)
      box(b, -7, 0, 2.3, 7, 8, 2.45, mat(fundo)); // parede/ceu alto e largo: sem faixa bege no topo
      b.build(g);
      return g;
    };
    const caixa = (g: THREE.Group, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, cor: string) => {
      const b = new Batch(); box(b, x0, y0, z0, x1, y1, z1, mat(cor)); b.build(g);
    };
    // Cenario NUNCA pelado (erro corrigido 23/12): janela com vista, prateleira
    // com potes, relogio, luminaria, tapete e rodape em todo interior.
    const janela = (g: THREE.Group, x: number, y: number, w = 1.15, h = 1.05) => {
      caixa(g, x - w / 2, y - h / 2, 2.24, x + w / 2, y + h / 2, 2.3, "#b8d0ec"); // ceu
      caixa(g, x - w / 2, y - h / 2, 2.23, x + w / 2, y - h / 2 + 0.3, 2.29, "#96dbb0"); // grama
      const s2 = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), basic("#ffd23f"));
      s2.position.set(x - w / 2 + 0.24, y + h / 2 - 0.24, 2.22); s2.rotation.y = Math.PI; g.add(s2);
      const nuvem = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 9), basic("#ffffff"));
      nuvem.scale.set(1.8, 0.55, 0.3); nuvem.position.set(x + 0.18, y + h / 2 - 0.26, 2.22); g.add(nuvem);
      caixa(g, x - w / 2 - 0.06, y - h / 2 - 0.06, 2.18, x + w / 2 + 0.06, y - h / 2, 2.26, "#fff7e6");
      caixa(g, x - w / 2 - 0.06, y + h / 2, 2.18, x + w / 2 + 0.06, y + h / 2 + 0.06, 2.26, "#fff7e6");
      caixa(g, x - w / 2 - 0.06, y - h / 2, 2.18, x - w / 2, y + h / 2, 2.26, "#fff7e6");
      caixa(g, x + w / 2, y - h / 2, 2.18, x + w / 2 + 0.06, y + h / 2, 2.26, "#fff7e6");
      caixa(g, x - 0.03, y - h / 2, 2.19, x + 0.03, y + h / 2, 2.25, "#fff7e6");
      caixa(g, x - w / 2 - 0.14, y - h / 2 - 0.14, 2.02, x + w / 2 + 0.14, y - h / 2 - 0.06, 2.26, "#af7f4d"); // peitoril
      caixa(g, x - w / 2 - 0.2, y - h / 2 - 0.05, 2.1, x - w / 2 - 0.06, y + h / 2 + 0.12, 2.2, "#e5383b"); // cortinas
      caixa(g, x + w / 2 + 0.06, y - h / 2 - 0.05, 2.1, x + w / 2 + 0.2, y + h / 2 + 0.12, 2.2, "#e5383b");
    };
    const prateleira = (g: THREE.Group, x: number, y: number, w = 1.25) => {
      caixa(g, x - w / 2, y, 2.02, x + w / 2, y + 0.06, 2.28, "#af7f4d");
      const cores = ["#e5383b", "#ffd23f", "#0ea5a4", "#f7f3e8", "#e86a3c", "#7ac74f"];
      for (let i = 0; i < 6; i++) {
        const px = x - w / 2 + 0.12 + i * (w - 0.24) / 5;
        const pote = new THREE.Mesh(cyl(0.065, 0.075, 0.2 + (i % 3) * 0.05, 12), mat(cores[i]));
        pote.position.set(px, y + 0.06, 2.14); g.add(pote);
        caixa(g, px - 0.07, y + 0.27 + (i % 3) * 0.05, 2.08, px + 0.07, y + 0.32 + (i % 3) * 0.05, 2.2, "#8a5a34");
      }
    };
    const relogio = (g: THREE.Group, x: number, y: number) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 24).rotateX(Math.PI / 2), mat("#fff7e6"));
      c.position.set(x, y, 2.24); g.add(c);
      caixa(g, x - 0.02, y, 2.19, x + 0.02, y + 0.15, 2.22, "#241726");
      caixa(g, x, y - 0.02, 2.19, x + 0.12, y + 0.02, 2.22, "#241726");
    };
    const luminariaSet = (g: THREE.Group, x: number) => {
      caixa(g, x - 0.015, 3.05, 1.15, x + 0.015, 3.7, 1.18, "#241726");
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.3, 18, 1, true),
        twoTone(new THREE.MeshLambertMaterial({ color: "#ffd23f", side: THREE.DoubleSide, emissive: "#7a5210" })));
      cone.position.set(x, 2.92, 1.16); g.add(cone);
      const bulbo = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 9), basic("#fff3b0"));
      bulbo.position.set(x, 2.8, 1.16); g.add(bulbo);
    };
    const rodape = (g: THREE.Group) => caixa(g, -4.4, 0, 2.24, 4.4, 0.14, 2.3, "#8a5a34");
    // PROFUNDIDADE (23/12/2026): 3 camadas sempre — frente desfocada NAO
    // (veto dele), frente e objeto de verdade nas bordas (planta,
    // encosto de cadeira, balcao) que desliza em parallax com a camera;
    // meio = atores; fundo = parede/janela. Erro corrigido: tudo numa
    // parede chapada so, sem frente nem fundo.
    const frente = (g: THREE.Group, tipo: "planta" | "cadeira" | "balcao" | "cerca") => {
      if (tipo === "planta") {
        const vaso = new THREE.Mesh(cyl(0.16, 0.22, 0.34, 14), mat("#c94f3d"));
        vaso.position.set(-2.05, 0, -1.15); g.add(vaso);
        for (let i = 0; i < 7; i++) {
          const folha = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat(i % 2 ? "#4e9b47" : "#5da843"));
          folha.scale.set(0.5, 1.5, 0.5);
          folha.position.set(-2.05 + Math.sin(i * 1.9) * 0.17, 0.62 + (i % 3) * 0.14, -1.15);
          folha.rotation.z = Math.sin(i * 1.9) * 0.6; g.add(folha);
        }
        caixa(g, 1.95, 0, -1.25, 2.5, 0.5, -0.95, "#8a5a34"); // banquinho na outra borda
      } else if (tipo === "cadeira") {
        caixa(g, 1.9, 0, -1.2, 2.45, 0.95, -1.05, "#8a5a34"); // encosto de cadeira
        caixa(g, 1.98, 0.55, -1.18, 2.37, 0.85, -1.08, "#af7f4d");
        caixa(g, -2.5, 0, -1.3, -1.95, 0.62, -1.0, "#a8724a");
      } else if (tipo === "balcao") {
        caixa(g, -2.7, 0, -1.35, -1.7, 0.85, -0.85, "#6e482c"); // balcao da frente
        caixa(g, -2.78, 0.85, -1.42, -1.62, 0.94, -0.78, "#d9c9a8");
      } else {
        for (let i = 0; i < 4; i++) caixa(g, -2.6 + i * 0.34, 0, -1.2, -2.48 + i * 0.34, 0.62, -1.14, "#a8724a");
        caixa(g, -2.65, 0.42, -1.19, -1.45, 0.5, -1.15, "#8a5a34");
        caixa(g, 2.0, 0, -1.25, 2.12, 0.62, -1.19, "#a8724a");
        caixa(g, 2.34, 0, -1.25, 2.46, 0.62, -1.19, "#a8724a");
      }
    };
    const sol = (g: THREE.Group, x: number, y: number) => {
      const s = new THREE.Mesh(new THREE.CircleGeometry(0.34, 28), basic("#ffd23c"));
      s.position.set(x, y, 2.28); s.rotation.y = Math.PI; g.add(s);
      for (const [cx, cy] of [[-1.7, 3.15], [0.4, 3.45], [1.9, 3.2]] as const) {
        const nuvem = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), basic("#ffffff"));
        nuvem.scale.set(1.7, 0.55, 0.3); nuvem.position.set(cx, cy, 2.28); g.add(nuvem);
      }
    };
    // oficina 2005: parede, bancada, painel de ferramentas, fritadeira velha, caixas
    { const g = mk("oficina", "#bfe3d8", "#af7f4d") // parede clara azul-esverdeada, luminancia da referencia v8; rodape(g); frente(g, "balcao"); janela(g, 1.85, 2.55); prateleira(g, -1.15, 3.12); relogio(g, 0.95, 3.2); luminariaSet(g, -0.3); caixa(g, -1.25, 0.005, -0.3, 1.05, 0.03, 0.8, "#74280e"); caixa(g, -1.1, 0.03, -0.15, 0.9, 0.045, 0.65, "#e9deb0");
      caixa(g, -1.9, 0, 1.5, 1.15, 0.88, 2.28, "#8a5a34"); caixa(g, -2.0, 0.88, 1.42, 1.25, 0.97, 2.32, "#a8724a");
      caixa(g, -1.85, 1.75, 2.24, -0.55, 2.95, 2.3, "#6e7a8a"); // painel de ferramentas
      for (let i = 0; i < 5; i++) caixa(g, -1.72 + i * 0.24, 2.0, 2.18, -1.62 + i * 0.24, 2.6, 2.24, ["#d93a2b", "#f7c948", "#0ea5a4", "#5b8def", "#e86a3c"][i]);
      caixa(g, 0.28, 0.97, 1.68, 0.92, 1.4, 2.18, "#5a5e6e"); // fritadeira velha na bancada
      caixa(g, 0.4, 1.4, 1.8, 0.8, 1.48, 2.06, "#3a3d47");
      caixa(g, -1.55, 0.97, 1.72, -1.0, 1.22, 2.15, "#c9a86a"); // caixa do prototipo na bancada
      caixa(g, 1.45, 0, 1.7, 2.15, 0.75, 2.3, "#c9a86a"); caixa(g, 1.58, 0.75, 1.8, 2.1, 1.25, 2.3, "#b8955a");
    }
    // vila antigamente: CEU, grama, casas, cerca, fogueira com panela, lenha
    { const g = mk("vila", "#45a7e9", "#96dbb0", false); sol(g, -2.2, 3.35); frente(g, "cerca");
      caixa(g, -0.55, 0.005, -1.2, 0.75, 0.03, 1.15, "#e9deb0"); // caminho de areia
      for (const tx of [-2.05, 2.35]) { caixa(g, tx - 0.07, 0, 1.75, tx + 0.07, 1.15, 1.9, "#74280e");
        for (const [ox, oy, r] of [[0, 1.55, 0.52], [-0.36, 1.3, 0.4], [0.36, 1.32, 0.42]] as const) {
          const copa = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat("#4e9b47"));
          copa.position.set(tx + ox, oy, 1.82); g.add(copa); } }
      for (let i = 0; i < 16; i++) { const flor = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6),
        basic(["#e5383b", "#ffd23f", "#ffffff", "#e85d8a"][i % 4]));
        flor.position.set(-2.4 + (i * 0.37) % 4.9, 0.09, 0.25 + (i % 4) * 0.3); g.add(flor); }
      caixa(g, -4.4, 0.0, 1.15, 4.4, 0.02, 2.3, "#5da843"); // faixa de grama ao fundo
      for (const [x, cor] of [[-2.6, "#fff3d6"], [-0.85, "#ffe3c4"], [1.55, "#fff3d6"]] as const) {
        caixa(g, x, 0, 1.95, x + 1.3, 1.5, 2.32, cor);
        const telhado = new THREE.Mesh(new THREE.ConeGeometry(1.02, 0.72, 4), mat("#c94f3d"));
        telhado.position.set(x + 0.65, 1.86, 2.14); telhado.rotation.y = Math.PI / 4; telhado.scale.z = 0.45; g.add(telhado);
        caixa(g, x + 0.45, 0, 1.9, x + 0.85, 0.92, 1.96, "#8a5a34");
        caixa(g, x + 0.14, 0.85, 1.9, x + 0.4, 1.15, 1.96, "#bfe3f5");
      }
      for (let i = 0; i < 9; i++) caixa(g, -2.6 + i * 0.62, 0, 1.55, -2.48 + i * 0.62, 0.52, 1.6, "#a8724a"); // cerca
      caixa(g, -2.65, 0.34, 1.56, 2.75, 0.42, 1.59, "#8a5a34");
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2;
        const pedra = new THREE.Mesh(new THREE.SphereGeometry(0.12, 9, 7), mat("#8a8f9e"));
        pedra.position.set(0.05 + Math.cos(a) * 0.46, 0.08, 1.0 + Math.sin(a) * 0.32); g.add(pedra); }
      const fogo = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 12), basic("#f07818"));
      fogo.position.set(0.05, 0.4, 1.0); fogo.name = "fogoVila"; g.add(fogo);
      const fogo2 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 10), basic("#ffd23c"));
      fogo2.position.set(0.05, 0.42, 0.97); g.add(fogo2);
      const panela = new THREE.Mesh(cyl(0.3, 0.36, 0.3, 20), mat("#3a3d47"));
      panela.position.set(0.05, 0.7, 1.0); g.add(panela);
      for (let i = 0; i < 4; i++) { const lenha = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 10).rotateZ(Math.PI / 2), mat("#8a5a34"));
        lenha.position.set(1.5, 0.09 + Math.floor(i / 2) * 0.15, 0.8 + (i % 2) * 0.18); g.add(lenha); }
    }
    // cozinha antiga 1950: parede, fogao com panela de oleo, bancada, armario
    { const g = mk("cozinha-antiga", "#f7e8c4", "#b89d73"); rodape(g); frente(g, "planta"); janela(g, 0.95, 2.5, 1.05, 1.0); prateleira(g, -1.35, 2.55, 1.1); relogio(g, -2.15, 3.05); luminariaSet(g, 0.15); caixa(g, -2.25, 1.5, 2.27, 1.15, 1.98, 2.3, "#d8e6da"); for (let i = 0; i < 8; i++) caixa(g, -2.2 + i * 0.42, 1.55, 2.25, -1.8 + i * 0.42, 1.93, 2.28, i % 2 ? "#a8c8b8" : "#cfe0d2"); caixa(g, -2.25, 1.96, 2.24, 1.15, 2.02, 2.3, "#8a5a34");
      caixa(g, -2.2, 0, 1.5, 1.1, 0.9, 2.28, "#a8724a"); caixa(g, -2.3, 0.9, 1.44, 1.2, 0.98, 2.32, "#d9c9a8");
      caixa(g, -1.35, 0.98, 1.55, -0.35, 1.06, 2.22, "#3a3d47"); // fogao (topo onde ela esfrega)
      caixa(g, -1.35, 1.06, 2.12, -0.35, 1.7, 2.24, "#5a5e6e");
      const panelaOleo = new THREE.Mesh(cyl(0.32, 0.38, 0.22, 24), mat("#23242c"));
      panelaOleo.position.set(-0.85, 1.06, 1.85); g.add(panelaOleo);
      const oleo = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24).rotateX(-Math.PI / 2), basic("#f5be50"));
      oleo.position.set(-0.85, 1.27, 1.85); g.add(oleo);
      caixa(g, 1.55, 0, 1.7, 2.5, 2.25, 2.3, "#8a5a34"); caixa(g, 1.66, 1.15, 1.66, 2.4, 1.98, 1.72, "#bfe3f5");
      caixa(g, -0.9, 0.005, -0.2, 0.9, 0.025, 0.7, "#c94f4f");
    }
    // cozinha moderna: bancada, armarios, geladeira, mesa da familia na frente
    { const g = mk("cozinha-moderna", "#e9deb0", "#d9c9a8"); rodape(g); frente(g, "cadeira"); janela(g, -0.15, 2.62, 1.25, 1.0); prateleira(g, 1.85, 2.75, 0.95); relogio(g, -2.05, 3.1); luminariaSet(g, 0.72); // luminaria no vao livre, nunca sobre a janela
      // azulejos como faixa CONTINUA de cozinha (fundo + rejunte + acabamento):
      // retangulos brancos soltos atras da cabeca = erro corrigido 23/12
      caixa(g, -2.45, 1.44, 2.27, 1.65, 1.98, 2.3, "#7d9c8a");
      for (let i = 0; i < 9; i++) caixa(g, -2.4 + i * 0.45, 1.49, 2.25, -1.97 + i * 0.45, 1.93, 2.28, i % 2 ? "#8fb8a4" : "#a9c8b4");
      caixa(g, -2.45, 1.96, 2.24, 1.65, 2.02, 2.3, "#8a5a34");
      for (const cx of [-0.78, 0, 0.78]) { caixa(g, cx - 0.3, 0.44, 1.12, cx + 0.3, 1.18, 1.2, "#8a5a34"); caixa(g, cx - 0.24, 0.56, 1.1, cx + 0.24, 1.08, 1.14, "#af7f4d"); caixa(g, cx - 0.32, 0.4, 0.78, cx + 0.32, 0.46, 1.18, "#a8724a"); } // cadeiras
      for (let i = 0; i < 5; i++) { const fruta = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mat(["#e5383b", "#f07818", "#ffd23f", "#7ac74f", "#e5383b"][i])); fruta.position.set(-1.75 + i * 0.14, 1.06, 1.72); g.add(fruta); }
      caixa(g, -2.4, 0, 1.45, 1.6, 0.88, 2.28, "#a8724a") // LABS: fundo sem a cor do protagonista; caixa(g, -2.5, 0.88, 1.38, 1.7, 0.97, 2.32, "#e8e2d4");
      for (const [ax0, ax1] of [[-2.15, -1.0], [0.9, 1.55]] as const) { // armarios com portas
        caixa(g, ax0, 2.3, 1.9, ax1, 3.15, 2.3, "#a8724a");
        const meio = (ax0 + ax1) / 2;
        caixa(g, ax0 + 0.05, 2.38, 1.86, meio - 0.03, 3.07, 1.9, "#c99a63");
        caixa(g, meio + 0.03, 2.38, 1.86, ax1 - 0.05, 3.07, 1.9, "#c99a63");
        caixa(g, meio - 0.09, 2.62, 1.82, meio - 0.05, 2.82, 1.86, "#5a3a20"); // puxadores
        caixa(g, meio + 0.05, 2.62, 1.82, meio + 0.09, 2.82, 1.86, "#5a3a20");
      }
      caixa(g, 1.95, 0, 1.4, 2.8, 2.25, 2.3, "#cfd8dc");
      caixa(g, -1.1, 0.005, -0.25, 1.1, 0.025, 0.75, "#e86a3c");
      caixa(g, -0.92, 0.42, 0.34, 0.78, 0.5, 0.95, "#a8724a"); // mesa da familia (baixa: torso inteiro acima)
      caixa(g, -0.95, 0.5, 0.32, 0.81, 0.54, 0.97, "#fff7e6"); // toalha no tampo
      caixa(g, -0.95, 0.3, 0.32, 0.81, 0.5, 0.38, "#f3e4c8"); // toalha caindo na frente, curta: pes aparecem embaixo
      for (let i = 0; i < 6; i++) caixa(g, -0.82 + i * 0.3, 0.3, 0.31, -0.76 + i * 0.3, 0.5, 0.37, "#e8b04b"); // listras da toalha
      caixa(g, -0.95, 0.3, 0.31, 0.81, 0.35, 0.37, "#e86a3c"); // barra da toalha
      for (const [x, z] of [[-0.95, 0.4], [0.68, 0.4], [-0.95, 0.8], [0.68, 0.8]] as const)
        caixa(g, x, 0, z, x + 0.07, 0.46, z + 0.07, "#8a5a34");
    }
    // cidade 2010: CEU, predios, calcada, loja com vitrine e toldo
    { const g = mk("cidade", "#8ec9ee", "#c9ccd4", false); sol(g, 2.5, 3.4); frente(g, "planta");
      caixa(g, -4.4, 0.005, -0.9, 4.4, 0.03, 0.1, "#9aa0aa"); // rua
      for (let i = 0; i < 7; i++) caixa(g, -3 + i * 0.95, 0.03, -0.45, -2.55 + i * 0.95, 0.045, -0.32, "#f3fbf3"); // faixa
      caixa(g, -1.72, 0, 1.15, -1.62, 2.15, 1.25, "#3a3d47"); // poste
      const lampRua = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 9), basic("#fff3b0"));
      lampRua.position.set(-1.67, 2.28, 1.2); g.add(lampRua);
      caixa(g, 2.02, 0, 1.7, 2.16, 1.05, 1.85, "#74280e");
      const copaRua = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), mat("#4e9b47"));
      copaRua.position.set(2.09, 1.5, 1.78); g.add(copaRua);
      for (let i = 0; i < 5; i++) caixa(g, -0.02 + i * 0.31, 2.3, 1.53, 0.14 + i * 0.31, 2.5, 2.05, i % 2 ? "#f3fbf3" : "#e5383b"); // toldo listrado
      caixa(g, -4.4, 0.0, 1.3, 4.4, 0.03, 2.3, "#9aa0aa"); // rua/calcada ao fundo
      for (const [x, h, cor] of [[-3.2, 3.1, "#b8c8dc"], [-2.05, 2.4, "#d8c8b8"], [2.35, 2.9, "#c8d8c8"]] as const) {
        caixa(g, x, 0, 2.0, x + 0.95, h, 2.32, cor);
        for (let j = 0; j < 6; j++) caixa(g, x + 0.14 + (j % 2) * 0.4, 0.45 + Math.floor(j / 2) * 0.72, 1.96, x + 0.38 + (j % 2) * 0.4, 0.88 + Math.floor(j / 2) * 0.72, 2.0, "#fff3b0");
      }
      caixa(g, 0.08, 0, 1.72, 1.42, 2.3, 2.3, "#8a5a34"); // loja
      caixa(g, 0.2, 0.35, 1.66, 1.3, 1.95, 1.74, "#bfe3f5"); // vitrine (vidro claro atras do aparelho)
      caixa(g, 0.2, 0.55, 1.8, 1.3, 0.65, 2.15, "#d9c9a8"); // prateleira
      caixa(g, -0.02, 2.3, 1.55, 1.52, 2.48, 2.05, "#d93a2b"); // toldo
      caixa(g, 0.28, 2.52, 1.9, 1.22, 2.86, 2.02, "#fff7e6"); // placa da loja (objeto)
      // carro passando na rua, rodas girando de verdade (pedido 23/12/2026)
      const carro = new THREE.Group(); carro.name = "carroCidade";
      const corpoCarro = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.62), mat("#e5383b"));
      corpoCarro.position.y = 0.42; corpoCarro.castShadow = true; carro.add(corpoCarro);
      const cabine = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.38, 0.56), mat("#bfe3f5"));
      cabine.position.set(-0.05, 0.8, 0); carro.add(cabine);
      const teto = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.6), mat("#c22e33"));
      teto.position.set(-0.05, 1.02, 0); carro.add(teto);
      for (const [wx, wz] of [[-0.5, -0.32], [0.5, -0.32], [-0.5, 0.32], [0.5, 0.32]] as const) {
        const roda = new THREE.Group(); roda.name = "rodaCarro";
        const pneu = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.12, 20).rotateX(Math.PI / 2), mat("#23242c"));
        const calota = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.13, 14).rotateX(Math.PI / 2), mat("#cfd8dc"));
        roda.add(pneu, calota);
        for (let i = 0; i < 3; i++) {
          const raio = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.135), mat("#8a8f9e"));
          raio.rotation.z = i * Math.PI / 3; roda.add(raio);
        }
        roda.position.set(wx, 0.21, wz); carro.add(roda);
      }
      const farol = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), basic("#fff3b0"));
      farol.position.set(0.76, 0.48, -0.18); carro.add(farol);
      carro.position.set(-3.4, 0.03, -0.42); g.add(carro);
    }
  }

  /** a causa que ELE faz na cena 1 */
  private causa() {
    const R = this.root, cfg = this.p.config;
    const g = new THREE.Group();
    if (cfg.causa === "frigideira") {
      const panela = mat("#23242c");
      const corpo = new THREE.Mesh(cyl(0.42, 0.5, 0.11, 28), panela);
      corpo.castShadow = true;
      const borda = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.035, 10, 32).rotateX(Math.PI / 2), mat("#3a3d47"));
      borda.position.y = 0.11;
      const cabo = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.045, 0.1), panela);
      cabo.position.set(0.74, 0.08, 0); cabo.rotation.z = 0.06; // fim do cabo na mao esquerda dele
      const oleo = new THREE.Mesh(new THREE.CircleGeometry(0.4, 28).rotateX(-Math.PI / 2), basic("#f5be50"));
      oleo.position.y = 0.095;
      g.add(corpo, borda, cabo, oleo);
      // batatinhas fritando dentro
      for (let i = 0; i < 9; i++) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.3), mat("#f7c948"));
        f.position.set(-0.22 + (i % 3) * 0.2, 0.12, -0.18 + Math.floor(i / 3) * 0.17);
        f.rotation.y = i * 0.8; g.add(f);
      }
      g.position.set(-1.65, 1.06, 1.55); g.rotation.y = -0.5; // cabo apontado para ele, na frente do fogao
      this.partes.frigideira = g;
      // gotas de oleo em arco + bolhas
      for (let i = 0; i < 22; i++) {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.03 + (i % 3) * 0.012, 8, 6), basic("#ffd23c"));
        this.gotas.push(d); R.add(d);
      }
      // poca no chao que cresce com o espirro
      const poca = new THREE.Mesh(new THREE.CircleGeometry(0.85, 30).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: "#f5be50", transparent: true, opacity: 0 }));
      poca.position.set(-0.05, 0.035, 0.5); poca.scale.set(1.25, 1, 0.8);
      this.partes.poca = poca; R.add(poca);
    } else if (cfg.causa === "vassoura") {
      const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.5, 10), mat("#a8724a"));
      cabo.position.y = 0.85; cabo.rotation.z = 0.42;
      const cabeca = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.12), mat("#e8b93c"));
      cabeca.position.set(-0.33, 0.1, 0); cabeca.rotation.z = 0.1;
      g.add(cabo, cabeca);
      g.position.set(-0.95, 0, 0.55);
      this.partes.vassoura = g;
      // nuvem de poeira que sobe varrendo
      for (let i = 0; i < 18; i++) {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.05 + (i % 3) * 0.02, 8, 6),
          new THREE.MeshBasicMaterial({ color: "#cfc8b8", transparent: true, opacity: 0.55, depthWrite: false }));
        this.gotas.push(d); R.add(d);
      }
    } else if (cfg.causa === "cobertor") {
      const cob = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.9), mat("#5b8def"));
      cob.position.set(-1.1, 0.82, 1.75); cob.rotation.z = 0.06;
      g.add(cob); this.partes.cobertor = g;
    } else if (cfg.causa === "roupa") {
      for (let i = 0; i < 7; i++) {
        const peca = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.34),
          mat(["#e86a3c", "#0ea5a4", "#ffd23c", "#e85d8a", "#5b8def", "#7ac74f", "#f5f0e6"][i]));
        peca.position.set(-1.3 + (i % 3) * 0.4, 0.08 + Math.floor(i / 3) * 0.13, 0.75 + (i % 2) * 0.25);
        peca.rotation.y = i * 0.6; g.add(peca);
      }
      this.partes.roupa = g;
    }
    R.add(g);
  }

  /** ajudante do cardapio, sem marca; entra na cena 3, trabalha na 4 */
  private ajudantePeca() {
    const A = this.ajudante, cfg = this.p.config;
    const preto = mat("#15161a"), grafite = mat("#23252c");
    if (cfg.ajudante === "airfryer") {
      const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.78, 0.66), preto);
      corpo.position.y = 0.39; corpo.castShadow = true;
      const topo = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.58), grafite);
      topo.position.y = 0.82;
      const painel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.03), basic("#123524"));
      painel.position.set(0, 0.66, -0.34);
      A.add(corpo, topo, painel);
      for (let i = 0; i < 3; i++) {
        const led = new THREE.Mesh(new THREE.CircleGeometry(0.022, 10), basic("#39ff88"));
        led.position.set(-0.12 + i * 0.12, 0.66, -0.36); led.rotation.y = Math.PI; A.add(led);
      }
      const gaveta = new THREE.Group();
      const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.34, 0.52), grafite);
      caixa.position.set(0, 0.24, -0.1); caixa.castShadow = true;
      const frente = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.05), preto);
      frente.position.set(0, 0.26, -0.38);
      const alca = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.07), mat("#d93a2b"));
      alca.position.set(0, 0.34, -0.44);
      gaveta.add(caixa, frente, alca);
      for (let i = 0; i < 14; i++) {
        const fry = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.34, 0.095), mat("#f7c948"));
        fry.position.set(-0.2 + (i % 5) * 0.1, 0.48, -0.24 + Math.floor(i / 5) * 0.12);
        fry.rotation.set((i % 3 - 1) * 0.35, i * 0.7, (i % 4 - 1.5) * 0.3);
        fry.castShadow = true; fry.name = "fry"; gaveta.add(fry);
      }
      A.add(gaveta);
      this.partes.gaveta = gaveta;
      A.position.set(0.85, 0.95, 1.78);
    } else if (cfg.ajudante === "aspirador") {
      // vertical com fio: corpo comprido, reservatorio transparente, pe com escova, cabo
      const corpo = new THREE.Mesh(cyl(0.13, 0.16, 0.85, 18), mat("#d93a2b"));
      corpo.position.y = 0.55; corpo.castShadow = true;
      const reserv = new THREE.Mesh(cyl(0.15, 0.13, 0.42, 18),
        new THREE.MeshLambertMaterial({ color: "#bfe3f5", transparent: true, opacity: 0.55 }));
      reserv.position.y = 0.42;
      const pe = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.3), grafite);
      pe.position.set(0, 0.07, -0.08); pe.castShadow = true;
      const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 10), grafite);
      cabo.position.y = 1.62;
      const alca = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 8, 18, Math.PI), grafite);
      alca.position.y = 1.9;
      A.add(corpo, reserv, pe, cabo, alca);
      A.rotation.z = 0.1;
      A.position.set(0.85, 0, 0.75);
      // particulas sendo sugadas para o pe
      for (let i = 0; i < 20; i++) {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), basic("#cfc8b8"));
        this.particulas.push(d); this.root.add(d);
      }
    } else if (cfg.ajudante === "ventilador") {
      const base = new THREE.Mesh(cyl(0.3, 0.36, 0.09, 20), grafite);
      const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.0, 10), grafite);
      haste.position.y = 0.55;
      A.add(base, haste);
      const cabeca = new THREE.Group();
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.035, 10, 36), mat("#cfd8dc"));
      cabeca.add(aro);
      const helices = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const pa = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), mat("#bfe3f5"));
        pa.scale.set(0.55, 1, 0.12);
        const piv = new THREE.Group();
        pa.position.y = 0.24; piv.add(pa); piv.rotation.z = (i * Math.PI * 2) / 3;
        helices.add(piv);
      }
      const centro = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), grafite);
      cabeca.add(helices, centro);
      cabeca.position.y = 1.35;
      A.add(cabeca);
      this.partes.helices = helices; this.partes.cabecaVent = cabeca;
      A.position.set(0.95, 0, 0.9);
      for (let i = 0; i < 16; i++) {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6),
          new THREE.MeshBasicMaterial({ color: "#bfe3f5", transparent: true, opacity: 0.7, depthWrite: false }));
        this.particulas.push(d); this.root.add(d);
      }
    } else if (cfg.ajudante === "luminaria") {
      const base = new THREE.Mesh(cyl(0.24, 0.3, 0.08, 18), grafite);
      const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 10), grafite);
      haste.position.y = 0.68;
      const cupula = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.42, 22, 1, true),
        twoTone(new THREE.MeshLambertMaterial({ color: "#f7c948", side: THREE.DoubleSide, emissive: "#8a5a08" })));
      cupula.position.y = 1.5;
      const bulbo = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), basic("#fff3b0"));
      bulbo.position.y = 1.38; bulbo.name = "bulbo";
      A.add(base, haste, cupula, bulbo);
      this.partes.bulbo = bulbo;
      A.position.set(0.95, 0, 0.95);
    } else { // caixa-organizadora
      const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 0.62), mat("#0ea5a4"));
      caixa.position.y = 0.28; caixa.castShadow = true;
      const faixa = new THREE.Mesh(new THREE.BoxGeometry(0.87, 0.1, 0.64), mat("#ffd23c"));
      faixa.position.y = 0.5;
      A.add(caixa, faixa);
      const tampa = new THREE.Group();
      const tampaMesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.66), mat("#0b7c7b"));
      tampaMesh.position.set(0, 0.04, 0.33);
      tampa.add(tampaMesh);
      tampa.position.set(0, 0.56, -0.33);
      A.add(tampa);
      this.partes.tampa = tampa;
      for (let i = 0; i < 8; i++) {
        const bola = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 9),
          mat(["#e86a3c", "#ffd23c", "#e85d8a", "#5b8def", "#7ac74f"][i % 5]));
        bola.name = "bola"; bola.position.set(-0.25 + (i % 4) * 0.17, 0.62, -0.12 + Math.floor(i / 4) * 0.24);
        A.add(bola);
      }
      A.position.set(0.9, 0, 0.9);
    }
    // vapor/brilho generico da resolucao
    const vaporMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.18, depthWrite: false });
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), vaporMat.clone());
      this.vapor.push(s); this.root.add(s);
    }
  }

  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(cena: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const p = this.p, t = f / 30, cfg = p.config, fase = faseAt(p, cena);
    const antesDoAjudante = ["causa", "problema", "falha"].includes(fase);
    const light = lightAt(p, cena), L = LIGHTS[light];
    const amanhecer = amanhecerAt(p, t); // 0 noite .. 1 manha (molde 1 min)
    const noite = 1 - amanhecer;
    const c = camAt(p, cena, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.1; cam.far = 80; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look);
    cam.layers.enable(NOINK);
    // AMBIENTE VIVO (pedido 23/12): bater/escorregar/teste faz TUDO tremer
    // junto (mesa, objetos, cenario), decaindo em 7 quadros. Camera fica:
    // quem se move e o ambiente, igual bater na mesa de verdade.
    const impactos = cfg.cenas.length === 12
      ? [p.limites[0] + 1.2, p.limites[0] + 2.6, p.limites[0] + 4.0] // marteladas do Fred
      : [tempoPalavra(p, "escorregava", -9) + 0.35, tempoPalavra(p, "escorreguei", -9) + 0.35,
         tempoPalavra(p, "teste", -9), tempoPalavra(p, "fugiram", -9)];
    let tremeAmb = 0;
    for (const k of impactos) {
      const n = Math.round((t - k) * 30);
      if (n >= 0 && n < 9) tremeAmb = Math.max(tremeAmb, (1 - n / 9) * (n % 2 ? -1 : 1));
    }
    this.root.position.set(tremeAmb * 0.014, Math.abs(tremeAmb) * 0.01, 0);
    this.root.rotation.z = tremeAmb * 0.004;
    // trem correndo + passaro voando: rua/vila/cidade e cenas de dia
    const aoArLivre = cfg.cenas.length === 12 && [3, 8].includes(cena); // vila/cidade
    this.trem.visible = cfg.cenas.length === 12 ? [3, 8].includes(cena) : false;
    if (this.trem.visible) atualizarTrem(this.trem, t);
    this.passaro.visible = aoArLivre && amanhecer > 0.35;
    if (this.passaro.visible) atualizarPassaro(this.passaro, t);
    // LABS: objeto cruzando a lente mascara o corte seco da troca de cena
    const lente = transicaoLente(p, f);
    this.lente.visible = lente.ativa;
    if (lente.ativa) {
      const frente = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
      const direita = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
      this.lente.position.copy(cam.position)
        .addScaledVector(frente, 1.25)
        .addScaledVector(direita, lente.direcao * (lente.progresso - 0.5) * 2.3);
      this.lente.position.y -= 0.15;
      this.lente.quaternion.copy(cam.quaternion);
    }
    // LABS: algo vivo em toda cena (poeira de luz, planta, passarinho)
    for (const d of this.poeiraLuz) {
      const u = d.userData;
      d.position.set(u.x + Math.sin(t * 0.35 + u.fase) * 0.16,
        0.4 + ((u.y + t * 0.045) % 2.4), u.z + Math.cos(t * 0.28 + u.fase) * 0.1);
    }
    for (const folha of this.folhasFrente)
      folha.rotation.z = folha.userData.rot0 + Math.sin(t * 1.6 + folha.userData.fase) * 0.05;
    if (cfg.cenas.length !== 12) {
      const sill = cfg.cenario === "sala" ? { x: 0.85, y: 1.66 } : cfg.cenario === "quarto" ? { x: 0.45, y: 1.73 } : { x: 0.05, y: 1.6 };
      this.passaroJanela.visible = amanhecer > 0.25;
      this.passaroJanela.position.set(sill.x + Math.sin(t * 0.7) * 0.2,
        sill.y + Math.abs(Math.sin(t * 2.6)) * 0.05, 2.0);
      this.passaroJanela.rotation.y = Math.cos(t * 0.7) > 0 ? 0 : Math.PI;
      const batida = Math.sin(t * 13) * 0.5;
      this.passaroJanela.traverse((o) => {
        if (o.name === "asaE") o.rotation.x = batida;
        if (o.name === "asaD") o.rotation.x = -batida;
      });
    }
    // linhas de velocidade: escorregao/tropeco/corrida e sacudida do cesto
    const correndo = (cfg.cenas.length !== 12 && ["problema", "falha"].includes(fase)
      && ["escorregar", "tropecar"].includes(cfg.problema))
      || (cfg.cenas.length === 12 && cena === 11);
    this.linhasVel.visible = correndo;
    if (correndo) atualizarLinhasVelocidade(this.linhasVel, t, 1);
    const misturaCor = (noiteCor: string, diaCor: string) =>
      new THREE.Color(noiteCor).lerp(new THREE.Color(diaCor), amanhecer);
    this.hemi.color.copy(misturaCor("#8fa3d9", L.sky));
    this.hemi.groundColor.copy(misturaCor("#4a3b33", L.ground));
    this.hemi.intensity = L.hemiI * (0.55 + 0.45 * amanhecer);
    this.sun.color.copy(misturaCor("#ffb36b", L.sunCol)); // luz quente da luminaria a noite
    this.sun.intensity = L.sunI * (0.5 + 0.5 * amanhecer);
    this.sun.position.copy(focus).add(new THREE.Vector3(3.5, 8, -4.5)); this.sun.shadow.radius = 4;
    this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 40; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias;
    TONE.uLitCol.value.set(L.lit[0] * (0.62 + 0.38 * amanhecer), L.lit[1] * (0.58 + 0.42 * amanhecer), L.lit[2] * (0.72 + 0.28 * amanhecer)); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term;
    TONE.uBounce.value.set(...LOOK[light].bounce); TONE.uSat.value = LOOK[light].sat;
    CHAR.uCharTint.value.set(L.charTint[0] * (0.82 + 0.18 * amanhecer), L.charTint[1] * (0.78 + 0.22 * amanhecer), L.charTint[2] * (0.95 + 0.05 * amanhecer)); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const escuro = cfg.causa === "escuro" && antesDoAjudante;
    const fogCor = escuro ? "#241a30" : "#" + misturaCor("#4a4066", "#f3e2b8").getHexString();
    untone(fogCor, this.fog.color);
    scene.fog = this.fog;
    scene.background = untone(escuro ? "#1d1626" : (cfg.cenas.length === 12 && [3, 8].includes(cena) ? "#19b5e6" : "#" + misturaCor("#3a3458", "#f7e8c4").getHexString())); // fundo casa com o ceu da vila/cidade
    if (this.janela) (this.janela.material as THREE.MeshBasicMaterial).color.set(escuro ? "#5a6da8" : "#ffffff");
    if (this.janelaNoite) (this.janelaNoite.material as THREE.MeshBasicMaterial).opacity = escuro ? 1 : noite;
    if (this.janelaAmanhecer) (this.janelaAmanhecer.material as THREE.MeshBasicMaterial).opacity =
      Math.sin(amanhecer * Math.PI) * 0.32; // sol nascendo tinge a janela
    if (this.lampada) (this.lampada.material as THREE.MeshLambertMaterial).emissive.set(
      noite > 0.45 ? "#c07f18" : noite > 0.12 ? "#7a5210" : "#3a2c08"); // luminaria acesa a noite, apaga de manha
    // janela abre NA palavra "fugiram": folhas para os lados, cortinas recolhem
    const fugiram = tempoPalavra(p, "fugiram", p.palavras.paz - 1.4);
    const abertura = cfg.ajudante !== "aspirador" && ["prova", "virada", "fecho"].includes(fase)
      ? smooth((t - (fugiram - 0.5)) / 1.0) : 0;
    for (const nome of ["cortinaE", "cortinaD", "amarraE", "amarraD"]) {
      const parte = this.partes[nome];
      if (parte) {
        parte.position.x = parte.userData.x0 + parte.userData.lado * abertura * 0.22;
        if (nome.startsWith("cortina")) {
          parte.scale.x = 1 - abertura * 0.35;
          parte.rotation.z = Math.sin(t * 2.2 + parte.userData.lado) * 0.025 * (0.3 + abertura);
        }
      }
    }
    for (const nome of ["janelaFolhaE", "janelaFolhaD"]) {
      const folha = this.partes[nome];
      if (folha) folha.position.x = folha.userData.x0 + folha.userData.lado * abertura * (folha.userData.via ?? 0.95);
    }

    // ---- molde inventor: liga o cenario da cena, ajudante nas cenas 7-12 ----
    if (cfg.cenas.length === 12) {
      const cenCena = cfg.cenas[cena - 1]?.cenario ?? "cozinha-moderna";
      for (const [nome, g] of Object.entries(this.setsInventor)) g.visible = nome === cenCena;
      const carro = this.setsInventor["cidade"]?.getObjectByName("carroCidade");
      if (carro) { // atravessa a rua atras da multidao, roda gira com a velocidade
        const u = ((t * 0.14) % 1 + 1) % 1;
        carro.position.x = -3.6 + u * 7.2;
        carro.position.y = 0.03 + Math.abs(Math.sin(t * 18)) * 0.008; // tremidinha do asfalto
        carro.traverse((o) => { if (o.name === "rodaCarro") o.rotation.z = -carro.position.x / 0.21; });
      }
      const fogo = this.setsInventor["vila"]?.getObjectByName("fogoVila");
      if (fogo) fogo.scale.set(1 + Math.sin(t * 11) * 0.12, 1 + Math.sin(t * 13) * 0.18, 1);
      const mostra = cena >= 7;
      this.ajudante.visible = mostra;
      // posicao/escala por cena, sempre inteiro no quadro e com batatas visiveis
      const POS: Record<number, [number, number, number, number, number]> = {
        // cena: [x, y, z, escala, abertura da gaveta]
        7: [0.52, 0.97, 1.85, 1.28, 0.85],   // prototipo grande na bancada, gaveta aberta
        8: [0.75, 0.65, 1.95, 0.78, 0.35],   // dentro da vitrine, na prateleira
        9: [0.62, 0.97, 1.85, 0.95, 0.95],   // cesto lotado aberto
        10: [0.68, 0.97, 1.9, 0.9, 0.4],
        11: [0.82, 0.97, 1.9, 0.88, 0.25],
        12: [-0.98, 0.97, 1.9, 0.8, 0.6],    // na bancada, atras da familia
      };
      const [ax, ay, az, escala, abre] = POS[cena] ?? [0.62, 0.97, 1.85, 0.95, 0.6];
      this.ajudante.scale.setScalar(escala);
      this.ajudante.position.set(ax, ay, az);
      if (this.partes.gaveta) {
        this.partes.gaveta.position.z = -abre * 0.42;
        this.partes.gaveta.traverse((o) => { if (o.name === "fry") o.visible = true; }); // batatas SEMPRE visiveis
      }
      this.vapor.forEach((v, i) => {
        v.visible = cena === 7 || cena === 12;
        if (!v.visible) return;
        const u = ((t * 0.55 + i / this.vapor.length) % 1 + 1) % 1;
        v.position.set(ax + Math.sin(i * 2.7 + t) * 0.14, ay + escala * 0.95 + u * 0.6, az - 0.35);
        v.scale.setScalar(0.5 + u * 1.1);
        (v.material as THREE.MeshBasicMaterial).opacity = 0.15 * (1 - u);
      });
    }

    // ---- causa em acao (cenas 1-2) ----
    const causaAtiva = antesDoAjudante;
    if (cfg.causa === "frigideira") {
      const frig = this.partes.frigideira;
      const espirrou = tempoPalavra(p, "espirrou", p.limites[0] + 4.4);
      const testeFrig = tempoPalavra(p, "frigideira", p.palavras.resolve + 1.4, 2);
      const fritando = fase === "causa" && t < espirrou + 2.2;
      const teste = fase === "prova" && t >= testeFrig - 0.07 && t < tempoPalavra(p, "ajudante", testeFrig + 2.4, 2);
      if (frig) { // sacode segurando o cabo; para quando ele recua / no teste volta a espirrar
        const ativo = fritando || teste;
        frig.rotation.z = ativo ? Math.sin(t * 7) * 0.055 : 0;
        frig.position.y = 1.06 + (ativo ? Math.sin(t * 7) * 0.02 : 0);
        frig.visible = fase !== "ajudante";
      }
      this.gotas.forEach((d, i) => {
        // oleo so espirra DEPOIS da palavra "espirrou" (e de novo no teste)
        d.visible = (fase === "causa" && t >= espirrou - 0.07) || teste;
        if (!d.visible) return;
        const u = ((t * 1.9 + i / this.gotas.length) % 1 + 1) % 1;
        const a = i * 2.4;
        d.position.set(-1.65 + Math.cos(a) * 0.62 * u, 1.22 + Math.sin(u * Math.PI) * (0.42 + (i % 4) * 0.1), 1.55 + Math.sin(a) * 0.45 * u);
        d.scale.setScalar(1.2 - u * 0.45);
      });
      const poca = this.partes.poca as THREE.Mesh | undefined;
      if (poca) {
        // poca nasce do espirro, DOBRA na palavra "dobrou", some na cozinha limpa
        const nasce = smooth((t - espirrou) / 2.4);
        const dobrou = tempoPalavra(p, "dobrou", (p.palavras.falha ?? t) + 5.5);
        const dobra = 1 + smooth((t - (dobrou - 0.07)) / 1.4) * 0.85;
        const limpa = tempoPalavra(p, "limpa", p.palavras.paz + 1.4);
        const some = fase === "virada" || fase === "fecho" ? 1 - smooth((t - (limpa - 0.4)) / 1.2) : 1;
        const op = 0.82 * nasce * some;
        (poca.material as THREE.MeshBasicMaterial).opacity = op;
        poca.visible = op > 0.02;
        poca.scale.set((0.45 + nasce * 0.75) * dobra, 1, (0.32 + nasce * 0.5) * dobra);
      }
    } else if (cfg.causa === "vassoura") {
      const vas = this.partes.vassoura;
      if (vas) vas.rotation.z = fase === "causa" ? Math.sin(t * 6.5) * 0.22 : 0.5;
      if (vas) vas.position.x = fase === "causa" ? -0.95 + Math.sin(t * 6.5) * 0.14 : -0.7;
      this.gotas.forEach((d, i) => {
        d.visible = antesDoAjudante;
        if (!d.visible) return;
        const u = ((t * 0.8 + i / this.gotas.length) % 1 + 1) % 1;
        const a = i * 2.1;
        d.position.set(-1.25 + Math.cos(a) * 0.55 * u, 0.15 + u * (0.9 + (i % 3) * 0.3), 0.65 + Math.sin(a) * 0.4 * u);
        d.scale.setScalar(0.7 + u * 1.6);
        (d.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - u * 0.7);
      });
    }

    // ---- ajudante: entra cena 3, trabalha cena 4 ----
    const chamou = tempoPalavra(p, "chamei", p.palavras.ajudante - 0.5);
    const entra = antesDoAjudante ? 0 : fase === "ajudante" ? smooth((t - (chamou - 0.07)) / 0.9) : 1;
    if (cfg.cenas.length !== 12) this.ajudante.visible = entra > 0;
    const baseX = cfg.ajudante === "airfryer" ? 0.85 : 0.9;
    const baseY = cfg.ajudante === "airfryer" ? 0.95 : 0;
    const baseZ = cfg.ajudante === "airfryer" ? 1.78 : cfg.ajudante === "aspirador" ? 0.75 : 0.92;
    if (cfg.cenas.length !== 12)
      this.ajudante.position.set(baseX + (1 - entra) * 2.6, baseY + Math.sin(entra * Math.PI) * 0.12, baseZ);
    const batatinhas = tempoPalavra(p, "batatinhas", p.palavras.resolve + 4.2, 2);
    const trabalha = ["prova", "virada", "fecho"].includes(fase) ? smooth((t - (batatinhas - 0.5)) / 0.7) : 0;
    if (cfg.cenas.length !== 12 && cfg.ajudante === "airfryer" && this.partes.gaveta) {
      // gaveta abre NA palavra "gaveta" (apresentacao), fecha p/ trabalhar e
      // reabre com batatinhas douradas na palavra "batatinhas" da prova
      const gavetaPalavra = tempoPalavra(p, "gaveta", chamou + 2.8);
      const apresenta = fase === "ajudante" ? smooth((t - (gavetaPalavra - 0.07)) / 0.6) * (1 - smooth((t - (gavetaPalavra + 2.2)) / 0.6)) : 0;
      const aberturaGaveta = Math.max(apresenta * 0.75, trabalha);
      this.partes.gaveta.position.z = -aberturaGaveta * 0.42;
      this.partes.gaveta.traverse((o) => { if (o.name === "fry") o.visible = trabalha > 0.25; });
    }
    if (cfg.ajudante === "aspirador") {
      this.ajudante.rotation.z = 0.1 + (fase === "prova" ? Math.sin(t * 3.2) * 0.09 : 0);
      this.ajudante.position.x = baseX + (1 - entra) * 2.6 + (fase === "prova" ? Math.sin(t * 1.6) * 0.22 : 0);
      this.particulas.forEach((d, i) => {
        d.visible = fase === "prova";
        if (!d.visible) return;
        const u = ((t * 1.4 + i / this.particulas.length) % 1 + 1) % 1;
        const a = i * 2.7;
        d.position.set(
          this.ajudante.position.x + Math.cos(a) * (1.1 - u * 1.05),
          0.12 + Math.sin(u * Math.PI) * 0.3,
          0.62 + Math.sin(a) * (0.7 - u * 0.62));
        d.scale.setScalar(1 - u * 0.5);
      });
    }
    if (cfg.ajudante === "ventilador") {
      if (this.partes.helices) this.partes.helices.rotation.z -= (trabalha > 0 ? 0.85 : 0.06);
      if (this.partes.cabecaVent) this.partes.cabecaVent.rotation.y = trabalha > 0 ? Math.sin(t * 1.8) * 0.5 : 0;
      this.particulas.forEach((d, i) => {
        d.visible = fase === "prova";
        if (!d.visible) return;
        const u = ((t * 1.1 + i / this.particulas.length) % 1 + 1) % 1;
        d.position.set(0.95 - u * 2.4, 1.35 + Math.sin(i * 2.3 + t * 4) * 0.3, 0.92 - u * 0.5);
      });
    }
    if (cfg.ajudante === "luminaria" && this.partes.bulbo) {
      const acesa = !antesDoAjudante;
      (this.partes.bulbo as THREE.Mesh).scale.setScalar(acesa ? 1 + Math.sin(t * 6) * 0.08 : 0.8);
      ((this.partes.bulbo as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(acesa ? "#fff3b0" : "#8a8578");
    }
    if (cfg.ajudante === "caixa-organizadora" && this.partes.tampa) {
      this.partes.tampa.rotation.x = -trabalha * 1.9;
      this.ajudante.traverse((o) => {
        if (o.name === "bola") o.position.y = 0.62 + Math.abs(Math.sin(t * 6 + o.position.x * 9)) * 0.1 * trabalha;
      });
    }
    // vapor da resolucao (airfryer) / brilho generico
    this.vapor.forEach((s, i) => {
      s.visible = cfg.cenas.length !== 12 && cfg.ajudante === "airfryer" && trabalha > 0.4;
      if (!s.visible) return;
      const u = ((t * 0.55 + i / this.vapor.length) % 1 + 1) % 1;
      s.position.set(baseX + Math.sin(i * 2.7 + t) * 0.14, 1.55 + u * 0.75, 1.35);
      s.scale.setScalar(0.6 + u * 1.5);
      (s.material as THREE.MeshBasicMaterial).opacity = 0.18 * (1 - u);
    });

    // ---- elenco ----
    const st = stage(p, cena, t);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    const usados3d = new Set<Personagem3D>();
    for (const pl of st.places) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(pl.x, pl.y + 1.1, pl.z), 3.5))) continue;
      if (pl.ator3d) { // boneco 3D com volume e sombra (padrao Santos Dumont)
        const lista = (this.bonecos[pl.ator3d.quem] ??= []);
        let boneco = lista.find((b) => !usados3d.has(b));
        if (!boneco) { boneco = new Personagem3D(pl.ator3d.quem as Quem); lista.push(boneco); this.root.add(boneco.root); }
        usados3d.add(boneco);
        boneco.root.visible = true;
        boneco.root.position.set(pl.x, pl.y, pl.z);
        boneco.root.scale.setScalar(pl.scale ?? 1);
        boneco.pose(pl.ator3d.pose);
        continue;
      }
      const a = this.actor(ai++);
      const [w, h, k] = pl.size ?? [1080, 1800, 1.8];
      a.r = this.pool.req(pl.key, w, h, k, pl.draw);
      a.mesh.visible = true;
      a.mesh.position.set(pl.x, pl.y, pl.z);
      a.mesh.rotation.set(0, Math.atan2(cam.position.x - pl.x, cam.position.z - pl.z), 0);
      a.mesh.scale.setScalar(pl.scale ?? 1);
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    for (const lista of Object.values(this.bonecos)) for (const b of lista) if (!usados3d.has(b)) b.root.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const pl of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(pl.x, pl.y, pl.z), Math.max(pl.w, pl.h)))) continue;
      const e = this.fx(fi++);
      e.r = this.pool.req(pl.key, pl.cw, pl.ch, 1, pl.draw);
      e.use(!!pl.soft);
      e.mesh.visible = true;
      e.mesh.position.set(pl.x, pl.y, pl.z);
      if (pl.flat) e.mesh.rotation.set(-Math.PI / 2, 0, pl.rot ?? 0);
      else { e.mesh.quaternion.copy(cam.quaternion); e.mesh.rotateZ(pl.rot ?? 0); }
      e.mesh.scale.set(pl.w, pl.h, 1);
      fused.push(e);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e of fused) e.bind();
    return focus;
  }
}
export { clamp01 };
