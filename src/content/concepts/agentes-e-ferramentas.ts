import { choice, concept, free, hintsFor, labTask, practiceChoice, practiceLab } from '../helpers';

const task = labTask(
  'agents-eval',
  'No lab de agentes, execute o loop ReAct até o agente usar pelo menos uma ferramenta e dar a resposta final.',
  (s) => {
    const tools = Array.isArray(s.tools) ? s.tools : [];
    if (tools.length === 0)
      return { ok: false, hint: 'Execute o agente: ele precisa chamar ao menos uma ferramenta.' };
    return typeof s.finalAnswer === 'string' && s.finalAnswer.length > 0
      ? { ok: true }
      : { ok: false, hint: 'Deixe o loop terminar com a resposta final.' };
  },
);

export const agentesEFerramentas = concept({
  id: 'agentes-e-ferramentas',
  title: 'Agentes e ferramentas (loop ReAct)',
  summary:
    'Um agente alterna raciocínio, ação com uma ferramenta e observação até chegar a uma resposta.',
  prerequisites: ['rag-basico', 'engenharia-de-contexto'],
  labId: 'agents-eval',
  diagnostic: [
    choice(
      'ag-d1',
      'O que caracteriza um agente, em contraste com uma chamada simples ao modelo?',
      [
        'O modelo decide ações (ferramentas) em um loop e usa os resultados para continuar',
        ['É um modelo maior', 'agente = modelo maior'],
        ['Só responde, nunca usa ferramentas', 'sem ferramentas'],
        ['Funciona sem prompt', 'sem prompt'],
      ],
      0,
      'Agentes têm um loop: o modelo escolhe uma ação, o sistema executa, devolve a observação e o modelo decide o próximo passo.',
    ),
    choice(
      'ag-d2',
      'No padrão ReAct, quais etapas se repetem?',
      [
        'Pensar (raciocínio) → Agir (chamar ferramenta) → Observar (resultado)',
        ['Treinar → Testar → Implantar', 'ciclo de ML'],
        ['Buscar → Chunkar → Indexar', 'indexação'],
        ['Ler → Resumir → Traduzir', 'resumo'],
      ],
      0,
      'ReAct = Reason + Act. A observação da ferramenta alimenta o próximo raciocínio.',
    ),
    choice(
      'ag-d3',
      'Quem de fato executa a ferramenta (por exemplo, a calculadora)?',
      [
        'O código do seu sistema; o modelo apenas pede a chamada com os argumentos',
        ['O próprio modelo, internamente', 'modelo executa'],
        ['O usuário', 'usuário executa'],
        ['O tokenizador', 'tokenizador'],
      ],
      0,
      'O modelo emite a intenção (nome e argumentos). Seu código valida, executa e devolve o resultado como observação.',
    ),
    free('ag-d4', 'Por que um agente precisa de um limite máximo de passos?', {
      criteria: [
        {
          id: 'loop',
          description: 'cita risco de loop infinito/ficar preso',
          keywords: [
            [
              'loop',
              'infinito',
              'preso',
              'nunca termina',
              'repet',
              'ciclo',
              'laco',
              'para sempre',
              'sem fim',
              'trava',
            ],
          ],
          weight: 1,
        },
        {
          id: 'custo',
          description: 'cita custo/tempo/tokens',
          keywords: [['custo', 'tokens', 'tempo', 'gasto', 'dinheiro', 'contexto']],
          weight: 1,
        },
      ],
    }),
  ],
  lesson: [
    {
      kind: 'predict',
      prompt:
        'Pergunta: “Quanto é 17% de 2.340?”. Um agente com calculadora recebe isso. O que ele deve fazer primeiro?',
      options: [
        { id: 'a', text: 'Responder direto, de cabeça' },
        { id: 'b', text: 'Raciocinar que precisa calcular e chamar a calculadora' },
        { id: 'c', text: 'Pedir ao usuário para calcular' },
      ],
      reveal:
        'Modelos erram contas com frequência. O agente raciocina, chama a calculadora, observa o resultado (397,8) e só então responde.',
    },
    {
      kind: 'explain',
      markdown:
        'O loop **ReAct**:\n\n1. **Pensar:** o modelo decide o que falta saber.\n2. **Agir:** emite uma chamada de ferramenta (nome + argumentos).\n3. **Observar:** seu código executa e devolve o resultado.\n4. Repete até ter a **resposta final** ou bater o **limite de passos**.\n\nCada ferramenta tem **nome, descrição e esquema de argumentos**. Boas descrições são o que ensina o modelo a escolher bem. Tudo isso consome contexto a cada passo.',
      altMarkdown:
        'É um estagiário com acesso a ferramentas: ele pensa “preciso do valor do dólar”, pede para você consultar o site (ferramenta), você devolve o número, ele pensa de novo, e só depois escreve o relatório. Ele não sai executando nada sozinho: você faz as ações; ele decide quais pedir. E você combina um limite de tentativas para ele não ficar pedindo coisas para sempre.',
    },
    { kind: 'lab', task },
    {
      kind: 'check',
      item: choice(
        'ag-c1',
        'O modelo pediu a ferramenta “buscar_pedido” com um id inexistente e o sistema devolveu “erro: não encontrado”. O que é o melhor tratamento?',
        [
          'Devolver o erro como observação para o modelo tentar de novo ou explicar ao usuário',
          ['Encerrar o programa com exceção', 'falha geral'],
          ['Ignorar o erro e inventar o pedido', 'ignorar'],
          ['Repetir a mesma chamada infinitamente', 'loop'],
        ],
        0,
        'Erros viram observações: o agente pode corrigir o argumento ou informar o problema. O limite de passos evita repetição infinita.',
      ),
    },
  ],
  practice: hintsFor(
    [
      practiceLab(
        'ag-p1',
        labTask(
          'agents-eval',
          'No lab, rode o agente e confirme que ele terminou em no máximo 4 passos.',
          (s) => {
            if (typeof s.steps !== 'number' || s.steps === 0)
              return { ok: false, hint: 'Execute o agente.' };
            return s.steps <= 4
              ? { ok: true }
              : {
                  ok: false,
                  hint: 'Reduza os passos: simplifique a tarefa ou melhore a escolha de ferramentas.',
                };
          },
        ),
        'Assistente de planilhas',
        false,
      ),
      practiceChoice(
        choice(
          'ag-p2',
          'Contexto: agente de atendimento que pode “reembolsar_pedido”. Qual proteção é mais importante?',
          [
            'Validar os argumentos e limites no código da ferramenta e exigir confirmação humana para valores altos',
            ['Confiar que o modelo nunca pede reembolso errado', 'confiar no modelo'],
            ['Dar acesso total ao banco para ser mais flexível', 'acesso total'],
            ['Esconder o nome da ferramenta do modelo', 'esconder'],
          ],
          0,
          'O modelo pode errar ou ser manipulado por um prompt malicioso. Regras de segurança ficam no código, não só no prompt.',
        ),
        'Atendimento com ações financeiras',
        true,
      ),
      practiceChoice(
        choice(
          'ag-p3',
          'Contexto: um agente chama “buscar_pedido” seis vezes seguidas com os mesmos argumentos e nunca chega à resposta. Qual proteção resolve a causa e deixa o problema visível?',
          [
            'Limite de passos, detecção de chamada repetida (devolvendo uma observação de erro clara ao modelo) e registro do trace',
            ['Aumentar o limite de passos para ele ter mais chances', 'mais passos resolvem'],
            ['Escrever “não repita” no prompt e confiar', 'prompt basta'],
            ['Remover a ferramenta, para não haver mais chamadas', 'sem ferramenta, sem laço'],
          ],
          0,
          'Laço de ferramenta é um modo de falha previsível. A proteção fica no código: teto de passos, detecção de repetição que informa o modelo e um trace para inspecionar depois.',
        ),
        'Agente preso em laço de chamadas',
        true,
      ),
    ],
    {
      'ag-p1': [
        'Quantos passos o agente precisa de fato para chegar à resposta?',
        'Este problema usa: o laço do agente (raciocinar, chamar ferramenta, observar).',
        'Cada chamada de ferramenta é um passo; remover chamadas redundantes e ir direto à ferramenta certa mantém o total em 4 ou menos.',
      ],
      'ag-p2': [
        'O que acontece se o modelo for enganado por um texto malicioso na conversa?',
        'Este problema usa: segurança de ferramentas e validação no código.',
        'Limites e validação ficam no código da ferramenta, com confirmação humana para ações de alto valor, porque o prompt sozinho não protege.',
      ],
      'ag-p3': [
        'Cada nova chamada traz alguma informação nova ao agente?',
        'Este problema usa: laços de ferramenta, limite de passos e trace.',
        'Combine teto de passos, detecção de repetição que avisa o modelo e trace registrado para depurar.',
      ],
    },
  ),
});
