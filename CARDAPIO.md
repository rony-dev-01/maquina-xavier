# Cardápio da máquina — peças que o motor sabe animar

Atualizado em 22/12/2026. O `historia.json` de cada produto só pode escolher
peças desta lista. Peça fora da lista **não existe ainda**: precisa ser
modelada uma vez no motor, entra aqui e serve para sempre. Nunca inventar.

## Cenários (`cenario`)
- `cozinha` — bancada, armários, fogão, geladeira, janela, luminária
- `sala` — sofá com almofadas, estante de livros, quadro, tapete, mesinha
- `quarto` — cama com travesseiro e cobertor, guarda-roupa, janela, tapete

## Vilões (`vilao`) — monstrinhos redondos de orelhinhas, muda a cor
- `gordura` amarelo · `poeira` cinza · `calor` laranja · `bagunca` roxo

## Ajudantes (`ajudante`) — sem marca, entram só na cena 3
- `airfryer` — preta, painel com luzinhas, gaveta abre com batatinhas e vapor
- `aspirador` — vertical vermelho com reservatório, suga os monstrinhos na cena 4
- `ventilador` — hélice girando, cabeça oscilando, vento na cena 4
- `luminaria` — acende na cena 3, brilho pulsante
- `caixa-organizadora` — tampa abre na cena 4, bolinhas coloridas pulando dentro

## Causas (`causa`) — o que ELE faz na cena 1 e cria o problema
- `frigideira` — ele frita no fogão, óleo espirra em arco, poça cresce no chão
- `vassoura` — ele varre, nuvem de poeira sobe
- `cobertor` — cobertor na cama (calor à noite)
- `escuro` — cena escura até o ajudante acender
- `roupa` — pilha de roupa espalhada

## Problemas (`problema`) — o que pega ele na cena 2
- `escorregar` · `espirrar` · `suar` · `tropecar` · `assustar`

## Como uma peça nova entra
1. dono do projeto manda o produto novo (nome, link, aviso).
2. A peça é modelada em código sem marca, no estilo 2D chapado, em
   `src/motor/mundo.ts` (cenário/causa/ajudante) ou `src/motor/elenco.ts`.
3. O nome entra em `src/motor/tipos.ts`, em `motor/comum.py` (CARDAPIO),
   neste arquivo e no `PROMPT-GERAR-HISTORIA.md`, tudo na mesma mudança.
4. Um produto de exemplo usando a peça é criado e conferido.
5. A partir daí qualquer IA pode usar a peça no `historia.json`.

Ideias futuras: banheiro + escova secadora + vilão frizz; área de serviço +
máquina de lavar; escritório + cadeira/massageador; cafeteira, mixer,
robô aspirador, purificador de ar.


## Moldes de historia

- Curta (5 cenas): causa, problema, ajudante, resolve, paz.
- 1 minuto molde A (8 blocos, 22/12/2026): gancho, causa, zombaria, falha,
  ajudante, prova, virada, fecho. Legenda palavra por palavra embaixo,
  plano novo a cada 2,5-3,5s, quadro de teste dentro da cena na prova.
  Primeira historia: Haier, "Eu só queria fritar umas batatinhas" (60,8s).

## Temperos de estilo (misturar 3-4 por historia, variar entre produtos)

Regra dele (22/12/2026): pegar estilos dos videos de referencia e
misturar para criar coisas novas, sem ficar preso num molde so. Temperos
ja no motor (`src/motor/elenco.ts`), reusaveis em qualquer produto:

- `balao-fala` — balao branco "HA HA HA!" dos monstrinhos zombando, com
  rabinho e pulso de escala (zombaria/problema, molde de 8 blocos).
- `peca-por-peca` — placas dentro da cena apresentando o ajudante por
  partes, uma por vez com pop ("1 · GAVETA", "2 · PAINEL", "3 · SEM OLEO").
- `onomatopeia` — "SPLASH!" no oleo espirrando, "BAM!" no escorregao,
  desenhados na cena sumindo rapido. Maximo 2-3 por video.
- `close-objeto` — camera mergulha no objeto do gancho e acompanha a
  fuga ate a janela, fechando no tchau do peitoril.
- `quadro-teste` — placa/grafico dentro da cena na prova (frigideira x
  ajudante), ao lado sem tapar a janela.

## Pecas de encenacao (feedback 22/12/2026)

