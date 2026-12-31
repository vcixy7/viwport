# Diário de bordo do Forma

Se você acabou de abrir o projeto, comece pela entrada mais recente. A ideia é conseguir entender em dois minutos o que mudou, onde travou e qual seria o próximo passo.

Registre aqui cada alteração, adição ou melhoria, inclusive as tentativas que deram errado. Use o horário de Brasília (America/Sao_Paulo). As entradas mais novas ficam no topo. Pode escrever como se estivesse passando o projeto para um colega no fim do dia.

## Modelo de entrada

Copie o trecho abaixo para o início de **Registros**. Se o trabalho atravessar a meia-noite, inclua a data nos dois horários.

```md
### DD/MM/AAAA · HH:MM–HH:MM · Título curto

**Quem trabalhou** — Nome ou identificação do agente
**Resultado** — As cinco etapas passaram nos testes. A análise inicial das malhas maiores levou mais tempo. / Deu certo / Em parte / Não rolou

**O que eu queria resolver?**
Explique o problema e por que ele importa.

**Como foi?**
- HH:MM — Por onde comecei e quais arquivos ou áreas alterei.
- HH:MM — O que aconteceu, inclusive erros e mudanças de ideia.

**Como conferi?**
Quais testes rodei, o que vi e o que ainda não verifiquei.

**Minha opinião**
O que valeu a pena? O que eu faria diferente?

**Próximo passo**
O que falta fazer ou onde retomar. Se estiver resolvido, pode dizer isso.
```

## Registros

### 31/12/2026 · 15:46–15:57 · Revisão geométrica por vista e por montagem

**Quem trabalhou** — Codex

**Resultado** — Em andamento

**O que eu queria resolver?** Quero descobrir o que uma correção estraga antes de aceitá-la, até quando a silhueta do conjunto melhora.

**Como foi?**

- 15:46 — Conferi a versão a86a3d5, o diário e o ponto de partida para medir o desempenho no Chromium.
- 15:47 — Medi quatro cargas no Chromium com renderização por software. Adicionei a verificação dos leques em cada vértice e a busca de interseções por BVH no worker. Os sete testes unitários passaram. No navegador, precisei atualizar o painel depois de desenhar as faces para o botão de limpar aparecer. Repeti o teste de localização e conferi a aceitação das aberturas no JSON.
- 15:49 — Guardei câmeras, classificação técnica ou artística, prioridade, marcos e escala por distância conhecida. O reencaixe rígido passou no teste numérico. Na reimportação, mantive a transformação ao alongar só o lado direito de um painel de 2 para 2,3 unidades. O primeiro teste de imagem acionava o cancelamento do seletor. Simulei a seleção pelo diálogo real e o Chromium confirmou duas câmeras independentes.
- 15:52 — Testei o ensaio da montagem em cópia temporária, as regras por par e a aprovação. A primeira versão confundiu duas caixas penetrando em faces alinhadas com simples contato. Passei a testar pontos internos e a conferir a distância devolvida pela BVH. Nove testes unitários passaram. No navegador, rejeitei uma proposta com interferência, aprovei a alternativa com folga de 0,4 unidade, desfiz, refiz e reimportei o GLB. O relatório confirmou a folga mínima de 0,3 e IoU de 99,75% na frente e 100% na lateral do exemplo sintético.
- 15:53 — Implementei pincéis de máscara, regiões nomeadas, seções e erro de contorno em pixels. Um furo de quatro pixels passou no IoU global mas ficou em 75% no recorte. O décimo teste passou. Marquei a almofada e o arco no navegador, apaguei uma região e desfiz o traço. O relatório local mudou como esperado e as medidas em perspectiva ficaram em pixels.
- 15:56 — Passei a reaproveitar máscaras e a desenhar as miniaturas em uma faixa. A órbita usa 256 px e o resultado final volta a 768 px. No teste, o IoU voltou exatamente a 0,590280750 depois de orbitar e restaurar a câmera. A quarta versão retornou 0,631029796. Cancelei cálculos antigos ao trocar o modelo e a proposta. Otimizei a busca de autointerseções descartando pares de caixas disjuntas antes de ler triângulos. Comparei os pares da BVH com uma varredura exaustiva de 65 triângulos. Os 11 testes unitários passaram.
- 15:57 — Atualizei o manual, os scripts de teste, a indicação da prévia rápida e a leitura de ganhos e perdas por imagem. A compilação passou com aviso de tamanho do pacote principal (877 kB antes de gzip). Rodei os nove roteiros de navegador e repeti os testes de montagem e localização após os ajustes visuais. A suíte passou.

**Como conferi o desempenho?** Rodei o mesmo roteiro de 10 passos de órbita em Chromium com renderização por software, tela de 1152 × 768 e a aba Análise aberta. Cada célula mostra antes → depois, em milissegundos. Uma execução por cenário em cada versão. Os tempos incluem a automação e variam com a carga da máquina.

| Modelo de teste | Abertura | Primeira análise | Troca de vista | Passo de órbita | Após soltar |
| --- | ---: | ---: | ---: | ---: | ---: |
| 800 triângulos | 212 → 263 | 310 → 306 | 124 → 106 | 116 → 52 | 18 → 87 |
| 20.000 triângulos | 361 → 479 | 253 → 411 | 128 → 113 | 129 → 77 | 26 → 96 |
| 125.000 triângulos | 1.543 → 1.812 | 561 → 1.067 | 201 → 215 | 213 → 169 | 21 → 158 |
| 64 peças, 51.200 triângulos | 716 → 763 | 358 → 568 | 138 → 132 | 143 → 96 | 16 → 138 |

