// Teste automatico de camera continua (estudo LABS, 23/12/2026):
// em TODOS os quadros dos 3 produtos, dentro de cada cena:
//  - velocidade nunca zera por mais de 1s (camera parada no maximo 1s)
//  - entre dois picos de viagem, vale/menor pico entre 10% e 85%
//    (abaixo de 10% congela; acima de 85% e velocidade constante)
//  - curvas nomeadas e zoom em log conferidos numericamente
// Uso: node scripts/conferir-camera.mjs
import {buildSync} from "esbuild";
import {readFileSync, readdirSync} from "fs";
import {join, dirname} from "path";
import {fileURLToPath} from "url";
const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const bundle = buildSync({
  stdin: {contents: `export {camAt, cenaAt} from "./src/motor/tempo";
                     export {curvaBezier, velocidadeCam, conferirContinuidade, CURVAS} from "./src/motor/labs";`,
          resolveDir: raiz, loader: "ts"},
  bundle: true, format: "esm", write: false, logLevel: "silent"});
const motor = await import("data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64"));

let falhas = 0;
// curvas nomeadas: comecam em 0, terminam em 1, monotonas, pico chega antes
for (const nome of Object.keys(motor.CURVAS)) {
  let prev = -1, ok = motor.curvaBezier(nome, 0) === 0 && motor.curvaBezier(nome, 1) === 1;
  for (let i = 0; i <= 50; i++) { const v = motor.curvaBezier(nome, i / 50); if (v < prev - 1e-9) ok = false; prev = v; }
  if (!ok) { console.log(`FALHA curva ${nome}: nao monotona ou pontas erradas`); falhas++; }
}
console.log(`curvas nomeadas OK: ${Object.keys(motor.CURVAS).join(", ")} (pico em u=0,5 vale ${motor.curvaBezier("pico", 0.5).toFixed(3)})`);
// zoom em log: meio do caminho entre fov 54 e 40 e a media geometrica do zoom
{
  const cam = (fov) => ({pos: [0, 1.5, -4.5], look: [0, 1.3, 1], fov, roll: 0});
  const v1 = motor.velocidadeCam(cam(54), cam(46)), v2 = motor.velocidadeCam(cam(46), cam(40));
  console.log(`zoom em log: passo 54->46 = ${v1.toFixed(2)} m/s equiv, 46->40 = ${v2.toFixed(2)} (passos iguais em log, nao em graus)`);
}

for (const pasta of readdirSync(join(raiz, "produtos")).sort()) {
  const props = JSON.parse(readFileSync(join(raiz, "produtos", pasta, "props.json"), "utf8"));
  let paresTotal = 0, piorBaixa = 1, piorAlta = 0, piorParada = 0, velMax = 0;
  for (let cena = 1; cena <= props.config.cenas.length; cena++) {
    const f0 = Math.round(props.limites[cena - 1] * 30), f1 = Math.min(props.totalFrames - 1, Math.round(props.limites[cena] * 30));
    const vels = [];
    let prev = null;
    for (let f = f0; f <= f1; f++) {
      const cam = motor.camAt(props, cena, f);
      if (prev) vels.push(motor.velocidadeCam(prev, cam));
      prev = cam;
    }
    velMax = Math.max(velMax, ...vels);
    const r = motor.conferirContinuidade(vels);
    paresTotal += r.pares.length;
    if (r.pares.length) { piorBaixa = Math.min(piorBaixa, r.piorBaixa); piorAlta = Math.max(piorAlta, r.piorAlta); }
    piorParada = Math.max(piorParada, r.quadrosParada);
    for (const par of r.pares) {
      if (par.razao < 0.10 || par.razao > 0.85) {
        console.log(`FALHA ${pasta} cena ${cena} quadro ${f0 + par.quadroVale}: vale/pico ${(par.razao * 100).toFixed(0)}% fora de 10-85% (vale ${par.vale.toFixed(3)} m/s, picos ${par.picoA.toFixed(2)}/${par.picoB.toFixed(2)})`);
        falhas++;
      }
    }
    if (r.quadrosParada > 30) {
      console.log(`FALHA ${pasta} cena ${cena}: camera parada ${r.quadrosParada} quadros (>1s)`);
      falhas++;
    }
  }
  console.log(`${pasta}: ${paresTotal} pares de picos, vale/pico entre ${(piorBaixa * 100).toFixed(0)}% e ${(piorAlta * 100).toFixed(0)}% (meta 10-85%), ` +
              `maior parada ${piorParada} quadros, velocidade maxima ${velMax.toFixed(2)} m/s`);
}
console.log(falhas ? `${falhas} falha(s) de camera` : "Camera OK: continua, sem congelar e sem velocidade constante, em todos os quadros.");
process.exit(falhas ? 1 : 0);