- `pano-na-mao` — pano esfregado com as duas maos nele, braco e corpo
  balancando junto, poca dobrando conforme esfrega; depois do escorregao
  o pano fica parado no chao. Objeto nenhum trabalha sozinho: frigideira
  sacudida segurando o cabo no ritmo do braco, idem vassoura.
- `janela-fuga` — janela de verdade nos 3 cenarios (moldura, vidro que
  desliza, cortinas que abrem, peitoril, sol/nuvens ou lua): monstrinhos
  fogem visivelmente ate ela na prova, o ultimo senta no peitoril, acena
  tchau na hora da narracao e sai pela janela. Aspirador continua sugando.

## Objetos da casa (biblioteca interna, 22/12/2026)

Modelagem e animacao de cada objeto guardadas na skill interna
`objetos_da_casa` do Muse (uso proprio, nao e entrega). Resumo do que o
motor ja sabe: janela com vista pintada (ceu/sol/nuvens/morros/casinhas),
moldura clara, cruzeta, peitoril largo, cortinas xadrez recolhidas, folhas
de vidro com reflexo que deslizam para os lados; frigideira com cabo na mao
e oleo que so espirra na palavra; pano xadrez grande na mao em fase igual
(mesma curva e deslocamento das maos, `PANO_AMP`); fogao, geladeira com
imas, bancada/armarios, sofa, cama/cobertor, guarda-roupa, luminaria,
ventilador, aspirador, airfryer com gaveta na palavra, caixa organizadora,
vassoura, quadro de teste, planta, tapete. Regras: o que a narracao fala
aparece na tela na palavra certa (`tempoPalavra` + camera por palavra),
objeto nunca trabalha sozinho, mao e objeto na mesma fase, nada levita ou
atravessa, placa so dentro da cena.

- Tempo do dia: noite (lua/estrelas, luminária quente) → amanhecer laranja
  → manhã, preso às palavras da narração. Efeito é desenho (respingo,
  impacto, lágrima de rir, brilho), nunca letra flutuando no ar.
- Pano: único, na frente dele, duas mãos visíveis segurando a borda superior.

## Molde inventor — 12 cenas de épocas (22/12/2026)
Roteiro "A batata frita que irritou um inventor" (produto nº 3,
`produtos/inventor-batata-airfryer/`). Papéis: oficina-gancho, erro-promessa,
vila, avo-frita, avo-limpa, ideia, prototipo, vitrine, erro1, erro2, erro3,
familia. Cada cena tem `cenario`, `acao`, `epoca` e `camera` próprios.
- Cenários novos: `oficina` (bancada, ferramentas, fritadeira velha), `vila`
  (casas de telhado vermelho, fogueira com panela, lenha), `cozinha-antiga`
  (fogão antigo, panela de óleo, armário de madeira), `cozinha-moderna`
  (bancada clara, mesa da família), `cidade` (prédios, vitrine).
- Personagens novos no 2D chapado: Fred (camiseta amarela), mulher, avó
  (cabelo branco) e família reunida; herói entra no erro 3 e na família.
- Ações novas: montar_prototipo, segurar_batata_mole, abanar_fogo, fritar
  (tampa-escudo), limpar_fogao, desenhar_ideia, testar_prototipo (setas de
  ar quente), olhar_vitrine, encher_demais (X/visto desenhados), secar_batata,
  sacudir_cesto, comemorar. Sons: martelada, óleo chiando, plim, ventilador,
  mordida crocante — música/efeitos a 50% da voz.
- Placa de época é objeto de madeira no chão da cena; texto do roteiro vira
  quadro dentro da cena. Sem plaquinha no topo, sem desfoque, sem letra no ar.
- Última cena: cartão do produto pequeno com "#publi · link de afiliado no
  perfil" discreto (autorizado pelo dono do projeto em 22/12/2026 à noite) e fecho
  falado do roteiro "deixei o link no perfil". Link de verdade e aviso 127V
  continuam só na descrição/comentário/página de links.
- Correção profunda (22/12/2026, noite, vídeo real dele): mão e objeto
  na mesma coordenada (`gripL/gripR` + `mao()`), cenários inteiros sem base
  vazando (vila céu/grama, cidade rua/vitrine), câmera aberta sem zoom
  cortando bordas, legenda com largura garantida + `scripts/conferir-legenda.py`.

## Método Claude aplicado (22/12/2026, noite)
Aprendido com o Claude dele e colocado no motor, não só num vídeo:
- **Planos dentro da cena presos a palavras**: cada cena pode declarar
  `planos: [{em, plano: aberto|medio|close|detalhe, foco}]`, cortando no
  início da palavra (ritmo 2–4s). Sem declarar, o motor gera planos
  automáticos ancorados em palavras reais da legenda. Lente suave:
  aproximação lenta com teto de ~8% e deslize curto, nunca cortando ator
  (conferido numericamente em todos os quadros).