**Minha opinião** — Eu manteria a prévia rápida. Girar o modelo ficou mais leve nos quatro casos. A abertura levou mais tempo e o custo do cálculo final aparece ao soltar o mouse. A primeira análise agora inclui a busca de interseções. Em uma tentativa intermediária, o caso de 125 mil triângulos levou 1.629 ms nessa etapa. A filtragem dos pares trouxe esse número para 1.067 ms.

**Próximo passo** — Repetir com arquivos reais e GPU dedicada. Quero medir malhas finas, cavidades e contatos tangentes, onde a classificação por amostragem exige cuidado.

### 31/12/2026 · 15:33–15:35 · O Forma ganhou um endereço e um diário

**Quem trabalhou** — Codex

**Resultado** — Deu certo

**Como foi?**
- 15:33 — Procurei `viewport` no GitHub e encontrei `viwport`. Por uma letra a gente quase foi parar no endereço errado. Confirmei o nome com o dono do projeto.
- 15:34 — Conferi os arquivos e publiquei os três commits do estúdio na `main` de [vcixy7/viwport](https://github.com/vcixy7/viwport). A pasta de dependências, o build e as saídas dos testes ficaram de fora.
- 15:34 — Criei o diário e deixei o pedido de atualização no [README](README.md), nas [instruções dos agentes](AGENTS.md) e no [modelo de pull request](.github/pull_request_template.md).

**Como conferi?** Rodei `npm test` e os cinco testes passaram. O `npm run build` terminou com um aviso de tamanho do pacote principal, de 851 kB antes do gzip. Conferi pelo Git que a versão do estúdio publicada era a mesma daqui.

**Minha opinião** — O detalhe mais útil do diário vai ser guardar as tentativas que deram errado. Quando um bug voltar, dá pra pular as ideias que já testamos.

**Próximo passo** — Na próxima mudança, usar o modelo acima. Se o carregamento estiver lento, vale medir quanto tempo o navegador leva até mostrar o primeiro quadro.

### 31/12/2026 · 15:31 · Agora dá pra medir a diferença

**Quem trabalhou** — Codex

**Resultado** — Deu certo no exemplo sintético

Registro retrospectivo pelo horário do [commit adc3548](https://github.com/vcixy7/viwport/commit/adc3548). O início da etapa não foi anotado.

Implementei a análise de malha, a comparação de silhuetas, o relatório e a exportação em GLB, OBJ e STL. No teste, o botão de exportar o relatório e o de receber correções tinham o mesmo identificador. O navegador tentava clicar no botão atrás da janela. Separei os dois e repeti o teste.

**Como conferi?** Testei os cinco formatos de modelo e os três de imagem no Chromium. No fone de demonstração, mudar o zoom de 1 para 1,19 levou o IoU de 59,03% a 99,76%, com desvio de proporção de 0,00%. A referência foi renderizada a partir do próprio fone.

**Minha opinião** — Essa foi uma boa pegadinha. Eu poderia ter mexido em várias peças do fone quando o problema estava na câmera.

**Próximo passo** — Experimentar fotos reais de vários ângulos. A parte escondida do fone continua sem validação.

### 31/12/2026 · 15:23 · Ajustes com direito a arrependimento

**Quem trabalhou** — Codex

**Resultado** — Deu certo

Registro retrospectivo pelo horário do [commit b53c2da](https://github.com/vcixy7/viwport/commit/b53c2da). O início da etapa não foi anotado.

Adicionei a régua, os controles de transformação, o histórico e a revisão de correções em JSON em `edit.js` e `corrections.js`.

**Como conferi?** O teste bloqueou uma peça inexistente. Depois aprovei uma escala de 0,92 no fone direito, desfiz a mudança e refiz. Os valores voltaram certinhos. Também medi a distância entre dois pontos.

**Minha opinião** — Ver o valor antigo e o novo antes de aprovar ajuda a pegar um erro de eixo sem ter que caçar a peça na cena.

**Próximo passo** — O histórico ainda se perde ao recarregar. Vale considerar salvar sessões se o trabalho passar de um dia para o outro.

### 31/12/2026 · 15:22 · Primeiro fone na tela

**Quem trabalhou** — Codex

**Resultado** — Deu certo depois de alguns tropeços

Registro retrospectivo pelo horário do [commit 247bb6b](https://github.com/vcixy7/viwport/commit/247bb6b). O início da etapa não foi anotado.

Montei o fone de exemplo e a primeira versão do visualizador com importação, grade, vistas, referência e prancha PNG. A primeira tentativa de build travou na importação da fonte. Depois, a função que criava as câmeras das miniaturas tinha o mesmo nome da câmera ativa. Corrigi a importação e separei os nomes.

**Como conferi?** Abri a cena no Chromium, alternei para quatro vistas e conferi a prancha de 2400 × 1950 pixels. Os testes com arquivos externos vieram na terceira fase.

**Minha opinião** — O fone foi uma boa escolha pra começar. O arco e as duas conchas deixam bem visível quando a câmera ou uma peça sai do lugar.

**Próximo passo na época** — Medir distâncias e editar as peças separadamente.
