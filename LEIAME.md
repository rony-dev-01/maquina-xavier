# Máquina de Historinhas — qualquer produto, escolha por número

Desenho animado 2D chapado em mundo 3D, rodando grátis no seu computador,
sem limite de vídeo de IA. História primeiro, produto como ajudante,
link e #publi só na descrição. Nada publica sem você aprovar.

## Gerar vídeo de produto que já existe (só número, nunca nome de pasta)
1. `1-INSTALAR.bat` — uma vez só (se já instalou, descompacta o novo por cima).
   Para produto novo gerar a voz sozinho, instale também uma vez:
   `python -m pip install edge-tts pillow numpy`
2. `2-TESTE-FOTOS.bat` — mostra a lista de produtos, você digita o número,
   ele gera 5 fotos (uma por cena) na pasta `fotos/`. Me manda as 5.
3. `3-GERAR-VIDEO.bat` — digita o número, o vídeo sai em `saida/` já com
   narração em português do Brasil, música e efeitos. O nome do arquivo
   tem data e hora (ex. `airfryer-haier-7l-127v-2026-12-22-151200.mp4`),
   assim nunca dá erro se o vídeo antigo estiver aberto num player.
   Sai UM vídeo só por vez (antes saía também uma cópia com nome fixo e
   parecia que gerava dois vídeos iguais; a cópia foi removida).
   No final ele mostra o nome exato do arquivo gerado.
4. `4-GERAR-PACOTE.bat` — digita o número, gera capa, descrição do YouTube,
   legenda do Reels, hashtags e comentário fixado na pasta do produto.

Produtos que já vêm prontos:
- **1 - Airfryer Haier** ("Eu só queria fritar umas batatinhas"): ele frita,
  a frigideira espirra óleo, monstrinhos de gordura fazem festa, ele
  escorrega, o ajudante de gaveta resolve.
- **2 - Aspirador Electrolux** ("A festa da poeira"): ele varre, a poeira
  sobe, monstrinhos fazem festa, ele espirra, o ajudante suga tudo.

## Adicionar produto novo
1. Crie a pasta `produtos/<nome-do-produto>/`.
2. Abra `PROMPT-GERAR-HISTORIA.md`, cole o prompt em qualquer IA junto com
   nome do produto, o que ele resolve, seu link e aviso (ex.: 127V).
3. Salve o JSON que ela devolver como `produtos/<nome-do-produto>/historia.json`.
4. Clique em `2-TESTE-FOTOS.bat`: o produto novo entra na lista sozinho,
   você escolhe pelo número. A voz em português é gerada na hora, as cenas
   sincronizam sozinhas e música/efeitos entram a 50% da voz.

## O limite honesto
O motor só anima peças do cardápio (`CARDAPIO.md`): 3 cenários, 4 vilões,
5 ajudantes, 5 causas, 5 problemas. Produto fora do cardápio (ex.: escova
secadora) precisa de peça nova modelada uma vez — me manda o produto que
eu modelo, ela entra no cardápio e serve para sempre. Se o JSON pedir peça
que não existe, o programa avisa em português em vez de inventar.

Precisa de Node.js, Python e ffmpeg, que você já tem. Se der erro em
qualquer passo, me manda a foto da tela que eu corrijo daqui.

## Novidade: historia de 1 minuto (molde A)

A Haier (numero 1) agora e uma historia de 1 minuto em 8 blocos: gancho,
causa, zombaria dos monstrinhos, jeito comum que falha (pano espalha o oleo),
ajudante, teste lado a lado no quadro de giz, virada e fecho. Com legenda
palavra por palavra embaixo, sincronizada com a voz em portugues do Brasil.
O aspirador (numero 2) continua na versao curta de 5 cenas.

Para testar: descompacta por cima, clica em `2-TESTE-FOTOS.bat`, digita **1**
e manda as 8 fotos da pasta `fotos`. Aprovando, `3-GERAR-VIDEO.bat` com **1**
gera o video de 1 minuto e `4-GERAR-PACOTE.bat` com **1** gera capa,
descricao com link e aviso 127V, hashtags e comentario fixado.

Se der erro de `numpy`, roda o `1-INSTALAR.bat` de novo: agora ele instala
tambem numpy, pillow e edge-tts no Python.

## Correcoes de 22/12 a tarde (seu feedback do video de 1 minuto)