- **Ações presas a palavras**: `acoes: [{tipo: andar|pegar|soltar|despejar|
  mexer|humor, quem, em, obj/alvo/onde, humor, som}]`. Toda mudança tem uma
  mão que causa; uma coisa por mão; ≥700ms entre gestos.
- **Validador rígido** (`motor/validar.py`, roda no preparar): lugar/objeto/
  personagem/foco inexistente, palavra fora da narração, mão ocupada/vazia,
  fora de alcance, gesto colado, produto fora de quadro = erro claro em
  português ANTES de renderizar.
- **Som ligado à ação**: gaveta, botão, campainha, espirro, sucção, martelo,
  vassoura, pano, cesto, plim, mordida, óleo — na palavra da ação, cama
  música+efeitos a 50% da voz (−6 dB medido).
- **Humor ligado à fala**: neutro/feliz/susto/pensando por ação `humor`.
- **Conferência**: `node scripts/conferir-quadros.mjs` simula todos os
  quadros dos 3 produtos (câmera válida, ator dentro do quadro) +
  `python scripts/conferir-legenda.py` + tsc limpo.

## Skills novas aplicadas no inventor (23/12/2026)
Refação do nº 3 seguindo `roteiro_historias` + `visual_2d3d_historias`
(com as regras dele por cima). Cada erro que ele corrigiu virou
regra guardada nas duas skills e conferida um por um:
- Placa/contador/cartão/época inteiros em todos os quadros (conferidor
  agora mede a margem de placa/cartão, não só de ator).
- Personagem vivo: respiração, piscar próprio, cabeça inclinando, olhos
  seguindo a ação, braço livre gesticulando, reação na palavra.
- Cenários cheios na paleta medida: janela com vista, prateleira com
  potes, relógio, luminária, tapete, rodapé, azulejos, árvores/flores.
- Pano de prato natural (creme/listra vermelha, azul claro), garrafa
  pequena, família sentada em cadeiras com corpo inteiro, cartão #publi
  grande e inteiro, última imagem repete a placa da primeira.
- Câmera perto e variada: 3 planos por cena presos a palavras (2–4s),
  avanço lento sempre, ângulo/altura diferentes por cena.
- Legenda entre 62–70% da altura (nunca nos 20% de baixo), sem cobrir rosto.
- Contadores "ERRO 1 DE 3" dentro da cena; gancho/promessa/fecho do roteiro.
- `scripts/folha_de_quadros.py` (da skill visual) para conferir vídeo pronto.

## Boneco reconstruido (23/12/2026, correcao dele)
- Braco com osso: ombro, cotovelo por cinematica inversa, manga, punho,
  mao de pele com dedos; alcance fixo, objeto vem junto (conferir-boneco).
- Perna com joelho, calca, barra e sapato; vestido com bainha e meia.
- Cabeca maior, tronco largo, roupa com gola/bolso/cinto/avental,
  cabelo com volume, orelhas, oculos da avo, expressoes bravo/ideia/duvida.
- Profundidade em 3 camadas (frente nas bordas sem desfoque), piso com
  tabuas, lambril, sombra de contato + projetada coerente.
- Troca de cenario em corte seco (flash curto no gancho/salto de epoca),
  sem fantasma da cena anterior.
- Carro na cidade com rodas girando; batata saltando com gravidade.
- Narracao com direcao de voz por cena (emocao/enfase/pausa), sem deboche.

## 23/12/2026 — Personagem 3D padrao Santos Dumont
- Todos os personagens (heroi, Fred, mulher, avo) agora sao boneco 3D com volume e sombra no padrao do Santos Dumont do kit Xavier (`src/motor/personagem3d.ts`), figurino nosso. Cartao 2D capsula aposentado.
- Braco com IK: cotovelo sempre para fora/baixo, mao nunca cruza o tronco, mao colada no objeto. Prova: `node scripts/conferir-boneco.mjs`.

## Dissecação da referência v8 (23/12/2026)
Engenharia reversa do vídeo do nariz do trem-bala aplicada ao inventor:
planos com escala de verdade (aberto 1,42/médio 1,0/close 0,84/detalhe 0,76),
legenda caixa alta pequena a ~85% da altura, mix a -14,7 LUFS, interiores
claros, placa de diagrama AR QUENTE GIRANDO. Relatório completo em
../DISSECACAO-REFERENCIA.md.

