import { choice, concept, free, labTask, practiceChoice, practiceLab } from '../helpers';

const task = labTask(
  'vector-search',
  'No lab, mude a busca para IVF com k = 3 e compare o número de comparações com o modo brute-force.',
  (s) => {
    const results = Array.isArray(s.results) ? s.results : [];
    if (s.mode !== 'ivf') return { ok: false, hint: 'Troque o modo para IVF (aproximado).' };
    if (s.k !== 3) return { ok: false, hint: 'Ajuste k para 3.' };
    return results.length === 3
      ? { ok: true }
      : { ok: false, hint: 'Execute a busca para ver os 3 vizinhos.' };
  },
);

export const buscaVetorial = concept({
  id: 'busca-vetorial',
  title: 'Busca vetorial (k-NN e ANN)',
  summary:
    'Achar os k vizinhos mais próximos: exato (compara tudo) ou aproximado (compara menos, pode errar).',
  prerequisites: ['similaridade-vetorial'],
  labId: 'vector-search',
  diagnostic: [
    choice(
      'bv-d1',
      'O que faz uma busca k-NN (k vizinhos mais próximos)?',
      [
        'Devolve os k vetores mais próximos da consulta',
        ['Devolve todos os vetores acima de uma nota fixa', 'k-NN = limiar'],
        ['Treina um modelo com k exemplos', 'k-NN = treino'],
        ['Divide a base em k partes iguais', 'k = número de partes'],
      ],
      0,
      'k-NN ordena por proximidade e devolve os k melhores, sempre k resultados (se houver).',
    ),
    choice(
      'bv-d2',
      'Numa busca exata (brute-force) com N vetores, quantas comparações são feitas por consulta?',
      [
        'N: compara com todos os vetores',
        ['log N', 'busca binária'],
        ['k', 'só os k resultados'],
        ['1', 'uma só'],
      ],
      0,
      'Brute-force compara a consulta com cada vetor: custo proporcional a N (e à dimensão). Fica lento com milhões de vetores.',
    ),
    choice(
      'bv-d3',
      'Qual é a troca feita por um índice aproximado (ANN), como o IVF?',
      [
        'Ganha velocidade, mas pode perder alguns vizinhos verdadeiros (recall < 100%)',
        ['Ganha precisão e velocidade ao mesmo tempo, sem custo', 'ANN é grátis'],
        ['Fica mais lento, mas é exato', 'ANN = exato'],
        ['Só funciona com poucas dimensões', 'dimensão baixa'],
      ],
      0,
      'ANN evita comparar tudo e aceita errar um pouco. Parâmetros como nprobe ajustam velocidade versus recall.',
    ),
    free('bv-d4', 'Explique como o IVF reduz o número de comparações.', {
      criteria: [
        {
          id: 'clusters',
          description: 'cita agrupamento em clusters/partições',
          keywords: [['cluster', 'grupo', 'particao', 'particoes', 'agrup', 'centroide']],
          weight: 1,
        },
        {
          id: 'subset',
          description: 'diz que busca só em alguns clusters próximos',
          keywords: [
            [
              'alguns',
              'poucos',
              'mais proximo',
              'mais perto',
              'apenas',
              'so nos',
              'so nas',
              'so procura',
              'so busca',
              'so compara',
              'somente',
              'nprobe',
              'nem todos',
              'nao todos',
            ],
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
        'Com 1 milhão de vetores, uma busca exata compara a consulta com todos. Se dividirmos os vetores em 1.000 clusters e buscarmos só nos 10 mais próximos da consulta, quantas comparações sobram, aproximadamente?',
      options: [
        { id: 'a', text: 'Cerca de 10 mil (mais 1.000 centroides)' },
        { id: 'b', text: 'Cerca de 1 milhão, igual' },
        { id: 'c', text: 'Só 10' },
      ],
      reveal:
        'Cada cluster tem ~1.000 vetores; 10 clusters dão ~10 mil comparações, mais 1.000 para achar os clusters certos. Cerca de 100× menos que 1 milhão.',
    },
    {
      kind: 'explain',
      markdown:
        '**k-NN exato** compara a consulta com todos os vetores: certo, mas custo proporcional a N.\n\n**ANN** (busca aproximada) cria um índice para olhar só uma fração. No **IVF**, os vetores são agrupados por **k-means** em clusters; na consulta, achamos os clusters cujos centroides estão mais perto (**nprobe**) e comparamos só ali.\n\nA troca: menos comparações, mas se o vizinho verdadeiro estiver num cluster que não visitamos, ele é perdido. Aumentar nprobe melhora o **recall** e aumenta o custo.',
      altMarkdown:
        'É como procurar um livro numa biblioteca gigante. A busca exata olha prateleira por prateleira, livro por livro. O IVF primeiro pergunta “de qual seção é esse assunto?” e só olha as 2 ou 3 seções mais prováveis. É bem mais rápido, mas se o livro estava numa seção que você não visitou, você não o encontra.',
    },
    { kind: 'lab', task },
    {
      kind: 'check',
      item: choice(
        'bv-c1',
        'Você aumentou o nprobe do IVF de 1 para 10. O que esperar?',
        [
          'Mais comparações e, em geral, melhor recall',
          ['Menos comparações e melhor recall', 'tudo melhora'],
          ['Menos comparações e pior recall', 'tudo piora'],
          ['Nenhuma mudança', 'nprobe não faz nada'],
        ],
        0,
        'Visitar mais clusters custa mais comparações, mas aumenta a chance de achar os vizinhos verdadeiros.',
      ),
    },
  ],
  practice: [
    practiceLab(
      'bv-p1',
      labTask(
        'vector-search',
        'No lab, use a métrica de cosseno com k = 5 no modo brute-force e observe o número de comparações.',
        (s) => {
          if (s.mode !== 'brute') return { ok: false, hint: 'Use o modo brute-force.' };
          if (s.k !== 5) return { ok: false, hint: 'Ajuste k para 5.' };
          return s.metric === 'cosine'
            ? { ok: true }
            : { ok: false, hint: 'Selecione a métrica cosseno.' };
        },
      ),
      'Busca em catálogo de produtos',
      false,
    ),
    practiceChoice(
      choice(
        'bv-p2',
        'Contexto: base de 200 vetores num app pequeno de notas pessoais. Qual índice faz mais sentido?',
        [
          'Brute-force: com 200 vetores é rápido e exato; ANN só traria complexidade',
          ['IVF com muitos clusters, para ficar mais rápido', 'ANN sempre vale a pena'],
          ['Nenhum índice, não dá para buscar', 'precisa de índice'],
          ['Um índice por palavra', 'indice por palavra'],
        ],
        0,
        'Para bases pequenas a busca exata é suficiente. ANN compensa quando N é grande a ponto de a busca exata ficar lenta.',
      ),
      'App pessoal pequeno',
      true,
    ),
  ],
});
