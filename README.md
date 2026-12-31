# Forma — Estúdio 3D

Estúdio local em português para comparar malhas e referências, ajustar peças e preparar uma nova rodada de modelagem. O exemplo inicial é um fone construído em Three.js. A referência do exemplo é uma renderização sintética do mesmo objeto com outro zoom.

## Diário de bordo

Vai mexer no projeto? Por favor, registre **toda alteração, adição ou melhoria** no [diário de bordo](DIARIO_DE_BORDO.md). Copie o [modelo de entrada](DIARIO_DE_BORDO.md#modelo-de-entrada), coloque a data e os horários de Brasília e conte o que tentou, o que funcionou, o que deu ruim e o que você faria depois. Pode escrever do seu jeito. Inclua o registro junto com a mudança, mesmo em commits diretos na `main`.

## Executar

Use Node.js 22.12 ou superior e navegador com WebGL 2. A implementação foi testada com Node 24 e Chromium.

```sh
npm ci
npm run dev
```

Abra o endereço indicado pelo Vite. Para a versão otimizada, execute `npm run build` e depois `npm run preview`. Também é possível servir o conteúdo de `dist/` na raiz de um servidor HTTP.

Arquivos, câmeras e alterações ficam na memória desta aba. Exporte o modelo e o relatório antes de recarregar ou fechar. Uma nova importação comum inicia um histórico. A opção de reimportar mantém o histórico, a câmera e a referência.

## Primeiros cinco minutos

1. Em **Análise**, escolha **Comparar silhuetas**. O verde representa a interseção, o vermelho indica sobra do modelo e o azul indica falta.
2. Em **Ajustes → Câmera**, mantendo a vista inicial 3/4, defina **Zoom** como `1.19` (ou `1,19` conforme a configuração regional) e saia do campo. Salve a vista. Volte para **Análise**. Na referência sintética, o IoU deve passar de cerca de 59% para mais de 99%. A rasterização depende do dispositivo.
3. Volte ao modelo e selecione **Fone direito** em **Cena**. Use as ferramentas à esquerda ou os valores em **Ajustes**. Clique no ícone de isolamento ao lado da busca para ver somente a seleção. Clique novamente para sair.
4. Em **Gerar pacote para IA**, baixe o ZIP. Ele contém uma prancha de 2400 × 1950 pixels e o relatório de geometria, câmera, versão e diferenças. A vista de comparação é a câmera atual. Recupere a vista salva antes de gerar o pacote se tiver orbitado.
5. Use o botão de chaves na barra esquerda para testar o exemplo abaixo. Confira os valores antes e depois, aprove e volte à análise. Clique no número da versão para alternar entre a versão anterior e a atual.

```json
{
  "correcoes": [
    {
      "parte": "Fone direito",
      "operacao": "escala",
      "eixo": "y",
      "fator": 0.92,
      "motivo": "Exemplo de ajuste da altura",
      "prioridade": "alta"
    }
  ]
}
```

## Arquivos próprios e controles

- **Importar** aceita GLB, GLTF, OBJ, STL e FBX. Para formatos com recursos externos, selecione o modelo e todos os arquivos BIN, MTL e imagens numa única operação. Os nomes dos arquivos auxiliares precisam ser distintos. A resolução é local pelo nome final. GLTF com Meshopt é aceito. Draco e KTX2 não foram configurados.
- Importe também sua imagem PNG, JPG ou WEBP. Imagens com transparência e recorte limpo são preferíveis. O exemplo permanece na referência até você substituí-lo.
- A unidade no rodapé interpreta os números originais. Não ocorre conversão ao alternar a legenda. O GLTF convenciona metros. STL e OBJ podem estar em outras unidades. O eixo vertical e a centralização afetam a apresentação. A exportação preserva o sistema do modelo com as transformações editadas.
- Arraste para orbitar. Use o botão direito para deslocar e a roda para aproximar. F reenquadra. Esc sai da expansão e volta à seleção. No modo de quatro vistas o quadro inferior direito é interativo. Em lado a lado, ajuste a câmera à direita. No divisor, arraste a linha ou use o controle de porcentagem.
- G move, R rotaciona, S escala e M ativa a régua. A régua mede a distância euclidiana entre dois pontos interceptados na superfície. O terceiro clique inicia outra medição. O botão de dimensões exibe o tamanho da caixa alinhada aos eixos da cena.
- Os controles de edição usam o pivô local do arquivo. Objetos com origem distante podem ter o manipulador fora do quadro. Sem seleção, o alvo é o modelo inteiro. As dimensões são medidas nos eixos de exibição e as posições, rotações e escalas são locais ao objeto pai.
- Ctrl+Z e Ctrl+Y percorrem versões. Nova edição a partir de uma versão anterior substitui o histórico posterior. A câmera, a referência e a visibilidade são controles de comparação independentes das versões. Alterar o eixo vertical reinicia o histórico de edição.
- A exportação 3D inclui também as partes ocultas. A prancha e o IoU refletem apenas o que está visível. GLB mantém os materiais compatíveis com o exportador. OBJ e STL exportam geometria sem mapas de materiais. O foco são malhas estáticas. Não há preservação garantida de animações, instâncias, rigging, materiais proprietários ou metadados CAD.
- Para alterar forma ou topologia, modele uma nova versão em outra ferramenta, preserve origem e unidades e marque **Reimportar versão com a mesma câmera**. O sistema centraliza a nova caixa geométrica. Se a caixa mudou, confira novamente a projeção.

## O que as métricas significam

O cálculo rasteriza a vista em um quadro quadrado de 768 × 768. A referência mantém a proporção e cabe nesse quadro. A máscara usa alfa de pelo menos 128 ou distância RGB em relação à média dos quatro cantos. A tolerância é configurável. A máscara do modelo usa geometria visível com material sólido de duas faces, sem grade, controles, sombra ou transparência de texturas. Bordas recortadas, cabelo, vidros, sombras fotográficas e fundos irregulares podem distorcer o resultado. Confira as cores antes de confiar na pontuação.

**IoU** é a área de interseção dividida pela união das máscaras. **Desvio** é o valor absoluto de (largura/altura do modelo projetado) dividido por (largura/altura da referência) menos 1. O JSON usa frações. A interface exibe percentuais. A meta da projeção exige IoU ≥ 95%, desvio ≤ 2% e silhuetas sem contato com os limites do quadro. Partes não visíveis são inferidas. Uma imagem não comprova volume, profundidade nem fidelidade de áreas ocultas.

O diagnóstico roda em Web Worker por malha. Agrupa posições com tolerância relativa de uma milionésima da maior extensão. Procura arestas abertas, incidência maior que dois, orientação inconsistente, normais opostas, componentes fechados com volume assinado negativo, ilhas desconectadas e triângulos degenerados. São indícios para revisão. Uma abertura intencional não é necessariamente defeito. Ilhas são avaliadas dentro de cada malha. Não há teste de colisão ou autointerseção. Faces são contadas após triangulação e vértices são registros de posição, inclusive duplicações de UV.

## Integração com IA

O fluxo disponível é baixar o ZIP, fornecer os dois arquivos à IA e colar a resposta em **Correções em JSON**. Não há chamada externa automática. O relatório inclui os nomes exatos das partes. Nomes repetidos recebem sufixos. A lista inteira é validada e só entra no histórico quando aprovada.

| Operação | Campo numérico | Interpretação |
| --- | --- | --- |
| `escala` | `fator` | Multiplicador positivo |
| `mover` | `valor` | Deslocamento no eixo da posição local |
| `rotacao` | `graus` | Incremento de ângulo de Euler |

Os eixos aceitos são `x`, `y` e `z`. Cada item requer `parte`, `operacao`, `eixo` e o campo numérico correspondente. `motivo` e `prioridade` são opcionais. A prévia mostra a sequência dos valores de origem e destino.

Para integrar API ou MCP, mantenha credenciais e cliente do provedor no servidor. Use o módulo `export.js` para preparar o material e encaminhe a resposta recebida ao adaptador `api.receive(payload)` de `edit.js`, dentro da aplicação. O adaptador abre a mesma revisão que o fluxo manual. Não exponha chaves por variáveis VITE, arquivos públicos ou JavaScript enviado ao navegador.

## Verificação por fase

`npm test` executa os testes unitários de topologia e validação. Para as verificações de navegador, mantenha um servidor em execução e indique o endereço e o caminho do Chromium. Por padrão os scripts usam http://localhost:3000 e /usr/bin/chromium. Exemplo para o Vite local em um terminal POSIX separado:

```sh
APP=http://localhost:5173 CHROME=/usr/bin/chromium npm run test:browser
```

- **Fase 1** — `node phase1.js` captura a tela, ativa quatro vistas e baixa a prancha. Nesse ponto do desenvolvimento ainda faltavam edição, versões, análise e exportação 3D.
- **Fase 2** — `node phase2.js` verifica validação e aprovação, desfazer, refazer e régua. Nesse ponto ainda faltavam diagnóstico, métricas e pacote.
- **Fase 3** — `node phase3.js` verifica metas do exemplo, estrutura do ZIP, exportação e reimportação, GLTF com BIN e FBX ASCII. `node tests/extra.js` cobre as imagens, comparação, câmera, versões e telas menores.

Os scripts geram evidências locais em `results/`. Arquivos grandes podem consumir memória e reduzir a interatividade, em especial sob renderização por software.