## 23/12/2026 — Corpo vivo reagindo ao áudio + peças do mundo (pedido dele)
O que o Google (Modo IA) só colou como código quebrado no chat, aqui virou peça de verdade:
- `fala` (energia real da voz por quadro, medida em `motor/preparar.py` e guardada nas props): boca abre na sílaba forte e fecha no silêncio, cabeça inclina na ênfase, corpo inteiro balança e braço livre gesticula maior quando a voz sobe. Piscar em ritmo próprio e expressão por humor continuam.
- `ambiente-reativo`: bater/escorregar/teste/martelada faz o ambiente inteiro tremer junto (mesa, objetos, cenário), decaindo em 9 quadros. Câmera não treme: quem se move é o ambiente.
- `trem`: locomotiva + 2 vagões correndo no fundo da vila/cidade, rodas girando na velocidade, fumaça subindo, trilhos. Código em `src/motor/pecas.ts`.
- `passaro`: cruza o céu em arco com asas batendo de verdade (vila/cidade de dia).
- `linhas-velocidade`: riscos desenhados passando atrás de quem escorrega/tropeça/sacode o cesto. Efeito desenhado, nunca letra flutuando.
- Catálogo amplo de poses e objetos do mundo real em `src/motor/pecas.ts` (`CATALOGO_POSES`, `CATALOGO_OBJETOS`): cozinha, sala, quarto, oficina, rua e efeitos.

### Como adicionar cenário/personagem/efeito/movimento/objeto novo
1. Modelar a peça em código sem marca: objeto/efeito em `src/motor/pecas.ts` ou `src/motor/mundo.ts`; pose/expressão em `src/motor/personagem3d.ts`; encenação em `src/motor/elenco.ts`.
2. Registrar o nome no catálogo (`pecas.ts`), neste CARDAPIO, em `src/motor/tipos.ts`/`motor/comum.py` se for escolha do JSON, e no `PROMPT-GERAR-HISTORIA.md`, tudo na mesma mudança.
3. Criar/atualizar um produto de exemplo usando a peça e rodar a checklist inteira (validador, conferir-quadros, conferir-boneco, conferir-legenda, tsc) antes de entregar.
4. A partir daí qualquer IA pode usar a peça no `historia.json` e ela serve para sempre.

## 23/12/2026 — Melhorias LABS (histórias em código)
Estudo do vídeo LABS aplicado ao nosso motor (`src/motor/labs.ts`), com as
regras da casa por cima (sem desfoque, sem plaquinha no topo, objeto na mão,
braço sem cruzar, legenda sem sobreposição). Peças/movimentos novos:
- `camera-continua`: viagens sobrepostas com curvas nomeadas (pico, picoSuave,
  freioLongo, arranqueTardio, geo), deriva que nunca zera e zoom somando no
  log. Prova: `node scripts/conferir-camera.mjs` (vale/pico entre 10% e 85%).
- `objeto-cruzando-lente`: caixotes de madeira cruzam a lente em 10 quadros
  na troca de cena, mascarando o corte seco (nunca fusão fantasma).
- `olho-antes-cabeca`: olho sai 5 quadros antes da cabeça; expressão troca
  com bounce de ~11%; gesto livre prepara recuando ~6 quadros (mão com
  objeto não recua).
- `cor-protagonista`: cor exclusiva que não existe no fundo (jaqueta
  verde-azulada do herói com armário de madeira atrás; lenço vermelho do
  Fred). Contorno marrom-ameixa `#40222e`, grosso na sombra e fino na luz.
- `mundo-3-camadas`: frente nítida nas bordas (planta/cadeira/balcão/cerca),
  ação no meio, fundo com perspectiva aérea (fog 5,5–18m); algo vivo em
  toda cena (poeira de luz, passarinho no peitoril, trem, fogo, cortina).
- `audio-labs`: ducking da música na fala (−7 dB), 1s de silêncio da cama
  antes da virada, mix em −14 LUFS medido. Prova: `scripts/conferir-audio.py`.
- `prova-antes-render`: checklist automática completa antes do vídeo
  (`scripts/prova-antes-render.mjs`, chamada pelo `preparar.py --video`);
  fotos em metade do tamanho e `--cena=N` refaz só a cena mudada.
- Crítica de diretor documentada em `CRITICA-DIRETOR.md` (máx. 2 rodadas/cena).
