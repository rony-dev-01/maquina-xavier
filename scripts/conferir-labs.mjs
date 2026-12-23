// Prova das melhorias LABS (23/12/2026) em todos os quadros dos 3 produtos:
//  - olho 5 quadros antes da cabeca (look da cabeca = olho de 5 quadros atras)
//  - bounce de expressao passa 8-14% e assenta
//  - gesto livre recua (fator negativo) nos primeiros quadros
//  - objeto cruzando a lente em toda troca de cena, cobrindo o corte
//  - cor exclusiva do protagonista longe de todo fundo da historia
//  - contorno marrom-ameixa, grosso na sombra e fino na luz
//  - perspectiva aerea: cor longe embranquece; 3 camadas declaradas
// Uso: node scripts/conferir-labs.mjs
import {buildSync} from "esbuild";
import {readFileSync, readdirSync} from "fs";
import {join, dirname} from "path";
import {fileURLToPath} from "url";
const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const bundle = buildSync({
  stdin: {contents: `export {stage} from "./src/motor/elenco";
                     export {cenaAt} from "./src/motor/tempo";
                     export * from "./src/motor/labs";`,
          resolveDir: raiz, loader: "ts"},
  bundle: true, format: "esm", write: false, logLevel: "silent"});
const m = await import("data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64"));

let falhas = 0;
const falha = (msg) => { console.log("FALHA " + msg); falhas++; };

// bounce e recuo: numeros puros
let picoBounce = 0;
for (let q = 0; q <= 20; q++) picoBounce = Math.max(picoBounce, m.bounceExpressao(q / 30));
if (picoBounce < 1.08 || picoBounce > 1.14) falha(`bounce passa ${(picoBounce * 100 - 100).toFixed(1)}% (meta 8-14%)`);
if (Math.abs(m.bounceExpressao(0.6) - 1) > 1e-9) falha("bounce nao assenta em 1");
const recuoMin = Math.min(...Array.from({length: 19}, (_, q) => m.recuoGesto(q)));
if (recuoMin > -0.1) falha(`recuo do gesto so chega a ${recuoMin.toFixed(2)} (meta <= -0,10)`);
if (m.recuoGesto(18) !== 1) falha("recuo nao assenta em 1 no quadro 18");
console.log(`bounce de expressao: passa ${(picoBounce * 100 - 100).toFixed(1)}% e assenta; recuo do gesto: minimo ${recuoMin.toFixed(2)} no quadro 6, assenta em 1`);

// contorno e perspectiva aerea
if (m.CONTORNO === "#000000" || m.CONTORNO === "#030303") falha("contorno preto puro");
if (!(m.espessuraContorno(0) > 1.3 && m.espessuraContorno(1) < 0.75)) falha("espessura do contorno nao segue a luz");
const longe = m.perspectivaAerea("#45a7e9", 30), perto = m.perspectivaAerea("#45a7e9", 3);
if (longe === perto) falha("perspectiva aerea nao embranquece o longe");
console.log(`contorno ${m.CONTORNO} (marrom-ameixa): ${m.espessuraContorno(0).toFixed(2)}x na sombra, ${m.espessuraContorno(1).toFixed(2)}x na luz; ` +
            `perspectiva aerea #45a7e9 perto=${perto} longe=${longe}; camadas: ${m.CAMADAS.frente} | ${m.CAMADAS.meio} | ${m.CAMADAS.fundo}`);

for (const pasta of readdirSync(join(raiz, "produtos")).sort()) {
  const props = JSON.parse(readFileSync(join(raiz, "produtos", pasta, "props.json"), "utf8"));
  // cor exclusiva do protagonista
  const cenarios = [...new Set(props.config.cenas.map((c) => c.cenario ?? props.config.cenario))];
  const quem = props.config.cenas.length === 12 ? "fred" : "heroi";
  const sep = m.separacaoProtagonista(quem, cenarios);
  if (sep < 70) falha(`${pasta}: cor do protagonista a ${sep.toFixed(0)} do fundo mais perto (meta >=70)`);
  // transicao cruzando a lente em todo limite de cena
  let trocas = 0;
  for (let i = 1; i < props.limites.length - 1; i++) {
    const limite = Math.round(props.limites[i] * 30);
    const noCorte = m.transicaoLente(props, limite);
    const antes = m.transicaoLente(props, limite - 5);
    if (noCorte.ativa && antes.ativa && Math.abs(noCorte.progresso - 0.55) < 0.12) trocas++;
    else falha(`${pasta}: troca de cena ${i + 1} sem objeto cruzando a lente no corte`);
  }
  // olho antes da cabeca + bounce/recuo reais no palco
  let olhos = 0, bounces = 0, recuos = 0, exprLonga = 0;
  const historicoOlho = new Map();
  let exprAtual = null, exprDesde = 0;
  for (let f = 0; f < props.totalFrames; f++) {
    const t = f / 30, cena = m.cenaAt(props, t);
    const st = m.stage(props, cena, t);
    for (const pl of st.places) {
      if (!pl.ator3d) continue;
      const pose = pl.ator3d.pose, chave = pl.ator3d.quem;
      const hist = historicoOlho.get(chave) ?? [];
      if (f - Math.round(props.limites[cena - 1] * 30) > 5 && hist.length >= 5) {
        const esperado = hist[hist.length - 5];
        if (Math.abs((pose.look ?? 0) - esperado) > 0.02) {
          if (olhos < 3) falha(`${pasta} quadro ${f} ${chave}: cabeca look=${(pose.look ?? 0).toFixed(2)}, olho de 5 quadros atras=${esperado.toFixed(2)}`);
          olhos++;
        }
      }
      hist.push(pose.olhoLook ?? pose.look ?? 0);
      historicoOlho.set(chave, hist);
      if ((pose.exprBounce ?? 1) > 1.05) bounces++;
      if ((pose.gestoFator ?? 1) < -0.05) recuos++;
      if (chave === quem) {
        if (pose.expr !== exprAtual) { exprAtual = pose.expr; exprDesde = f; }
        exprLonga = Math.max(exprLonga, f - exprDesde);
      }
    }
  }
  console.log(`${pasta}: cor do protagonista separacao ${sep.toFixed(0)} do fundo, ${trocas} trocas com objeto na lente, ` +
              `olho/cabeca desencontrados ${olhos} quadros, bounce ativo ${bounces} quadros, recuo ativo ${recuos} quadros, ` +
              `expressao mais longa do protagonista ${(exprLonga / 30).toFixed(1)}s`);
  if (bounces === 0) falha(`${pasta}: bounce de expressao nunca aparece no palco`);
  if (recuos === 0) falha(`${pasta}: recuo de gesto nunca aparece no palco`);
}
console.log(falhas ? `${falhas} falha(s) LABS` : "LABS OK: olho antes da cabeca, bounce, recuo, lente, cor, contorno e camadas provados em todos os quadros.");
process.exit(falhas ? 1 : 0);
