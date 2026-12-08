import { choice, concept, free, hintsFor, labTask, practiceChoice, practiceLab } from '../helpers';

const task = labTask(
  'rag-builder',
  'No construtor de RAG, troque o retriever para híbrido e ligue o reranker.',
  (s) => {
    if (s.retriever !== 'hybrid')
      return { ok: false, hint: 'Escolha o retriever híbrido (vetorial + BM25).' };
    return s.reranker === true ? { ok: true } : { ok: false, hint: 'Ligue o reranker.' };
  },
);

export const rerankEBuscaHibrida = concept({
  id: 'rerank-e-busca-hibrida',
  title: 'Rerank e busca híbrida',
  summary:
    'Combinar busca por palavras (BM25) e por sentido (vetores) e reordenar os melhores com um reranker.',
  prerequisites: ['rag-basico'],
  labId: 'rag-builder',
  diagnostic: [
    choice(
      'rr-d1',
      'Em que a busca por palavras-chave (BM25) costuma ser melhor que a vetorial?',
      [
        'Em termos exatos e raros: códigos, siglas, nomes próprios, números de artigo',
        ['Em perguntas vagas e parafraseadas', 'BM25 entende paráfrase'],
        ['Em qualquer caso', 'BM25 é sempre melhor'],
        ['Em textos sem palavras', 'sem palavras'],
      ],
      0,
      'BM25 casa termos literais; se a consulta traz “CID-10 J45”, o termo exato importa. Vetores podem borrar esses detalhes.',
    ),
    choice(
      'rr-d2',
      'O que é busca híbrida?',
      [
        'Combinar os resultados de uma busca lexical (BM25) e de uma vetorial',
        ['Buscar em dois idiomas', 'bilíngue'],
        ['Buscar em duas bases de dados diferentes', 'duas bases'],
        ['Usar dois modelos de linguagem', 'dois LLMs'],
      ],
      0,
      'As duas buscas têm pontos cegos diferentes. Fundir os rankings (por exemplo, com RRF) costuma melhorar a cobertura.',
    ),
    choice(
      'rr-d3',
      'Qual é a função do reranker?',
      [
        'Reordenar os candidatos já recuperados com um modelo mais preciso, que lê consulta e trecho juntos',
        ['Buscar em toda a base de novo, mais rápido', 'reranker = busca'],
        ['Gerar a resposta final', 'reranker gera'],
        ['Dividir o texto em chunks', 'reranker = chunker'],
      ],
      0,
      'O reranker (cross-encoder) é mais caro e preciso. Por isso roda só sobre os top-N candidatos, não sobre a base inteira.',
    ),
    free(
      'rr-d4',
      'Por que o reranker só é aplicado aos melhores candidatos, e não a toda a base?',
      {
        criteria: [
          {
            id: 'caro',
            description: 'diz que é mais caro/lento',
            keywords: [['caro', 'lento', 'custo', 'pesado', 'demora']],
            weight: 1,
          },
          {
            id: 'candidatos',
            description: 'diz que a busca inicial reduz o conjunto a poucos candidatos',
            keywords: [
              [
                'poucos',
                'top',
                'primeira busca',
                'busca inicial',
                'reduz',
                'filtra',
                'subconjunto',
                'conjunto menor',
                'pre-sele',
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
        'A consulta é “artigo 5º, inciso LXXVIII”. A busca vetorial traz textos gerais sobre direitos. A busca por palavras trazeria…',
      options: [
        { id: 'a', text: 'Os mesmos textos gerais' },
        { id: 'b', text: 'O trecho que contém exatamente “LXXVIII”' },
        { id: 'c', text: 'Nada, nunca acha números' },
      ],
      reveal:
        'A busca lexical casa o termo exato “LXXVIII”. É por isso que combinar as duas buscas costuma ser melhor.',
    },
    {
      kind: 'explain',
      markdown:
        'A busca **vetorial** acha por **sentido**, mas pode perder termos exatos. A busca **BM25** acha por **palavras**, mas não entende paráfrases.\n\nNa **busca híbrida** rodamos as duas e fundimos os rankings (por exemplo, **RRF**: soma de 1/(60 + posição) em cada lista).\n\nO **reranker** (cross-encoder) lê consulta e trecho juntos e dá uma nota mais fina. É caro, então reordena só os top-N candidatos, depois cortamos para o top-k final.',
      altMarkdown:
        'Dois bibliotecários: um conhece o assunto (vetorial) e o outro sabe o índice remissivo de cor (BM25). Perguntamos aos dois e juntamos as listas. Depois um terceiro, o revisor mais cuidadoso e lento (reranker), lê as poucas páginas finalistas e decide a ordem final.',
    },
    { kind: 'lab', task },
    {
      kind: 'check',
      item: choice(
        'rr-c1',
        'Sua busca vetorial acha o tema certo, mas o trecho exato (com um código de produto) fica em 12º. Qual mudança tem mais chance de ajudar?',
        [
          'Adicionar BM25 (híbrida) e reranquear os candidatos',
          ['Trocar o gerador por um modelo maior', 'gerador'],
          ['Diminuir o tamanho do chunk para 5 tokens', 'chunk minúsculo'],
          ['Dobrar a temperatura', 'temperatura'],
        ],
        0,
        'O problema é de recuperação. O termo exato favorece BM25, e o reranker traz o melhor trecho para o topo.',
      ),
    },
  ],
  practice: hintsFor(
    [
      practiceLab(
        'rr-p1',
        labTask(
          'rag-builder',
          'No lab, use o retriever BM25 e depois compare com o híbrido, deixando o reranker desligado.',
          (s) => {
            if (s.retriever !== 'hybrid')
              return { ok: false, hint: 'Termine no retriever híbrido.' };
            return s.reranker === false
              ? { ok: true }
              : { ok: false, hint: 'Deixe o reranker desligado para isolar o efeito.' };
          },
        ),
        'Busca em legislação',
        false,
      ),
      practiceChoice(
        choice(
          'rr-p2',
          'Contexto: e-commerce com milhões de produtos e consulta “tênis corrida preto 42 nike pegasus”. Qual arquitetura de busca é mais razoável?',
          [
            'Híbrida (BM25 acha “pegasus”, “42”; vetores acham o conceito de “tênis de corrida”) e reranker nos top-50',
            ['Só vetorial, pois entende tudo', 'só vetorial'],
            ['Reranker em todos os milhões de produtos', 'rerank na base toda'],
            ['Só BM25, pois vetores não servem para produtos', 'só BM25'],
          ],
          0,
          'Mistura termos exatos (modelo, tamanho) e intenção. O reranker caro entra só nos poucos candidatos.',
        ),
        'E-commerce',
        true,
      ),
      practiceChoice(
        choice(
          'rr-p3',
          'Contexto: numa busca híbrida, o documento certo aparece na posição 18, mas o prompt só leva os 5 primeiros trechos. Qual ajuste é mais razoável?',
          [
            'Reordenar os 30 a 50 melhores candidatos com um reranker e medir recall@5 ou MRR antes e depois',
            [
              'Mandar os 18 primeiros trechos ao modelo, sem medir o efeito',
              'quanto mais contexto melhor',
            ],
            ['Trocar BM25 por busca vetorial pura', 'um só método basta'],
            ['Aumentar a temperatura do modelo', 'temperatura muda a busca'],
          ],
          0,
          'O recall do candidato já está bom: o documento foi achado, só está mal ordenado. Reranquear os melhores candidatos corrige a ordem sem inflar o prompt, e a métrica diz se funcionou.',
        ),
        'Documento certo achado, mas mal posicionado',
        true,
      ),
    ],
    {
      'rr-p1': [
        'Que tipo de consulta o BM25 resolve bem e qual deixa escapar?',
        'Este problema usa: busca léxica (BM25) comparada à híbrida.',
        'O BM25 acerta termos exatos; a híbrida soma o sinal semântico, e o reranker (desligado aqui) só reordena os candidatos.',
      ],
      'rr-p2': [
        'Quais partes da consulta são termos exatos e qual é a intenção?',
        'Este problema usa: busca híbrida com reranker nos melhores candidatos.',
        'BM25 captura modelo e tamanho; vetores capturam a intenção; o reranker, caro, entra só nos poucos candidatos finais.',
      ],
      'rr-p3': [
        'O documento certo foi encontrado? Em que posição ele ficou?',
        'Este problema usa: reranking de candidatos.',
        'Se o documento está nos 30–50 primeiros, reordene esses candidatos com um reranker e meça recall@5 ou MRR.',
      ],
    },
  ),
});