- O pano agora fica NA MAO dele: agachado esfregando com as duas maos,
  braco e corpo balancando junto, poca dobrando conforme esfrega. Depois
  do escorregao o pano fica parado no chao. A frigideira tambem: ele
  sacode segurando o cabo, no mesmo ritmo do braco.
- A fuga pela janela agora aparece: janela de verdade com cortinas que
  abrem e vidro que desliza, monstrinhos fugindo ate ela, o ultimo
  sentado no peitoril acenando tchau na hora que a narracao fala e
  saindo pela janela depois.
- Estilos misturados das referencias: balao "HA HA HA!" dos monstrinhos
  zombando, ajudante apresentado peca por peca com placas na cena
  (gaveta, painel, sem oleo), "SPLASH!" e "BAM!" nos impactos e camera
  acompanhando a fuga ate o close do tchau na janela.

Para testar: descompacta por cima, `3-GERAR-VIDEO.bat`, digita **1**.

## Correcoes de 22/12 a noite (fala x tela, pano e janela)

- Agora cada acao comeca na PALAVRA que a narracao fala: oleo espirra em
  "espirrou", monstrinhos nascem da frigideira em "nasceram", escorregao em
  "escorregava", um monstrinho aponta em "apontou", gaveta abre em "gaveta",
  quadro do teste aparece em "teste", fuga em "fugiram", tchau em "acenou"
  e ele aponta para a descricao em "o nome do ajudante". A camera tambem
  enquadra o que a frase esta falando.
- Pano e maos na MESMA fase e direcao: mesma curva e mesmo deslocamento,
  corpo parado, tronco sem balancar em oposicao. Pano maior, xadrez,
  legivel, com as maos dele por cima.
- Janela refeita bonita: vista pintada com ceu, sol, nuvens, morros e
  casinhas, moldura clara, peitoril largo, cortinas xadrez recolhidas e
  vidro com reflexo que desliza para os lados na fuga.

Para testar: descompacta por cima, sem instalar de novo,
`3-GERAR-VIDEO.bat`, digita **1** e manda o video.

## Novidade: produto 3 — o inventor da batata (12 cenas)
"A batata frita que irritou um inventor": história de épocas (oficina 2005,
vila antigamente, cozinha da avó 1950, vitrine 2010) com 3 erros que
amolecem a batata no final, narração pronta de 58s e cartão do produto
pequeno na última cena. Para testar: descompacta por cima (sem reinstalar),
`2-TESTE-FOTOS.bat` digita **3** e manda as 12 fotos; aprovando,
`3-GERAR-VIDEO.bat` com **3** gera um vídeo só em `saida/` e
`4-GERAR-PACOTE.bat` com **3** gera capa/descrição/hashtags/comentário.

## Novidade: método novo de câmera, ação e som (22/12/2026)
A câmera agora troca de plano dentro da cena, presa às palavras da
narração (ritmo de 2–4s, como nas referências), o som entra junto da ação
(gaveta, botão, espirro, sucção) e um validador confere mãos, alcance e
palavras antes de renderizar: se o JSON tiver erro, ele avisa em português
e não gasta render. Para testar: descompacta por cima (sem reinstalar),
`2-TESTE-FOTOS.bat` digita **3** (inventor) e depois **2** (aspirador,
história nova de 1 minuto "Eu só queria varrer a sala"), manda as fotos;
aprovando, `3-GERAR-VIDEO.bat` com o número gera um vídeo só em `saida/`.

## Novidade: boneco reconstruido (23/12/2026)
Descompacta por cima, sem instalar de novo. O boneco ganhou braco com
cotovelo e mao de verdade, perna com joelho e sapato, roupa com detalhes,
cenario com profundidade e troca de cena sem fantasma. Para conferir:
`2-TESTE-FOTOS.bat`, digita **3**, manda as 12 fotos. Aprovando,
`3-GERAR-VIDEO.bat` com **3** gera um video so em `saida/`.
Horarios de postagem: ver `HORARIOS-POSTAGEM.md` no projeto.

## Prova de qualidade (23/12/2026)
Rode 5-PROVA-FOTOS.bat: gera 3 fotos da cena de teste no palco do template Dumont (perfil, cenario fundo, camera viajando) para comparar com o inventor atual. Relatorio: SAIDA-QUALIDADE.md (na pasta do projeto).

# Versao publica: links de afiliado e dados pessoais removidos.
# Troque TROQUE-PELO-SEU-LINK pelo seu link antes de publicar.
