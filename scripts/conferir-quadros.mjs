// Simulacao de TODOS os quadros dos 3 produtos (checklist de regressao):
// camera sem NaN, plano novo a cada 2-4s, foco/personagem dentro do quadro.
// Uso: node scripts/conferir-quadros.mjs  (empacota o motor com esbuild)
import {buildSync} from "esbuild";
import {readFileSync, readdirSync} from "fs";
import {join, dirname} from "path";
import {fileURLToPath} from "url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const bundle = buildSync({
  stdin: {contents: `export {camAt, cenaAt, layersAt} from "./src/motor/tempo";
                     export {stage} from "./src/motor/elenco";`,
          resolveDir: raiz, loader: "ts"},
  bundle: true, format: "esm", write: false, logLevel: "silent",
});
const motor = await import("data:text/javascript;base64," +
  Buffer.from(bundle.outputFiles[0].text).toString("base64"));

let falhas = 0;
for (const pasta of readdirSync(join(raiz, "produtos")).sort()) {
  const props = JSON.parse(readFileSync(join(raiz, "produtos", pasta, "props.json"), "utf8"));
  let piorMargem = 9, piorInfo = "", cortados = new Set(), planos = 0, ultimoPlano = 0, maiorIntervalo = 0, prevFov = null, prevPos = null;
  for (let f = 0; f < props.totalFrames; f++) {
    const t = f / 30, cena = motor.cenaAt(props, t);
    const cam = motor.camAt(props, cena, f);
    const st = motor.stage(props, cena, t);
    const nums = [...cam.pos, ...cam.look, cam.fov];
    if (nums.some((v) => !isFinite(v))) { console.log(`FALHA ${pasta} quadro ${f}: camera NaN`); falhas++; break; }
    // meia-largura visivel no plano de acao z=0 (vertical 1080x1920)
    for (const pl of st.places) { // atores: centro dentro do quadro com folga
      // eixo da camera e inclinado: x do eixo na profundidade do ator
      const prof = pl.z - cam.pos[2];
      const eixoX = cam.pos[0] + (cam.look[0] - cam.pos[0]) * (prof / (cam.look[2] - cam.pos[2]));
      const meiaLarg = Math.tan((cam.fov * Math.PI) / 360) * prof * (1080 / 1920);
      const margem = meiaLarg - Math.abs(pl.x - eixoX);
      if (margem < piorMargem) { piorMargem = margem; piorInfo = `quadro ${f} cena ${cena} ator ${pl.key.split("|")[0]} x=${pl.x.toFixed(2)} eixo=${eixoX.toFixed(2)} meia=${meiaLarg.toFixed(2)}`; }
      if (margem < 0.01 && !cortados.has(pl.key.split("|")[0])) {
        cortados.add(pl.key.split("|")[0]);
        console.log(`FALHA ${pasta} quadro ${f}: ator ${pl.key.split("|")[0]} cortado (margem ${margem.toFixed(2)}m)`);
        falhas++;
      }
    }
    for (const pl of st.fx) {
      if (!/^(placa|epoca|cartao|contador)/.test(pl.key)) continue;
      const prof = pl.z - cam.pos[2];
      const eixoX = cam.pos[0] + (cam.look[0] - cam.pos[0]) * (prof / (cam.look[2] - cam.pos[2]));
      const meiaLarg = Math.tan((cam.fov * Math.PI) / 360) * prof * (1080 / 1920);
      const margem = meiaLarg - Math.abs(pl.x - eixoX) - pl.w / 2;
      if (margem < 0.01 && !cortados.has(pl.key)) {
        cortados.add(pl.key);
        console.log(`FALHA ${pasta} quadro ${f}: placa/cartao ${pl.key} cortado (margem ${margem.toFixed(2)}m)`);
        falhas++;
      }
    }
    if (prevPos && Math.hypot(cam.pos[0]-prevPos[0], cam.pos[1]-prevPos[1], cam.pos[2]-prevPos[2]) > 0.09 && t - ultimoPlano > 0.5) {
      planos++; maiorIntervalo = Math.max(maiorIntervalo, t - ultimoPlano); ultimoPlano = t;
    }
    prevPos = cam.pos;
    if (prevFov !== null && Math.abs(cam.fov - prevFov) > 0.35 && t - ultimoPlano > 0.5) {
      planos++; maiorIntervalo = Math.max(maiorIntervalo, t - ultimoPlano); ultimoPlano = t;
    }
    prevFov = cam.fov;
  }
  console.log(`${pasta}: ${props.totalFrames} quadros, pior margem de ator ${piorMargem.toFixed(2)}m, ` +
              `mudancas de plano detectadas ${planos}, maior intervalo ${maiorIntervalo.toFixed(1)}s, pior: ${piorInfo}`);
}
console.log(falhas ? `${falhas} falha(s) de quadro` : "Quadros OK: camera valida e atores dentro do quadro em todos os quadros.");
process.exit(falhas ? 1 : 0);
