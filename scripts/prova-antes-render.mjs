// Prova antes de renderizar (estudo LABS + checklist de regressao da casa,
// 23/12/2026). Roda TODOS os conferidores e as regras fixas; se algo
// falhar, o render de video nao comeca (motor/preparar.py chama isto).
// Perguntas da prova LABS: da para entender sem som no celular? cabeca
// longe da borda e da legenda? 3 camadas e algo vivo? mao encosta, pe no
// chao, ninguem tapa a lente (fora a troca de cena)? angulo diferente da
// cena anterior? letreiro inteiro e legivel? Cada uma tem um conferidor.
// Uso: node scripts/prova-antes-render.mjs [--sem-audio]
import {spawnSync} from "child_process";
import {readFileSync} from "fs";
import {join, dirname} from "path";
import {fileURLToPath} from "url";
const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const semAudio = process.argv.includes("--sem-audio");

const passos = [
  ["camera continua 10-85% + curvas nomeadas + zoom em log", "node", ["scripts/conferir-camera.mjs"]],
  ["quadros: ator/placa inteiros, nada cortado nas bordas", "node", ["scripts/conferir-quadros.mjs"]],
  ["boneco: objeto na mao, braco sem cruzar o tronco", "node", ["scripts/conferir-boneco.mjs"]],
  ["legenda sem sobreposicao", "python3", ["scripts/conferir-legenda.py"]],
  ["LABS: olho antes da cabeca, bounce, recuo, lente, cor, contorno, camadas", "node", ["scripts/conferir-labs.mjs"]],
];
if (!semAudio) passos.push(["audio: ducking, silencio antes da virada, -14 LUFS", "python3", ["scripts/conferir-audio.py"]]);

let falhas = 0;
for (const [nome, cmd, args] of passos) {
  console.log(`\n== prova: ${nome}`);
  const r = spawnSync(cmd, args, {cwd: raiz, stdio: "inherit"});
  if (r.status !== 0) { console.log(`PROVA FALHOU: ${nome}`); falhas++; }
}

// regras fixas da casa, conferidas no codigo que vai renderizar
const ler = (p) => readFileSync(join(raiz, p), "utf8");
const regras = [
  ["sem desfoque no motor", !/lensblur|DepthOfField|Bokeh/i.test(ler("src/motor/Motor.tsx") + ler("src/motor/mundo.ts"))],
  ["sem plaquinha no topo (legenda no terco inferior)", ler("src/motor/Motor.tsx").includes("paddingBottom: 205")],
  ["contorno marrom-ameixa no render", ler("src/motor/Motor.tsx").includes("CONTORNO")],
  ["objeto cruzando a lente na troca de cena", ler("src/motor/mundo.ts").includes("transicaoLente")],
  ["3 camadas com algo vivo", ler("src/motor/mundo.ts").includes("poeiraLuz") && ler("src/motor/mundo.ts").includes("camadasLabs")],
  ["ducking + silencio da virada + LUFS na mixagem", /ducking|_silencio_virada|_lufs/.test(ler("motor/mixagem.py"))],
];
console.log("\n== prova: regras fixas da casa");
for (const [nome, ok] of regras) {
  console.log(`${ok ? "ok" : "FALHA"}: ${nome}`);
  if (!ok) falhas++;
}

console.log(falhas
  ? `\nPROVA ANTES DO RENDER: ${falhas} falha(s). Corrigir antes de gastar render.`
  : "\nPROVA ANTES DO RENDER OK: camera, quadros, boneco, legenda, LABS e regras da casa aprovados.");
process.exit(falhas ? 1 : 0);
