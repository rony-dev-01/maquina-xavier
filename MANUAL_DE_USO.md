# Manual de uso — Máquina de Historinhas

Projeto inteiro, local e reutilizável de histórias animadas 2.5D para
Shorts/Reels/TikTok/Kwai. Roda grátis no seu computador, na sua placa de
vídeo. Nada aqui publica sozinho: você gera, assiste, aprova, e só depois
posta.

## Antes de tudo (uma vez só)

Precisa de dois programas grátis instalados:

1. **Node.js** — https://nodejs.org (versão LTS)
2. **Python** — https://www.python.org (marque "Add to PATH" na instalação)

## Passo a passo

### 1. Instalar — clicar e executar

Clique duas vezes em **`1-INSTALAR.bat`** e espere terminar. Ele instala
tudo sozinho: as peças do vídeo e as peças da voz/som. Se der erro, ele
para e avisa — me manda a foto da tela.

### 2. Gerar o vídeo de teste

Clique duas vezes em **`8-VIDEO-DE-TESTE.bat`**. Ele gera o vídeo do
inventor (produto nº 3) e salva na pasta **`saida/`** com data e hora no
nome. Um vídeo só por geração.

> O vídeo renderiza **na sua placa de vídeo**. Aqui do meu lado não
> renderiza, então a prova de qualidade é sempre no seu computador.

### 3. Gerar qualquer produto pelo número

- **`2-TESTE-FOTOS.bat`** — gera uma foto de cada cena. Digite só o
  número do produto e me mande as fotos para a gente julgar junto antes
  do vídeo.
- **`3-GERAR-VIDEO.bat`** — gera o vídeo do número que você digitar,
  salvo em `saida/` com data/hora.
- **`4-GERAR-PACOTE.bat`** — gera capa, descrição, hashtags e comentário
  fixado na pasta do produto.

Produtos de hoje: **1 = Haier (airfryer)**, **2 = aspirador**,
**3 = inventor da batata**.

### 4. Estudos e provas (opcional)

- `5-PROVA-FOTOS.bat` — 3 fotos da cena de prova no palco do Dumont.
- `6-ESTUDO-V8-FOTOS.bat` / `7-ESTUDO-V8-VIDEO.bat` — estudo da
  referência nº 8, plano a plano, para comparar lado a lado.

## Como funciona uma história nova

Cada produto tem sua pasta em `produtos/<nome-do-produto>/` com um arquivo
**`historia.json`**: é o roteiro. Outra IA pode escrever esse JSON usando
o prompt pronto em **`PROMPT-GERAR-HISTORIA.md`** — ela escolhe cenário,
vilão, ajudante, ações e planos do cardápio em **`CARDAPIO.md`**. Você
salva o JSON na pasta do produto, roda o `.bat`, digita o número e o
motor gera narração, legenda palavra por palavra, som e vídeo.

Regras que o motor já obedece sozinho:

- História primeiro, produto como ajudante que resolve — sem cara de
  anúncio, sem marca/preço/"compre" falados, produto só citado no final.
- Link nunca dentro do vídeo: só na descrição, comentário fixado e
  perfil/página de links. `#publi` discreto no vídeo e na descrição.
- Sem plaquinha no topo, sem desfoque, sem letrinha flutuando.
- O que a narração fala aparece na tela na palavra certa; objeto sempre
  na mão do personagem; braço nunca cruza o corpo.
- Rosto e corpo reagem à voz de verdade: boca abre na sílaba forte,
  cabeça e gesto acompanham a ênfase, piscar em ritmo próprio.
- Ambiente vivo: bater/escorregar faz tudo tremer junto; trem correndo,
  pássaro voando e linhas de velocidade são peças do cardápio.

## Peça nova (cenário, personagem, efeito, movimento, objeto)

Produto fora do cardápio precisa de peça nova modelada uma vez. O passo
a passo está no fim do `CARDAPIO.md` ("Como adicionar..."). Depois de
modelada e conferida, a peça entra no cardápio e serve para sempre.

## Se der erro

- A janela para e mostra o erro em português. Me manda a foto da tela.
- Vídeo antigo aberto no player não trava mais: cada vídeo sai com nome
  único de data/hora em `saida/`.
- Atualização nova do pacote: descompacta por cima da pasta, sem rodar
  o instalador de novo (a não ser que eu avise o contrário).
