import { choice, concept, free, hintsFor, practiceChoice } from '../helpers';

export const similaridadeVetorial = concept({
  id: 'similaridade-vetorial',
  title: 'Similaridade vetorial',
  summary:
    'Cosseno, produto interno e distância euclidiana: quando coincidem, por que scores não são portáteis entre modelos e por que a métrica do índice precisa casar com a da consulta.',
  prerequisites: ['embeddings'],
  diagnostic: [
    choice(
      'sim-d1',
      'Seu banco vetorial está configurado com produto interno, mas os vetores NÃO estão normalizados, e você queria ordenar por ângulo (cosseno). O que acontece no ranking?',
      [
        'Documentos com vetores longos tendem a subir no ranking, mesmo com direção pouco parecida',
        ['Nada: produto interno e cosseno sempre ordenam igual', 'sempre equivalentes'],
        ['Os vetores curtos sobem, pois são mais precisos', 'curto é melhor'],
        ['O banco normaliza sozinho antes de comparar', 'normalização automática'],
      ],
      0,
      'O produto interno cresce com o comprimento. Sem normalizar, o tamanho do vetor interfere no ranking. Normalize na ingestão ou use cosseno.',
    ),
    choice(
      'sim-d2',
      'Com todos os vetores normalizados (comprimento 1), ordenar por cosseno decrescente é o mesmo que ordenar por distância euclidiana crescente?',
      [
        'Sim: para vetores unitários, ‖a − b‖² = 2 − 2·cos(a, b), então o ranking é idêntico',
        ['Só aproximadamente, e piora em dimensões altas', 'equivalência aproximada'],
        ['Não: são métricas independentes que dão rankings diferentes', 'métricas independentes'],
        ['Só para vetores com poucas dimensões', 'depende da dimensão'],
      ],
      0,
      'Com comprimento 1, a distância euclidiana ao quadrado é 2 − 2·cos. Cosseno maior significa distância menor, na mesma ordem exata.',
    ),
    choice(
      'sim-d3',
      'Com o modelo A, os trechos relevantes têm cosseno ≈ 0,78. Ao migrar para o modelo B, trechos irrelevantes também aparecem com 0,78. O que isso indica?',
      [
        [
          'Nada de errado: 0,78 significa a mesma relevância em qualquer modelo',
          'escala universal',
        ],
        'A distribuição dos scores é própria de cada modelo; o limiar precisa ser recalibrado com dados do seu caso',
        ['O modelo B está com defeito', 'modelo defeituoso'],
        ['É só trocar a métrica para euclidiana', 'trocar a métrica resolve'],
      ],
      1,
      'Cada espaço de embeddings tem a sua faixa de valores típica (alguns modelos concentram tudo em 0,7–0,9). O número só significa relevância depois de calibrado no seu corpus.',
    ),
    free(
      'sim-d4',
      'Explique por que um limiar fixo de similaridade (por exemplo, 0,8) não é portátil entre modelos de embeddings e como você escolheria o limiar.',
      {
        criteria: [
          {
            id: 'escala',
            description: 'diz que a distribuição/escala dos scores muda de modelo para modelo',
            keywords: [
              ['distribuic', 'escala', 'anisotrop', 'faixa'],
              ['varia', 'diferent', 'cada modelo', 'muda', 'depende'],
            ],
            weight: 1,
          },
          {
            id: 'calibrar',
            description: 'calibra o limiar medindo em dados rotulados ou amostra do próprio caso',
            keywords: [
              [
                'rotulad',
                'amostra',
                'validac',
                'avali',
                'precisao',
                'recall',
                'teste',
                'medir',
                'calibr',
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
        'Os vetores estão normalizados. Se você ordenar os documentos por cosseno decrescente e depois por distância euclidiana crescente, os rankings coincidem?',
      options: [
        { id: 'a', text: 'Coincidem exatamente' },
        { id: 'b', text: 'Coincidem só aproximadamente' },
        { id: 'c', text: 'São independentes e podem divergir bastante' },
      ],
      reveal:
        'Coincidem exatamente: para vetores unitários, a distância ao quadrado é 2 − 2·cos. A lição mostra por que e o que isso muda na prática.',
    },
    {
      kind: 'explain',
      markdown:
        'Três medidas comuns: **produto interno** (soma dos produtos; cresce com o comprimento), **cosseno** (produto interno ÷ |a|·|b|; só o ângulo, de −1 a 1) e **euclidiana** (distância em linha reta; **menor** é mais parecido).\n\nCom vetores **unitários**, |a| = |b| = 1, e o cosseno é o próprio produto interno. A conta ainda dá ‖a − b‖² = 2 − 2·cos(a, b): distância e cosseno ordenam **igual**. Sem normalizar, o produto interno mistura direção e comprimento, e vetores longos sobem no ranking.',
      altMarkdown:
        'Imagine setas saindo da origem. O cosseno pergunta “apontam para o mesmo lado?”. A euclidiana pergunta “as pontas estão perto?”. Se todas as setas têm o mesmo comprimento, pontas próximas significam setas apontando para o mesmo lado, e as duas perguntas dão a mesma ordem. O produto interno cru ainda favorece setas compridas.',
    },
    {
      kind: 'check',
      item: choice(
        'sim-c1',
        'Seu índice só oferece distância euclidiana (L2), mas você tem embeddings normalizados e quer o ranking por cosseno. O que fazer?',
        [
          'Ordenar por L2 crescente: com vetores unitários o ranking é o mesmo do cosseno',
          [
            'Ordenar por L2 decrescente, pois o cosseno é o oposto da distância',
            'inverter a ordem',
          ],
          [
            'Trocar de banco: só dá para fazer cosseno com métrica de cosseno',
            'só com métrica nativa',
          ],
          ['Somar 1 a cada distância para convertê-la em cosseno', 'conversão por soma'],
        ],
        0,
        'Para vetores unitários, L2² = 2 − 2·cos. Menor distância é maior cosseno, na mesma ordem; não é preciso mudar de banco.',
      ),
    },
    {
      kind: 'explain',
      markdown:
        'Um **score** de similaridade é relativo ao **espaço do modelo**. Alguns modelos concentram quase tudo entre 0,7 e 0,9 (o espaço é *anisotrópico*), outros espalham mais. Um limiar de “0,8” não significa a mesma relevância em modelos diferentes, nem em corpora diferentes.\n\nPor isso o limiar é **calibrado**: você mede, em uma amostra rotulada do seu caso, a **precisão e o recall** em vários limiares e escolhe o ponto que serve ao produto. O que é comparável entre modelos é a qualidade do **ranking** (por exemplo, recall@k), não o valor bruto do score.',
      altMarkdown:
        'Dois termômetros com escalas diferentes marcam “30” para temperaturas diferentes. O valor só significa algo na escala do instrumento. Para saber o que “0,8” quer dizer num modelo, você o testa contra exemplos que você já sabe serem relevantes ou não, e só então fixa o limiar.',
    },
    {
      kind: 'check',
      item: choice(
        'sim-c2',
        'Depois de migrar de modelo, o limiar fixo de 0,8 deixa passar quase tudo. Qual é a melhor resposta?',
        [
          ['Subir para 0,99 em todos os casos', 'sempre subir'],
          'Recalibrar o limiar medindo precisão e recall numa amostra rotulada do novo modelo',
          ['Voltar ao modelo antigo, pois o novo está quebrado', 'reverter sem medir'],
          ['Ignorar o limiar e devolver sempre o top-1', 'top-1 sempre'],
        ],
        1,
        'A faixa de scores mudou com o espaço. Recalibrar com dados rotulados devolve ao limiar um significado mensurável.',
      ),
    },
    {
      kind: 'explain',
      markdown:
        'Quando você cria um **índice aproximado** (HNSW, IVF), a **métrica entra na construção**: o grafo ou os clusters foram montados para aquela distância. Consultar com outra métrica devolve vizinhos incoerentes, sem erro algum.\n\nA regra de projeto: use a métrica para a qual o modelo foi treinado (a documentação diz), **normalize** na ingestão se for o caso e **crie o índice com essa métrica**. Trocar a métrica depois é reconstruir o índice.',
      altMarkdown:
        'O índice é um mapa de estradas desenhado para um tipo de distância. Se você pergunta o caminho mais curto usando outra régua, a resposta pode até parecer razoável, mas não é o que o mapa foi feito para responder. A régua da consulta tem de ser a mesma da construção.',
    },
    {
      kind: 'check',
      item: choice(
        'sim-c3',
        'Você construiu um índice HNSW com distância L2, mas as consultas usam cosseno sobre vetores não normalizados. O que esperar?',
        [
          [
            'Resultados idênticos: toda métrica é equivalente em índices aproximados',
            'métricas equivalentes',
          ],
          'Vizinhos incoerentes ou de pior recall, sem erro explícito; o índice deve ser criado com a métrica da consulta (e os vetores normalizados, se for o caso)',
          ['A consulta falha com erro de métrica incompatível', 'erro explícito'],
          ['Só a latência muda, não os resultados', 'só latência'],
        ],
        1,
        'O índice foi montado para L2. Consultar com outra métrica degrada a vizinhança sem avisar, então métrica e normalização são decisões de construção do índice.',
      ),
    },
  ],
  practice: hintsFor(
    [
      practiceChoice(
        choice(
          'sim-p1',
          'Contexto: recomendação de músicas. Os vetores têm comprimentos muito diferentes (músicas populares têm vetor “maior”). Você quer comparar gosto, não popularidade. Qual métrica escolher?',
          [
            'Cosseno, pois ignora o comprimento',
            [
              'Produto interno cru, pois favorece o que é popular, o que é desejável aqui',
              'popularidade = gosto',
            ],
            ['Distância euclidiana crua, pois funciona sempre', 'euclidiana é universal'],
            ['Qualquer uma, dá o mesmo', 'todas iguais'],
          ],
          0,
          'O cosseno remove o efeito do comprimento. Produto interno e euclidiana crus misturam popularidade na comparação.',
        ),
        'Recomendação de músicas',
        false,
      ),
      practiceChoice(
        choice(
          'sim-p2',
          'Contexto: busca de documentos num serviço que só aceita distância euclidiana, e você tem embeddings normalizados. Como obter o ranking por cosseno?',
          [
            'Ordenar por distância crescente: com vetores unitários, L2² = 2 − 2·cos dá a mesma ordem',
            ['Ordenar por distância decrescente', 'inverter a ordem'],
            ['É impossível sem trocar de serviço', 'só com métrica nativa'],
            ['Dividir cada distância pelo número de dimensões', 'dividir pela dimensão'],
          ],
          0,
          'Para vetores unitários a distância euclidiana ao quadrado é uma função decrescente do cosseno, então a ordem é a mesma.',
        ),
        'Busca com serviço só L2',
        true,
      ),
    ],
    {
      'sim-p1': [
        'O que muda de uma música popular para uma obscura: a direção do vetor ou o seu comprimento?',
        'Este problema usa: similaridade por cosseno e normalização.',
        'O cosseno olha só o ângulo entre os vetores, então o comprimento (popularidade) não entra na comparação.',
      ],
      'sim-p2': [
        'Se todos os vetores têm comprimento 1, o que a distância euclidiana passa a depender?',
        'Este problema usa: relação entre distância euclidiana e cosseno em vetores unitários.',
        'Com vetores unitários, L2² = 2 − 2·cos: quanto menor a distância, maior o cosseno, e a ordem é a mesma.',
      ],
    },
  ),
});
