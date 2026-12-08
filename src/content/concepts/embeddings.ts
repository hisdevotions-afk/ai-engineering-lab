import { CORPUS } from '@/labs/core/corpus';
import {
  choice,
  concept,
  free,
  labTask,
  practiceChoice,
  practiceFree,
  practiceLab,
} from '../helpers';

const supportQuery = 'Meu programa deu erro e não compila';
const supportDocuments = new Set(
  CORPUS.items.filter((item) => item.topic === 'programacao').map((item) => item.id),
);

const task = labTask(
  'embeddings',
  'No lab, digite uma frase qualquer e veja quais textos do corpus ficam mais próximos dela.',
  (s) => {
    const nearest = Array.isArray(s.nearest) ? s.nearest : [];
    return typeof s.text === 'string' && s.text.trim().length > 0 && nearest.length > 0
      ? { ok: true }
      : {
          ok: false,
          hint: 'Digite uma frase para o lab calcular o embedding e listar os vizinhos.',
        };
  },
  undefined,
  'Cada frase vira um vetor, e os vizinhos mais próximos no espaço são os textos mais parecidos com ela.',
);

export const embeddings = concept({
  id: 'embeddings',
  title: 'Embeddings',
  summary:
    'Vetores que representam significado: contrato do modelo (consulta, documento, limite de entrada), custo de armazenamento e quantização, e onde falham (termos exatos).',
  prerequisites: ['tokens-e-contexto'],
  labId: 'embeddings',
  diagnostic: [
    choice(
      'emb-d1',
      'O modelo de embeddings foi treinado com pares (consulta, passagem) e a documentação manda usar os prefixos “query: ” e “passage: ”. Você indexou sem prefixo, e o recall caiu. Qual é a explicação mais plausível?',
      [
        ['Os prefixos só servem para cobrar por token', 'prefixo é detalhe comercial'],
        'O prefixo faz parte do contrato de treino: o modelo aprendeu a tratar consulta e passagem de forma assimétrica, e o uso fora do formato desloca os vetores',
        [
          'O modelo ignora qualquer texto antes da frase, então não pode ser isso',
          'prefixos são ignorados',
        ],
        ['Consulta e documento sempre são embutidos do mesmo jeito', 'embedding é simétrico'],
      ],
      1,
      'Muitos modelos de recuperação são treinados com instruções ou prefixos distintos para consulta e documento. Usar o formato do treino é parte de usar o modelo corretamente.',
    ),
    choice(
      'emb-d2',
      'Você vai indexar 50 milhões de chunks com um modelo de 3.072 dimensões em float32. Qual é a ordem de grandeza só dos vetores e o que reduz?',
      [
        ['≈ 150 GB, pois cada número ocupa 1 byte', 'float32 ocupa 1 byte'],
        '≈ 600 GB (50 M × 3.072 × 4 bytes); reduzem menos dimensões, quantização (int8 ou binária) e índices em disco',
        ['Poucos GB: o custo está no texto original, não nos vetores', 'o custo é do texto'],
        ['Depende só do número de documentos, não da dimensão', 'dimensão não pesa'],
      ],
      1,
      '50 milhões × 3.072 × 4 bytes ≈ 614 GB. A dimensão e a precisão numérica multiplicam o custo, por isso truncar dimensões (modelos Matryoshka), quantizar e usar disco entram no projeto.',
    ),
    choice(
      'emb-d3',
      'Posso comparar o embedding de um texto gerado pelo modelo A com o de outro texto gerado pelo modelo B?',
      [
        ['Sim, todo embedding usa o mesmo espaço', 'espaço universal'],
        'Não: cada modelo define seu próprio espaço; compare só vetores do mesmo modelo',
        ['Sim, se tiverem o mesmo número de dimensões', 'mesma dimensão basta'],
        'Só se forem em inglês',
      ],
      1,
      'Os eixos de cada modelo não têm correspondência entre si. Mesmo com a mesma dimensão, os números não são comparáveis entre modelos.',
    ),
    free(
      'emb-d4',
      'Por que a busca por embeddings pode falhar em códigos de produto, siglas e identificadores exatos, e o que você faria a respeito?',
      {
        criteria: [
          {
            id: 'semantico',
            description: 'explica que o vetor representa significado aproximado, não o termo exato',
            keywords: [
              ['significado', 'sentido', 'semant', 'aproxim', 'parecid'],
              ['exat', 'literal', 'lexical', 'sigla', 'codigo', 'identificador', 'sku'],
            ],
            weight: 1,
          },
          {
            id: 'hibrida',
            description: 'propõe combinar com busca lexical (BM25) ou híbrida',
            keywords: [
              [
                'bm25',
                'lexical',
                'palavras-chave',
                'palavra chave',
                'palavras chave',
                'hibrid',
                'keyword',
                'full-text',
                'texto completo',
              ],
            ],
            weight: 1,
          },
        ],
      },
    ),
  ],
  lesson: [
    {
      kind: 'predict',
      prompt:
        'Um modelo de embeddings de 1.536 dimensões, em float32, para 10 milhões de chunks: quanta memória ocupam só os vetores?',
      options: [
        { id: 'a', text: 'Cerca de 600 MB' },
        { id: 'b', text: 'Cerca de 6 GB' },
        { id: 'c', text: 'Cerca de 60 GB' },
      ],
      reveal:
        'Cerca de 60 GB: 10 milhões × 1.536 × 4 bytes ≈ 61 GB. Antes de reduzir esse número, a lição monta o que um embedding é de fato e quais regras o modelo impõe.',
    },
    {
      kind: 'explain',
      markdown:
        'Um **modelo de embeddings** mapeia um texto a um **vetor** de dimensão fixa, treinado (em geral por aprendizado contrastivo) para que textos que se respondem ou significam o mesmo fiquem **próximos**. A proximidade é uma propriedade **do modelo**: cada um define o seu espaço, e os números só têm sentido entre vetores do **mesmo modelo**.\n\nUsar o modelo é seguir o seu **contrato**: o mesmo modelo e o mesmo pré-processamento para indexar e consultar, os **prefixos ou instruções** que ele espera para consulta e documento, e o **limite de entrada** em tokens. Trocar de modelo exige **reindexar tudo**.',
      altMarkdown:
        'Cada modelo desenha o seu próprio mapa e dá um endereço a cada texto. Frases sobre o mesmo assunto moram no mesmo bairro, mas só dentro daquele mapa: o endereço do modelo A não existe no mapa do modelo B. E o mapa foi desenhado seguindo regras de treino (prefixos, tamanho máximo); ignorá-las desloca os endereços.',
    },
    { kind: 'lab', task },
    {
      kind: 'check',
      item: choice(
        'emb-c1',
        'Você trocou o modelo de embeddings da sua aplicação por outro de mesma dimensão, mas manteve os vetores antigos no banco. O que acontece com a busca?',
        [
          ['Continua funcionando igual, pois a dimensão é a mesma', 'mesma dimensão basta'],
          'Fica incorreta: é preciso recalcular todos os vetores com o novo modelo',
          ['Funciona só para consultas curtas', 'tamanho da consulta'],
          ['Melhora automaticamente', 'melhora sozinha'],
        ],
        1,
        'Cada modelo tem seu espaço. Misturar vetores de modelos diferentes produz similaridades sem sentido, mesmo com a mesma dimensão; reindexe tudo.',
      ),
    },
    {
      kind: 'explain',
      markdown:
        'O **limite de entrada** do modelo de embeddings (por exemplo, 512 tokens) é rígido: muitas APIs **truncam em silêncio** o que passa disso, e o vetor passa a representar só o começo do texto. A parte cortada fica **invisível à busca**, sem erro nenhum.\n\nPor isso o tamanho do chunk é dimensionado pelo limite do modelo (ver **tokens**, com o contador certo), e não pelo que parece razoável em caracteres. O mesmo vale para consultas muito longas.',
      altMarkdown:
        'Imagine um formulário com um campo de 512 caracteres: o sistema aceita um texto de 900 e guarda só os primeiros 512 sem avisar. O embedding é esse campo. O que cair depois do limite nunca foi lido pelo modelo, então nenhuma consulta vai encontrá-lo por ali.',
    },
    {
      kind: 'check',
      item: choice(
        'emb-c2',
        'Seus chunks têm ≈ 900 tokens e o modelo de embeddings aceita 512. A API não devolve erro. Qual é o efeito mais provável?',
        [
          ['Nenhum: o modelo comprime o texto até caber', 'o modelo comprime'],
          'Só os primeiros ≈ 512 tokens entram no vetor; o resto não é encontrável pela busca',
          ['O vetor fica maior, com mais dimensões', 'a dimensão cresce'],
          ['A busca falha com erro explícito', 'erro explícito'],
        ],
        1,
        'O texto excedente é descartado antes de virar vetor. O erro é silencioso e aparece como respostas que “não acham” trechos que estão no índice.',
      ),
    },
    {
      kind: 'explain',
      markdown:
        'Vetores têm **custo físico**: memória ≈ *N × dimensões × bytes por número*. Há três alavancas: **menos dimensões** (modelos Matryoshka permitem truncar o vetor com pouca perda), **menos bytes por número** (quantização: int8 divide por 4, binária por 32) e **estrutura** (índices em disco, reordenação dos melhores candidatos com o vetor completo).\n\nE o embedding tem um **ponto cego**: representa significado aproximado, e termos exatos, como SKUs, siglas e números de processo, ficam mal representados. Nesses casos a recuperação vetorial se combina com busca lexical.',
      altMarkdown:
        'O custo é uma multiplicação, então cada fator pode ser atacado: encolher o vetor, usar números menores ou guardar o pesado em disco. Já o ponto cego vem do que o vetor guarda: o sentido geral. “ZX-4410B” tem pouco sentido geral e muita identidade exata, e a identidade exata é o que a busca lexical sabe achar.',
    },
    {
      kind: 'check',
      item: choice(
        'emb-c3',
        'Para 50 milhões de vetores, você quer cerca de 4× menos memória com perda pequena de qualidade, sem reduzir o número de documentos. Qual é a opção mais direta?',
        [
          'Quantização para int8: 1 byte por dimensão em vez de 4',
          ['Trocar float32 por float64 para ganhar precisão', 'float64 economiza'],
          ['Descartar metade dos documentos ao acaso', 'cortar dados'],
          ['Normalizar os vetores, o que encolhe o armazenamento', 'normalizar reduz bytes'],
        ],
        0,
        'int8 usa 1 byte por número contra 4 do float32. Normalizar muda a escala, não o tamanho, e float64 dobra o custo.',
      ),
    },
  ],
  practice: [
    practiceLab(
      'emb-p1',
      labTask(
        'embeddings',
        `Escolha a frase pronta “${supportQuery}”. Ajuste o modelo para recuperar o trecho sobre erro de tipo em primeiro lugar e ter três resultados de programação nas três primeiras posições.`,
        (s) => {
          if (s.text !== supportQuery) {
            return {
              ok: false,
              hint: 'Use a frase pronta para comparar os modelos com a mesma consulta.',
            };
          }
          const top3: unknown[] = Array.isArray(s.nearest) ? s.nearest.slice(0, 3) : [];
          if (top3[0] !== 's22') {
            return {
              ok: false,
              hint: 'Confira se o trecho sobre erro de tipo aparece em primeiro lugar.',
            };
          }
          if (
            top3.length !== 3 ||
            !top3.every((id) => typeof id === 'string' && supportDocuments.has(id))
          ) {
            return {
              ok: false,
              hint: 'O trecho certo está no topo. Confira os temas do segundo e do terceiro resultado e compare com o outro modelo.',
            };
          }
          return { ok: true };
        },
        { model: 'didatico' },
        'Os dois modelos colocam o erro de tipo em primeiro. Para esta consulta, o MiniLM recupera três trechos de programação no top 3 e o modelo didático recupera só um. Ao avaliar a busca, inspecione o conjunto de resultados que o sistema vai usar: acertar o primeiro ainda pode deixar ruído no contexto.',
      ),
      'Busca em uma base de suporte técnico',
      false,
    ),
    practiceFree(
      free(
        'emb-p2',
        'Contexto: biblioteca jurídica. Um advogado busca “prazo para recorrer” e o documento relevante diz “tempo limite para apelação”. Por que embeddings ajudam aqui e uma busca por palavras exatas falharia?',
        {
          criteria: [
            {
              id: 'sinonimo',
              description: 'nota que as palavras diferem mas o sentido é o mesmo',
              keywords: [
                ['diferent', 'sinonim', 'outras palavras', 'nao tem', 'nao coincid'],
                [
                  'sentido',
                  'significado',
                  'signific',
                  'semant',
                  'mesma ideia',
                  'mesma coisa',
                  'mesmo assunto',
                ],
              ],
              weight: 1,
            },
            {
              id: 'proximidade',
              description: 'explica proximidade entre vetores',
              keywords: [
                ['proxim', 'perto', 'vizinh', 'similar'],
                ['vetor', 'embedding'],
              ],
              weight: 1,
            },
          ],
        },
      ),
      'Busca em documentos jurídicos',
      true,
    ),
    practiceChoice(
      choice(
        'emb-p3',
        'Contexto: e-commerce. A consulta “ZX-4410B” (um SKU) devolve produtos parecidos, mas não o item exato, que está no catálogo. Qual é a correção mais adequada?',
        [
          [
            'Aumentar a dimensão dos embeddings para capturar o código',
            'dimensão resolve termo exato',
          ],
          'Combinar a busca vetorial com busca lexical (BM25) e unir os resultados',
          ['Trocar a métrica para distância euclidiana', 'trocar a métrica resolve'],
          ['Normalizar os vetores do catálogo', 'normalizar resolve'],
        ],
        1,
        'O SKU é identidade exata, e embeddings representam sentido aproximado. A busca lexical acha o código; a vetorial cobre as consultas em linguagem natural.',
      ),
      'Catálogo com SKUs',
      true,
    ),
  ],
});
