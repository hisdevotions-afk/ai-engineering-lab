import { choice, concept, free, hintsFor, labTask, practiceChoice, practiceLab } from '../helpers';

const task = labTask(
  'chunking',
  'No lab, a pergunta é “Qual o prazo de entrega para o interior?” e o corte atual separa a resposta em dois chunks. Ajuste a estratégia, o tamanho ou o overlap até o chunk recuperado trazer a frase inteira.',
  (s) =>
    s.retrievedChunkContains === true
      ? { ok: true }
      : {
          ok: false,
          hint: 'Teste outra estratégia, outro tamanho ou um overlap maior até o trecho certo ser recuperado.',
        },
  { strategy: 'fixed', size: 120, overlap: 0, questionId: 'c2' },
  'Quando o corte parte a frase da resposta, a busca traz só metade dela; mudar a estratégia, o tamanho ou o overlap mantém a frase inteira num chunk.',
);

export const chunking = concept({
  id: 'chunking',
  title: 'Chunking',
  summary:
    'Dividir documentos em trechos pesquisáveis: o tamanho e o corte mudam o que a busca encontra.',
  prerequisites: ['tokens-e-contexto', 'embeddings'],
  labId: 'chunking',
  diagnostic: [
    choice(
      'ch-d1',
      'Por que dividimos documentos em chunks antes de indexar?',
      [
        'Para recuperar só os trechos relevantes e caber na janela de contexto',
        ['Porque embeddings só aceitam uma palavra por vez', 'limite de uma palavra'],
        ['Para deixar o arquivo menor no disco', 'compressão'],
        ['Porque o banco vetorial não guarda texto', 'banco sem texto'],
      ],
      0,
      'Chunks permitem buscar por trecho e enviar ao modelo só o necessário, respeitando a janela de contexto.',
    ),
    choice(
      'ch-d2',
      'Chunks muito grandes tendem a…',
      [
        'diluir o assunto: o vetor representa muitos temas e fica menos específico',
        ['melhorar sempre a precisão', 'maior é melhor'],
        ['reduzir o custo de tokens', 'maior é mais barato'],
        ['impedir a busca vetorial', 'não indexam'],
      ],
      0,
      'Um chunk com vários assuntos gera um embedding “médio”, pior para consultas específicas, e ocupa mais da janela.',
    ),
    choice(
      'ch-d3',
      'Para que serve o overlap (sobreposição) entre chunks?',
      [
        'Evitar que uma ideia seja cortada ao meio na fronteira entre dois chunks',
        ['Duplicar o índice para ser mais rápido', 'overlap acelera'],
        ['Comprimir o texto', 'compressão'],
        ['Ordenar os resultados', 'ordenação'],
      ],
      0,
      'Se a resposta está exatamente no corte, o overlap garante que ela apareça inteira em pelo menos um chunk.',
    ),
    free(
      'ch-d4',
      'Compare chunking de tamanho fixo com chunking por sentença: uma vantagem de cada.',
      {
        criteria: [
          {
            id: 'fixo',
            description: 'cita vantagem do tamanho fixo (simples, previsível, tamanho uniforme)',
            keywords: [
              [
                'uniforme',
                'previsivel',
                'simples',
                'facil',
                'rapido',
                'mesmo tamanho',
                'tamanhos iguais',
                'padroniz',
              ],
            ],
            weight: 1,
          },
          {
            id: 'sentenca',
            description: 'cita vantagem da sentença (respeita limites naturais, ideias completas)',
            keywords: [
              [
                'frase',
                'completa',
                'completo',
                'natural',
                'naturais',
                'nao corta',
                'sem cortar',
                'no meio',
                'coerente',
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
        'Um manual diz, no fim do parágrafo 3: “…o prazo é de 30 dias.” e, no início do 4: “Esse prazo conta a partir da compra.” Com chunks de tamanho fixo que cortam entre os parágrafos, a pergunta “Quando começa o prazo de 30 dias?” será respondida bem?',
      options: [
        { id: 'a', text: 'Sim, a busca junta os dois chunks sozinha' },
        { id: 'b', text: 'Pode falhar: cada chunk tem só metade da informação' },
        { id: 'c', text: 'Sim, desde que o chunk seja pequeno' },
      ],
      reveal:
        'Pode falhar: nenhum chunk contém a ideia completa. Overlap ou corte por parágrafo ajudam.',
    },
    {
      kind: 'explain',
      markdown:
        'Estratégias comuns:\n\n- **Tamanho fixo:** corta a cada N tokens. Simples, mas pode cortar no meio de ideias.\n- **Por sentença:** respeita frases; os tamanhos variam.\n- **Recursivo:** tenta cortar por parágrafo, depois por frase, depois por palavra, até caber no limite.\n- **Overlap:** repete o final de um chunk no começo do próximo.\n\nChunks **pequenos** são precisos, mas perdem contexto; **grandes** carregam contexto, mas diluem o assunto e gastam a janela.',
      altMarkdown:
        'Pense em fichas de estudo. Fichas minúsculas trazem uma frase solta, sem contexto. Fichas enormes trazem a matéria toda, e você não acha o que quer. O ideal é uma ficha por ideia. O corte por sentença ou parágrafo tenta fazer isso; o overlap é copiar a última linha da ficha anterior na seguinte para não perder a ligação.',
    },
    { kind: 'lab', task },
    {
      kind: 'check',
      item: choice(
        'ch-c1',
        'Sua busca devolve chunks relevantes, mas as respostas do modelo ficam sem contexto (“isso” sem saber a que se refere). Qual ajuste faz mais sentido?',
        [
          'Aumentar o tamanho do chunk ou o overlap',
          'Diminuir o chunk para 20 tokens',
          ['Trocar a métrica de cosseno para euclidiana', 'o problema é a métrica'],
          ['Remover a pontuação', 'pontuação'],
        ],
        0,
        'Faltou contexto dentro do chunk. Chunks maiores ou com overlap preservam referências como “isso” e “esse prazo”.',
      ),
    },
  ],
  practice: hintsFor(
    [
      practiceLab(
        'ch-p1',
        labTask(
          'chunking',
          'O índice do manual precisa responder às 4 perguntas de teste com chunks curtos, de no máximo 150 caracteres, para caber muitos no prompt.',
          (s) => {
            if (typeof s.size === 'number' && s.size > 150)
              return { ok: false, hint: 'Os chunks passam de 150 caracteres.' };
            const hits = typeof s.hits === 'number' ? s.hits : 0;
            return hits === 4
              ? { ok: true }
              : {
                  ok: false,
                  hint: `Responde ${hits} de 4. Com chunks curtos, o corte cai no meio das frases: o que evita perder a frase inteira?`,
                };
          },
          { strategy: 'fixed', size: 120, overlap: 0 },
          'Chunks curtos cortam frases ao meio; cortar respeitando sentenças ou repetir um pedaço do chunk anterior (overlap) mantém a frase inteira em algum chunk.',
        ),
        'Manual de produto',
        false,
      ),
      practiceChoice(
        choice(
          'ch-p2',
          'Contexto: base de FAQ, onde cada pergunta e resposta tem 2 ou 3 linhas. Que estratégia faz mais sentido?',
          [
            'Um chunk por par pergunta-resposta, pois já é uma unidade completa',
            ['Chunks fixos de 2.000 tokens para pegar várias FAQs juntas', 'maior é melhor'],
            ['Um chunk por palavra', 'palavra'],
            ['Não dividir e indexar a base inteira como um chunk', 'um chunk só'],
          ],
          0,
          'Quando o documento já tem unidades naturais pequenas, respeite-as. Chunks gigantes diluiriam cada resposta.',
        ),
        'FAQ de suporte',
        true,
      ),
      practiceChoice(
        choice(
          'ch-p3',
          'Contexto: RAG de contratos. A busca traz a cláusula de rescisão, mas a exceção “salvo se houver inadimplência” caiu no chunk seguinte, que não foi recuperado, e o modelo responde sem ela. Qual ajuste ataca a causa?',
          [
            'Chunking que respeita a estrutura (seção ou cláusula) e com overlap, conferindo nas perguntas de teste se regra e exceção ficam juntas',
            [
              'Trocar o LLM por um modelo maior, que “adivinha” a exceção',
              'modelo maior resolve contexto ausente',
            ],
            [
              'Reduzir o chunk para 50 caracteres para a busca ser mais precisa',
              'menor é sempre melhor',
            ],
            ['Remover o overlap para não duplicar texto', 'overlap só desperdiça'],
          ],
          0,
          'A falha está no corte: regra e exceção foram separadas. Nenhum modelo recupera o que não chegou ao prompt. Respeitar a estrutura do documento e usar overlap mantém a unidade junta, e o teste confirma.',
        ),
        'Contratos jurídicos',
        true,
      ),
    ],
    {
      'ch-p1': [
        'Qual frase da resposta está sendo cortada ao meio e em qual chunk ela cai?',
        'Este problema usa: estratégia de chunking (limite por sentença e overlap).',
        'Com chunks curtos, o corte por sentença ou o overlap garantem que cada frase apareça inteira em pelo menos um chunk.',
      ],
      'ch-p2': [
        'Quantas ideias independentes cabem em cada par pergunta-resposta?',
        'Este problema usa: respeitar as unidades naturais do documento ao fatiar.',
        'Quando cada par pergunta-resposta já é uma unidade completa e pequena, um chunk por par evita diluir ou misturar respostas.',
      ],
      'ch-p3': [
        'Onde está a informação que o modelo precisava, e ela chegou ao prompt?',
        'Este problema usa: chunking com respeito à estrutura e overlap.',
        'Regra e exceção precisam estar no mesmo chunk; cortar por cláusula e sobrepor um trecho resolve, e as perguntas de teste confirmam.',
      ],
    },
  ),
});
