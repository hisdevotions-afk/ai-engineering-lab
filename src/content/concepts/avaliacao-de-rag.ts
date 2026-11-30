import { choice, concept, free, labTask, practiceFree, practiceLab } from '../helpers';

const task = labTask(
  'agents-eval',
  'Na bancada de avaliação, rode o conjunto de perguntas e leve o recall@k para pelo menos 0,8.',
  (s) => {
    if (typeof s.recallAtK !== 'number')
      return { ok: false, hint: 'Rode a bancada para calcular as métricas.' };
    return s.recallAtK >= 0.8
      ? { ok: true }
      : { ok: false, hint: 'Aumente o k ou melhore o retriever até o recall@k chegar a 0,8.' };
  },
);

export const avaliacaoDeRag = concept({
  id: 'avaliacao-de-rag',
  title: 'Avaliação de RAG',
  summary:
    'Medir separadamente a recuperação (precision@k, recall@k) e a geração (fidelidade ao contexto).',
  prerequisites: ['rerank-e-busca-hibrida'],
  labId: 'agents-eval',
  diagnostic: [
    choice(
      'ar-d1',
      'A busca devolveu 5 trechos e 3 são relevantes. Qual é o precision@5?',
      [
        '0,6 (3 relevantes de 5 devolvidos)',
        ['3 (o número de relevantes)', 'precision = contagem'],
        ['0,3', 'divide por 10'],
        ['5', 'o k'],
      ],
      0,
      'precision@k = relevantes entre os k devolvidos ÷ k = 3/5 = 0,6.',
    ),
    choice(
      'ar-d2',
      'Existem 6 trechos relevantes na base e a busca top-5 trouxe 3 deles. Qual é o recall@5?',
      [
        '0,5 (achou 3 dos 6 relevantes)',
        ['0,6', 'confunde com precision'],
        ['3', 'contagem'],
        ['1,0', 'sempre 1'],
      ],
      0,
      'recall@k = relevantes encontrados ÷ total de relevantes = 3/6 = 0,5.',
    ),
    choice(
      'ar-d3',
      'O que mede a “fidelidade” (faithfulness) de uma resposta de RAG?',
      [
        'Se as afirmações da resposta são sustentadas pelos trechos recuperados',
        ['Se a resposta é longa e bem escrita', 'estilo'],
        ['Se o modelo é rápido', 'velocidade'],
        ['Se a pergunta foi respondida em português', 'idioma'],
      ],
      0,
      'Fidelidade verifica se a resposta está ancorada no contexto, sem inventar. É diferente de a resposta estar correta no mundo.',
    ),
    free('ar-d4', 'Por que avaliar a recuperação separadamente da geração?', {
      criteria: [
        {
          id: 'sep',
          description: 'diz que permite achar em qual etapa está o problema',
          keywords: [['etapa', 'onde', 'causa', 'problema', 'isolar', 'separad', 'diagnost']],
          weight: 1,
        },
        {
          id: 'dependencia',
          description: 'liga: recuperação ruim limita a resposta',
          keywords: [
            ['recuper', 'busca', 'retriever'],
            ['limita', 'depende', 'ruim', 'errad', 'sem o trecho', 'nao chega'],
          ],
          weight: 1,
        },
      ],
    }),
  ],
  lesson: [
    {
      kind: 'predict',
      prompt:
        'Um sistema devolve sempre os 20 trechos mais próximos, e os 4 relevantes estão entre eles. Como ficam recall@20 e precision@20?',
      options: [
        { id: 'a', text: 'recall alto (1,0) e precision baixa (0,2)' },
        { id: 'b', text: 'Os dois altos' },
        { id: 'c', text: 'Os dois baixos' },
      ],
      reveal:
        'Recall@20 = 4/4 = 1,0. Precision@20 = 4/20 = 0,2. Devolver muito aumenta o recall e derruba a precision.',
    },
    {
      kind: 'explain',
      markdown:
        'Avalie cada etapa com um **conjunto de perguntas com gabarito** (qual trecho responde cada uma):\n\n- **precision@k:** dos k devolvidos, quantos são relevantes?\n- **recall@k:** dos relevantes que existem, quantos foram devolvidos?\n- **Fidelidade:** a resposta se sustenta nos trechos recuperados?\n\nHá tensão entre precision e recall ao variar k. Medir separado mostra **onde** corrigir: retriever, chunking ou gerador.',
      altMarkdown:
        'Pense numa pescaria. Se você joga uma rede enorme (k alto), pega quase todos os peixes certos (recall alto), mas traz muito lixo junto (precision baixa). Com uma rede pequena, pega quase só peixes bons, mas deixa vários para trás. A fidelidade é conferir depois se o prato que você cozinhou usou só o que estava na rede.',
    },
    { kind: 'lab', task },
    {
      kind: 'check',
      item: choice(
        'ar-c1',
        'recall@5 é 0,95, mas as respostas finais estão erradas e a fidelidade é baixa. Onde está o problema mais provável?',
        [
          'Na geração: o trecho certo chegou, mas o modelo não se baseou nele',
          ['Na recuperação, que não achou os trechos', 'recuperação'],
          ['No tamanho da base', 'tamanho'],
          ['Não dá para saber', 'sem pista'],
        ],
        0,
        'Recuperação boa (recall alto) com fidelidade baixa aponta para a geração: instruções do prompt, modelo, ou excesso de ruído no contexto.',
      ),
    },
  ],
  practice: [
    practiceLab(
      'ar-p1',
      labTask(
        'agents-eval',
        'Na bancada, rode as métricas e confirme que precision@k e recall@k foram calculados.',
        (s) =>
          typeof s.precisionAtK === 'number' && typeof s.recallAtK === 'number'
            ? { ok: true }
            : { ok: false, hint: 'Rode a bancada de avaliação.' },
      ),
      'Base de conhecimento corporativa',
      false,
    ),
    practiceFree(
      free(
        'ar-p2',
        'Contexto: chatbot de seguros. Em 10 perguntas, a busca top-3 traz o trecho certo em 9, mas o modelo contradiz o trecho em 4 respostas. Diga qual métrica está boa, qual está ruim e o que você ajustaria.',
        {
          criteria: [
            {
              id: 'recall',
              description: 'reconhece que a recuperação está boa (recall alto)',
              keywords: [
                ['recuper', 'busca', 'recall', 'retriever'],
                ['boa', 'bom', 'alta', 'alto', 'ok', '9'],
              ],
              weight: 1,
            },
            {
              id: 'fidel',
              description: 'aponta fidelidade/geração como problema',
              keywords: [['fidelidade', 'geracao', 'gerador', 'modelo', 'contradiz', 'alucin']],
              weight: 1,
            },
            {
              id: 'acao',
              description: 'propõe ajustar prompt, modelo ou contexto',
              keywords: [
                ['prompt', 'instrucao', 'modelo', 'contexto', 'citar', 'somente com base'],
              ],
              weight: 1,
            },
          ],
        },
      ),
      'Seguros',
      true,
    ),
  ],
});
