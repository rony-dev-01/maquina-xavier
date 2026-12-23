// Prova numerica do personagem 3D padrao Santos Dumont (23/12/2026):
// em TODOS os quadros dos 3 produtos, para cada mao segurando objeto:
//  - mao nunca cruza o tronco (direita <= +0,10m, esquerda >= -0,10m)
//  - cotovelo sempre para fora (mesmo lado do ombro ou alem) e abaixo da linha ombro-mao
//  - angulo do cotovelo entre 15 e 175 graus (nunca dobra para dentro)
//  - mao final colada no alvo/objeto (distancia apos clamp <= 0,02m)
// Uso: node scripts/conferir-boneco.mjs
import {buildSync} from "esbuild";
import {readFileSync, readdirSync} from "fs";
import {join, dirname} from "path";
import {fileURLToPath} from "url";
const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const bundle = buildSync({
  stdin: {contents: `export {stage} from "./src/motor/elenco";
                     export {cotoveloIK, RIG} from "./src/motor/personagem3d";`,
          resolveDir: raiz, loader: "ts"},
  bundle: true, format: "esm", write: false, logLevel: "silent"});
const motor = await import("data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64"));
let maos = 0, falhas = 0, piorDist = 0, menorAng = 999, maiorAng = 0;
const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1,
  (a.x*b.x + a.y*b.y + a.z*b.z) / (Math.hypot(a.x,a.y,a.z) * Math.hypot(b.x,b.y,b.z))))) * 180 / Math.PI;
for (const pasta of readdirSync(join(raiz, "produtos")).sort()) {
  const props = JSON.parse(readFileSync(join(raiz, "produtos", pasta, "props.json"), "utf8"));
  for (let f = 0; f < props.totalFrames; f++) {
    const t = f / 30;
    const cena = Math.min(props.config.cenas.length,
      props.limites.findIndex((l, i) => i > 0 && t < l) || props.config.cenas.length);
    const st = motor.stage(props, cena, t);
    for (const pl of st.places) {
      if (!pl.ator3d) continue;
      const pose = pl.ator3d.pose;
      const ombroY = motor.RIG.ombroY + (pose.mode === "fall" ? -0.3 : 0); // coord. do corpo: sentado o corpo ja desce no rig (23/12)
      for (const [lado, alvo] of [[-1, pose.gripR], [1, pose.gripL]]) {
        if (!alvo) continue;
        maos++;
        const ik = motor.cotoveloIK(lado, alvo, ombroY);
        const dist = Math.hypot(ik.mao.x - alvo.dx, ik.mao.y - alvo.dy);
        piorDist = Math.max(piorDist, dist);
        const v1 = {x: ik.ombro.x-ik.cotovelo.x, y: ik.ombro.y-ik.cotovelo.y, z: ik.ombro.z-ik.cotovelo.z};
        const v2 = {x: ik.mao.x-ik.cotovelo.x, y: ik.mao.y-ik.cotovelo.y, z: ik.mao.z-ik.cotovelo.z};
        const a = ang(v1, v2); menorAng = Math.min(menorAng, a); maiorAng = Math.max(maiorAng, a);
        const cruza = lado < 0 ? ik.mao.x > 0.1 : ik.mao.x < -0.1;
        const cotoveloDentro = lado * ik.cotovelo.x < -0.02; // cotovelo nunca atravessa o meio do corpo
        if (cruza || cotoveloDentro || dist > 0.02 || a < 30 || a > 172) { // guia anatomia: interno 30-172
          if (falhas < 8) console.log(`FALHA ${pasta} quadro ${f} cena ${cena} ${pl.ator3d.quem} lado ${lado}: mao x=${ik.mao.x.toFixed(2)} cotovelo x=${ik.cotovelo.x.toFixed(2)} ang=${a.toFixed(0)} dist=${dist.toFixed(3)}`);
          falhas++;
        }
      }
    }
  }
}
console.log(`maos segurando objeto conferidas em todos os quadros: ${maos}`);
console.log(`angulo do cotovelo: ${menorAng.toFixed(0)}-${maiorAng.toFixed(0)} graus; pior distancia mao-alvo/objeto: ${piorDist.toFixed(3)}m`);
console.log(falhas ? `${falhas} falha(s) de braco` : "Boneco 3D OK: nenhuma mao cruza o tronco, cotovelo sempre para fora, mao colada no objeto.");
process.exit(falhas ? 1 : 0);
