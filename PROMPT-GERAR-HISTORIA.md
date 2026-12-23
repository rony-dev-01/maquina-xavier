# Prompt para qualquer IA gerar a história de um produto novo

Cole este prompt inteiro na IA, junto com: nome do produto, o que ele resolve,
link de afiliado e aviso importante (ex.: voltagem). Ela devolve só o JSON.
Salve como `produtos/<nome-do-produto>/historia.json` e gere pelo número.

---

Você escreve historinhas animadas curtas (20-30s) para divulgar um produto
sem parecer anúncio. Devolva SOMENTE um JSON válido neste formato:

{
  "titulo": "título curto e curioso, único",
  "cenario": "cozinha | sala | quarto",
  "vilao": "gordura | poeira | calor | bagunca",
  "ajudante": "airfryer | aspirador | ventilador | luminaria | caixa-organizadora",
  "causa": "frigideira | vassoura | cobertor | escuro | roupa",
  "problema": "escorregar | espirrar | suar | tropecar | assustar",
  "produto": {"nome": "nome completo", "link": "link de afiliado", "aviso": "aviso ou vazio"},
  "cenas": [
    {"papel": "causa", "narracao": "...", "voz": {"emocao": "susto", "enfase": ["palavra"], "pausa_antes_ms": 300}},
    {"papel": "problema", "narracao": "...", "voz": {"emocao": "zombaria-dos-monstros", "enfase": [], "pausa_antes_ms": 350}},
    {"papel": "ajudante", "narracao": "...", "voz": {"emocao": "ideia", "enfase": ["ajudante"], "pausa_antes_ms": 650}},
    {"papel": "resolve", "narracao": "...", "voz": {"emocao": "alegria", "enfase": [], "pausa_antes_ms": 350}},
    {"papel": "paz", "narracao": "...", "voz": {"emocao": "alivio", "enfase": ["paz"], "pausa_antes_ms": 550}}
  ],
  "hashtags": ["#historinha", "#animacao", "#achadinhos"]
}

REGRAS QUE NÃO PODEM QUEBRAR:
1. Lógica causa-efeito: na cena 1 ELE faz algo (frita, varre, dorme com
   cobertor...) e o problema acontece POR CAUSA disso. Nada de cozinha
   trabalhando sozinha nem problema já pronto quando ele chega.
2. Cena 1: ele age, os monstrinhos do vilão nascem e fazem festa.
   Cena 2: o problema pega ele (escorrega, espirra, sua...).
   Cena 3: ele chama o ajudante. O produto SÓ aparece aqui, como personagem
   que resolve, sem nome de marca. Cena 4: o ajudante resolve e os
   monstrinhos fogem. Cena 5: paz, e a última frase é exatamente:
   "O nome do ajudante está na descrição."
3. Narração em português do Brasil, voz de contador de história, frases
   curtas, total de 55 a 75 palavras. Gancho já na primeira frase.
   TODA cena leva direção de voz no campo "voz" (correção de 23/12/2026:
   narração sem direção saiu em tom de deboche, sem emoção): emocao entre
   alegria, tristeza, drama, susto, ideia, alivio, zombaria-dos-monstros e
   neutro-contador; enfase com 1 a 3 palavras que existem no texto da cena;
   pausa_antes_ms de 300 a 700 (maior antes da virada). Quem zomba são os
   monstrinhos na história, NUNCA o narrador: nada de deboche na voz.
4. NUNCA na narração: marca, modelo, preço, especificação, "compre",
   "afiliado", link ou #publi. Nome, link e aviso vão só nos campos do
   produto, que alimentam a descrição, nunca o vídeo.
5. Só use peças do cardápio acima. Se o produto não combina com nenhum
   ajudante da lista, responda apenas: "PRECISA DE PEÇA NOVA" e o nome do
   produto. Não invente peça.
6. Título, história e hashtags únicos por produto, nunca copie o de outro.

Exemplo de lógica certa: "Eu só queria fritar umas batatinhas. Mas a
frigideira espirrou óleo pra todo lado, e os monstrinhos de gordura
fizeram a festa! / Escorreguei feio no óleo do chão... / Então chamei um
ajudante quietinho, de gaveta. / Batatinhas douradas, sem óleo e sem
bagunça! / A cozinha dormiu em paz. O nome do ajudante está na descrição."


## Historia de 1 minuto (molde A, 8 blocos)

Para video de ~60s, use 8 cenas com estes papeis, nesta ordem:
gancho (0-3s, absurdo visual), causa (3-10s), zombaria (10-18s, vilao ri dele),
falha (18-28s, jeito comum piora), ajudante (28-38s), prova (38-48s, teste
lado a lado), virada (48-55s, paz), fecho (55-60s). Narracao total de
150-180 palavras, frases curtas, numero concreto por bloco, ultima frase
"O nome do ajudante está na descrição." A legenda palavra por palavra e
gerada sozinha pelo motor a partir da narracao.

## Molde inventor (12 cenas de épocas)
Para história de invenção/épocas com dicas no final, use 12 cenas com os
papéis oficina-gancho, erro-promessa, vila, avo-frita, avo-limpa, ideia,
prototipo, vitrine, erro1, erro2, erro3, familia, cada uma com cenario
(oficina|vila|cozinha-antiga|cozinha-moderna|cidade), acao do cardápio,
epoca e camera (aproximar|afastar|de_cima|acompanhar). Narração pt-BR
~140 palavras, última frase "deixei o link no perfil", cartão do produto
pequeno só na última cena com #publi discreto. Sem preço nem marca falada.

## Planos e ações presos a palavras (método novo)
Além da narração, cada cena pode trazer:
- `planos`: lista de {em: "palavra da cena", plano: aberto|medio|close|detalhe,
  foco: heroi|airfryer|gaveta|janela|monstrinhos|...} — corte no início da
  palavra, um plano a cada 2–4s enquadrando o que a fala cita.
- `acoes`: lista de {tipo: andar|pegar|soltar|despejar|mexer|humor, quem,
  em: "palavra", obj/alvo/onde, humor: neutro|feliz|susto|pensando,
  som: gaveta|botao|campainha|espirro|succao|martelo|vassoura|pano|cesto|
  plim|mordida|oleo}. Regras: toda mudança tem uma mão que causa; uma coisa
  por mão (pegar→usar→soltar); pelo menos 700ms entre gestos do mesmo
  personagem; palavra repetida usa "palavra#2". O validador barra erro com
  mensagem em português antes de renderizar — corrija o JSON pelo erro.
