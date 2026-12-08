import { choice, concept, free, hintsFor, labTask, practiceFree, practiceLab } from '../helpers';

const task = labTask(
  'agents-eval',
  'No lab de agentes, faça o agente usar a calculadora e chegar a uma resposta final; depois olhe o trace dos passos.',
  (s) => {
    const tools = Array.isArray(s.tools) ? s.tools : [];
    if (!tools.includes('calculadora'))
      return { ok: false, hint: 'Escolha uma tarefa que exija a calculadora.' };
    return typeof s.finalAnswer === 'string' && s.finalAnswer.length > 0
      ? { ok: true }
      : { ok: false, hint: 'Deixe o agente terminar.' };
  },
);

export const avaliacaoDeAgentes = concept({
  id: 'avaliacao-de-agentes',
  title: 'Avaliação de agentes',
  summary:
    'Avaliar a trajetória (ferramentas, passos, custo), e não só a resposta final, com várias execuções.',
  prerequisites: ['agentes-e-ferramentas'],
  labId: 'agents-eval',
  diagnostic: [
    choice(
      'aa-d1',
      'Um agente acertou a resposta final, mas chamou 12 ferramentas onde 2 bastavam. O que isso indica?',
      [
        'A resposta está certa, mas a trajetória é ineficiente (custo e latência altos)',
        ['Nada: só a resposta importa', 'só a resposta'],
        ['O agente é perfeito', 'perfeito'],
        ['A ferramenta está quebrada', 'ferramenta'],
      ],
      0,
      'Avaliar agentes inclui custo e eficiência da trajetória, além do acerto final.',
    ),
    choice(
      'aa-d2',
      'Agentes baseados em LLM não são determinísticos. Como isso muda a avaliação?',
      [
        'Rodar cada caso várias vezes e medir a taxa de sucesso, não um único resultado',
        ['Rodar uma vez basta', 'uma vez'],
        ['Usar sempre a mesma pergunta', 'mesma pergunta'],
        ['Ignorar os casos que falham', 'ignorar'],
      ],
      0,
      'Com variação entre execuções, um sucesso isolado pode ser sorte. Use várias execuções e reporte a taxa.',
    ),
    choice(
      'aa-d3',
      'Qual destes é um bom critério para avaliar o uso de ferramentas?',
      [
        'Escolheu a ferramenta certa, com argumentos válidos, na ordem sensata',
        ['Usou o maior número possível de ferramentas', 'mais é melhor'],
        ['Nunca usou nenhuma', 'nenhuma'],
        ['Respondeu rápido', 'rápido'],
      ],
      0,
      'Avalie seleção de ferramenta, qualidade dos argumentos e ordem. Mais chamadas não é melhor.',
    ),
    free('aa-d4', 'Por que olhar só a resposta final não basta para avaliar um agente?', {
      criteria: [
        {
          id: 'traj',
          description: 'menciona trajetória/passos/ferramentas',
          keywords: [['trajetoria', 'passos', 'ferramenta', 'caminho', 'trace']],
          weight: 1,
        },
        {
          id: 'risco',
          description: 'cita acerto por sorte, custo ou ações indevidas',
          keywords: [
            [
              'sorte',
              'custo',
              'acaso',
              'indevid',
              'perigos',
              'eficien',
              'erradas',
              'efeito colateral',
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
        'Dois agentes acertam 80% dos casos. O A usa em média 3 passos; o B, 15. Qual você implantaria?',
      options: [
        { id: 'a', text: 'O A: mesmo acerto com menos custo e latência' },
        { id: 'b', text: 'O B: mais passos significa mais cuidado' },
        { id: 'c', text: 'Tanto faz, o acerto é igual' },
      ],
      reveal:
        'O A, normalmente: a taxa de sucesso é igual, mas ele custa e demora muito menos. Passos extras não são sinal de cuidado.',
    },
    {
      kind: 'explain',
      markdown:
        'Avalie um agente em três camadas:\n\n- **Resultado:** a tarefa foi cumprida? (taxa de sucesso)\n- **Trajetória:** ferramentas certas, argumentos válidos, sem passos redundantes ou ações perigosas.\n- **Custo:** passos, tokens e tempo.\n\nComo o comportamento varia, rode cada caso **várias vezes** e reporte a taxa. Guarde o **trace** de cada execução para entender as falhas.',
      altMarkdown:
        'Avaliar um motorista de aplicativo não é só “chegou?”. Também conta se escolheu um caminho razoável, se respeitou as regras e quanto tempo e combustível gastou. E uma corrida boa não prova nada: você olha várias corridas. Com agentes é igual: resultado, caminho e custo, em várias execuções.',
    },
    { kind: 'lab', task },
    {
      kind: 'check',
      item: choice(
        'aa-c1',
        'Seu agente passou em 1 de 1 testes. Quão confiante você pode estar na qualidade dele?',
        [
          'Pouco: uma execução não mostra a variação; rode várias vezes e meça a taxa',
          ['Totalmente, pois passou', 'passou = pronto'],
          ['Nada, pois agentes nunca acertam', 'nunca acertam'],
          ['Basta olhar o tamanho do prompt', 'prompt'],
        ],
        0,
        'Um único sucesso pode ser sorte. Taxas sobre várias execuções e vários casos dão confiança.',
      ),
    },
  ],
  practice: hintsFor(
    [
      practiceLab(
        'aa-p1',
        labTask(
          'agents-eval',
          'No lab, rode o agente e confira no trace quantas ferramentas foram usadas e em que ordem.',
          (s) => {
            const tools = Array.isArray(s.tools) ? s.tools : [];
            return tools.length > 0 && typeof s.steps === 'number' && s.steps > 0
              ? { ok: true }
              : { ok: false, hint: 'Execute o agente para gerar o trace.' };
          },
        ),
        'Assistente de pesquisa',
        false,
      ),
      practiceFree(
        free(
          'aa-p2',
          'Contexto: agente de suporte que consulta pedidos e pode cancelar entregas. Descreva 2 critérios que você mediria além de “respondeu certo”.',
          {
            criteria: [
              {
                id: 'tool',
                description: 'critério sobre ferramentas (escolha, argumentos, ações indevidas)',
                keywords: [['ferramenta', 'argumento', 'acao', 'acoes', 'chamada']],
                weight: 1,
              },
              {
                id: 'custo',
                description: 'critério sobre custo, passos, tempo ou repetibilidade',
                keywords: [
                  [
                    'custo',
                    'passos',
                    'tempo',
                    'tokens',
                    'latencia',
                    'varias vezes',
                    'repet',
                    'taxa',
                  ],
                ],
                weight: 1,
              },
            ],
          },
        ),
        'Suporte com ações irreversíveis',
        true,
      ),
    ],
    {
      'aa-p1': [
        'No trace, procure ferramentas repetidas ou fora de ordem, não só a resposta final.',
        'Este problema usa: avaliação de trajetória (trace) de agentes.',
        'O trace mostra quais ferramentas foram usadas e em que ordem; avaliar só o resultado esconde passos redundantes ou perigosos.',
      ],
      'aa-p2': [
        'Pense em duas coisas que podem dar errado mesmo com a resposta certa.',
        'Este problema usa: métricas de agente além da correção (trajetória, segurança, custo, consistência).',
        'Por exemplo: uso correto de ferramentas (não cancelar sem pedir) e consistência entre execuções repetidas.',
      ],
    },
  ),
});
