# Crítica de diretor — prova antes de renderizar (LABS, 23/12/2026)

Método: antes do vídeo, rodar `node scripts/prova-antes-render.mjs`
(checklist automática) e olhar as fotos em metade do tamanho
(`preparar.py N --fotos`, ou `--cena=N` para refazer só a cena mudada)
com olho de diretor chato. Máximo de **2 rodadas de correção por cena**:
se na segunda rodada ainda não passou, a cena volta para o roteiro
(problema de encenação, não de ajuste fino). Nada publica sem aprovação.

## Perguntas da prova (cada uma tem conferidor ou foto)
1. Dá para entender sem som no celular? (foto da cena, legenda embaixo)
2. Cabeça longe da borda e da legenda? (`conferir-quadros.mjs`)
3. Três camadas e algo vivo? (frente nítida, ação no meio, fundo com
   perspectiva aérea; poeira de luz/passáro/trem/fogo — `conferir-labs.mjs`)
4. Mão encosta no objeto, pé no chão, braço sem cruzar o tronco?
   (`conferir-boneco.mjs`)
5. Câmera contínua, sem congelar e sem velocidade constante, ângulo
   diferente da cena anterior? (`conferir-camera.mjs`, vale/pico 10–85%)
6. Letreiro inteiro e legível, nada cortado nas bordas? (quadros + foto)
7. Olho antes da cabeça, expressão com bounce, gesto com recuo?
   (`conferir-labs.mjs`)
8. Cor do protagonista não existe no fundo? Contorno marrom-ameixa?
   (`conferir-labs.mjs`)
9. Troca de cena com objeto cruzando a lente, sem fantasma nem desfoque?
   (foto do quadro do corte)
10. Áudio: música abaixa na fala, silêncio antes da virada, −14 LUFS?
    (`conferir-audio.py`, conferido também pelo ffmpeg)

Regras da casa por cima de tudo: sem desfoque, sem plaquinha no topo,
objeto na mão na palavra certa, legenda palavra por palavra sem
sobreposição, link nunca dentro do vídeo, #publi discreto pode.

## Rodada de 23/12/2026 (fotos em `fotos-labs/`, swiftshader, metade do tamanho)
O que a crítica achou e o que foi corrigido na mesma rodada:
- Placa de época cortada na borda em vários planos (conferidor já
  falhava antes das melhorias): placa menor, no centro da frente,
  inteira em todos os quadros. Mulher da cena 9 também encostava na
  borda no close: recuada para dentro do quadro.
- Armário verde-azulado atrás da jaqueta verde-azulada do herói
  (cozinha e cozinha-moderna) e sofá da mesma cor: fundo trocado para
  madeira/rosa queimado; separação de cor do protagonista subiu de 48
  para 186 (Haier) na medida do conferidor. Fred ganhou lenço vermelho
  como peça que identifica (separação 88).
- Caixotes da troca de cena mostravam o lado liso para a câmera:
  ripas e diagonal viradas para a lente; no quadro do corte cobrem o
  centro e mascaram a troca.
- Poeira de luz grande demais na vila (parecia neve): menor e mais
  discreta.
- Placa "Tudo por causa de uma batata" da família cortada/atrás da
  cabeça e do peitoril: repetição removida da cena final (o cartão
  #publi já fecha a imagem).

## Pendências honestas (próxima rodada, não escondidas)
- Expressão do protagonista fica a mesma por até ~17s nas fases de
  riso (o rosto pulsa a cada ~4 palavras e a boca segue a voz, mas a
  expressão nomeada não troca a cada 1–2s como pede o estudo). Trocar
  exige humor por palavra no roteiro/ações, não só motor.
- Cabeça no plano médio fica em ~13% da altura da tela (meta LABS
  16–18%); no close chega lá. Aproximar a câmera do médio mexe nas
  margens de todos os planos: decisão de direção, não ajuste escondido.
- Velocidade máxima da câmera no inventor ainda é 2,2 m/s equivalentes
  nos planos declarados curtos (antes era 8,8). Contínua e aprovada no
  vale/pico, mas o pico merece planos mais espaçados no roteiro.
- Mão do herói perto do cabo da frigideira no gancho da Haier não
  encosta visualmente em todos os quadros (encenação anterior às
  melhorias; o conferidor de boneco mede as mãos com alvo declarado).
- Material com desgaste (LABS) ainda não entrou: superfícies seguem
  limpas de desenho animado.
